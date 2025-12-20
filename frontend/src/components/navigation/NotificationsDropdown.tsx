import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, CheckCheck, Calendar, DollarSign, Users, MessageSquare, UserPlus, X } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationService } from '../../services/firebase'
import { auth } from '../../config/firebase'
import Button from '../ui/Button'
import { formatDistanceToNow } from 'date-fns'

interface NotificationsDropdownProps {
  isOpen: boolean
  onClose: () => void
}

export default function NotificationsDropdown({ isOpen, onClose }: NotificationsDropdownProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [currentUser] = useState(auth.currentUser)

  const { data: notifications, isLoading, refetch } = useQuery({
    queryKey: ['notifications', currentUser?.uid],
    queryFn: async () => {
      if (!currentUser?.uid) return []
      return await notificationService.getNotifications({ limit: 20 })
    },
    enabled: !!currentUser?.uid && isOpen,
  })

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      return await notificationService.markAsRead(notificationId)
    },
    onSuccess: async () => {
      // Immediately refetch notifications to update the UI
      await refetch()
      // Invalidate all notification-related queries to ensure MainNav updates
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
      // Dispatch custom event to notify MainNav
      window.dispatchEvent(new CustomEvent('notificationsUpdated'))
    },
  })

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const result = await notificationService.markAllAsRead()
      console.log('[NotificationsDropdown] Mark all as read result:', result)
      return result
    },
    onSuccess: async (data) => {
      console.log('[NotificationsDropdown] Mark all as read success:', data)
      // Immediately refetch notifications to update the UI
      await refetch()
      // Invalidate all notification-related queries to ensure MainNav updates
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
      // Force a refetch of notifications to update MainNav's unread count
      await queryClient.refetchQueries({ queryKey: ['notifications'] })
      // The real-time listener in MainNav should update, but we also trigger a manual check
      // by dispatching a custom event that MainNav can listen to
      window.dispatchEvent(new CustomEvent('notificationsUpdated'))
    },
    onError: (error) => {
      console.error('[NotificationsDropdown] Mark all as read error:', error)
    },
  })

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen, onClose])

  const handleNotificationClick = async (notification: any) => {
    // Mark as read if not already read
    if (!notification.read) {
      await markAsReadMutation.mutateAsync(notification.id)
    }

    onClose()

    // Navigate based on notification type
    if (notification.type === 'connection_request' && notification.data?.connectionId) {
      navigate('/messages')
    } else if (notification.type === 'connection_accepted' && notification.data?.chatId) {
      navigate(`/messages?chat=${notification.data.chatId}`)
    } else if (notification.type === 'new_message' && notification.data?.chatId) {
      navigate(`/messages?chat=${notification.data.chatId}`)
    } else if (notification.type === 'payment_confirmation' && notification.sessionId) {
      navigate(`/session/${notification.sessionId}`)
    } else if (notification.sessionId) {
      navigate(`/session/${notification.sessionId}`)
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'connection_request':
      case 'connection_accepted':
        return <UserPlus className="h-4 w-4" />
      case 'new_message':
        return <MessageSquare className="h-4 w-4" />
      case 'payment_confirmation':
        return <DollarSign className="h-4 w-4" />
      case 'new_attendee':
        return <Users className="h-4 w-4" />
      case 'session_reminder_24h':
      case 'session_reminder_2h':
      case 'session_approaching':
        return <Calendar className="h-4 w-4" />
      default:
        return <Bell className="h-4 w-4" />
    }
  }

  const unreadCount = notifications?.filter((n: any) => !n.read).length || 0

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dropdownRef}
          initial={{ opacity: 0, y: -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="absolute right-0 top-full mt-2 w-96 bg-white rounded-xl shadow-lg border border-gray-200 z-50 max-h-[600px] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Notifications</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    try {
                      await markAllAsReadMutation.mutateAsync()
                    } catch (error) {
                      console.error('[NotificationsDropdown] Failed to mark all as read:', error)
                    }
                  }}
                  disabled={markAllAsReadMutation.isPending}
                  className="text-xs"
                >
                  <CheckCheck className="h-3 w-3 mr-1" />
                  {markAllAsReadMutation.isPending ? 'Marking...' : 'Mark all read'}
                </Button>
              )}
              <button
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <X className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="overflow-y-auto flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : !notifications || notifications.length === 0 ? (
              <div className="p-12 text-center">
                <Bell className="h-8 w-8 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600 text-sm mb-1">No notifications</p>
                <p className="text-gray-500 text-xs">
                  You're all caught up!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {notifications.map((notification: any) => {
                  const createdAt = notification.createdAt?.seconds
                    ? new Date(notification.createdAt.seconds * 1000)
                    : null
                  const timeAgo = createdAt ? formatDistanceToNow(createdAt, { addSuffix: true }) : ''

                  return (
                    <motion.div
                      key={notification.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`p-4 hover:bg-gray-50 transition-colors cursor-pointer ${
                        !notification.read ? 'bg-primary-50/30' : ''
                      }`}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="flex items-start gap-3">
                        {/* Icon */}
                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                          !notification.read ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {getNotificationIcon(notification.type)}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <h4 className={`text-sm font-medium mb-1 ${!notification.read ? 'text-gray-900' : 'text-gray-700'}`}>
                                {notification.title || 'Notification'}
                              </h4>
                              {notification.message && (
                                <p className="text-xs text-gray-600 mb-1 line-clamp-2 break-words break-all whitespace-pre-wrap">
                                  {notification.message}
                                </p>
                              )}
                              {timeAgo && (
                                <p className="text-xs text-gray-500">{timeAgo}</p>
                              )}
                            </div>
                            {!notification.read && (
                              <div className="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0 mt-1"></div>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications && notifications.length > 0 && (
            <div className="p-3 border-t border-gray-200">
              <button
                onClick={() => {
                  onClose()
                  navigate('/notifications')
                }}
                className="w-full text-center text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                View all notifications
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

