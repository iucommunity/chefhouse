import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, Check, CheckCheck, ArrowLeft, Calendar, DollarSign, Users, MessageSquare, UserPlus, X } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import { formatDistanceToNow } from 'date-fns'

export default function NotificationsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [currentUser] = useState(auth.currentUser)

  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications', currentUser?.uid],
    queryFn: async () => {
      if (!currentUser?.uid) return []
      return await notificationService.getNotifications({ limit: 100 })
    },
    enabled: !!currentUser?.uid,
  })

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      return await notificationService.markAsRead(notificationId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', currentUser?.uid] })
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationsCount', currentUser?.uid] })
    },
  })

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return await notificationService.markAllAsRead()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', currentUser?.uid] })
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationsCount', currentUser?.uid] })
    },
  })

  const handleNotificationClick = async (notification: any) => {
    // Mark as read if not already read
    if (!notification.read) {
      await markAsReadMutation.mutateAsync(notification.id)
    }

    // Navigate based on notification type
    if (notification.type === 'connection_request' && notification.data?.connectionId) {
      navigate('/messages')
    } else if (notification.type === 'connection_accepted' && notification.data?.chatId) {
      navigate(`/messages/${notification.data.chatId}`)
    } else if (notification.type === 'new_message' && notification.data?.chatId) {
      navigate(`/messages/${notification.data.chatId}`)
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
        return <UserPlus className="h-5 w-5" />
      case 'new_message':
        return <MessageSquare className="h-5 w-5" />
      case 'payment_confirmation':
        return <DollarSign className="h-5 w-5" />
      case 'new_attendee':
        return <Users className="h-5 w-5" />
      case 'session_reminder_24h':
      case 'session_reminder_2h':
      case 'session_approaching':
        return <Calendar className="h-5 w-5" />
      default:
        return <Bell className="h-5 w-5" />
    }
  }

  const unreadCount = notifications?.filter((n: any) => !n.read).length || 0

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container-custom py-8">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading notifications...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-700" />
            </button>
            <div>
              <h1 className="text-3xl font-heading font-bold text-gray-900">Notifications</h1>
              {unreadCount > 0 && (
                <p className="text-sm text-gray-500 mt-1">
                  {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => markAllAsReadMutation.mutate()}
              disabled={markAllAsReadMutation.isPending}
            >
              <CheckCheck className="h-4 w-4 mr-2" />
              Mark all as read
            </Button>
          )}
        </div>

        {/* Notifications List */}
        {!notifications || notifications.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Bell className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No notifications</p>
            <p className="text-gray-500 text-sm">
              You're all caught up! New notifications will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((notification: any) => {
              const createdAt = notification.createdAt?.seconds
                ? new Date(notification.createdAt.seconds * 1000)
                : null
              const timeAgo = createdAt ? formatDistanceToNow(createdAt, { addSuffix: true }) : ''

              return (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`bg-white rounded-xl shadow-sm p-4 hover:shadow-md transition-all cursor-pointer ${
                    !notification.read ? 'border-l-4 border-primary-500' : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start gap-4">
                    {/* Icon */}
                    <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                      !notification.read ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {getNotificationIcon(notification.type)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <h3 className={`font-semibold mb-1 ${!notification.read ? 'text-gray-900' : 'text-gray-700'}`}>
                            {notification.title || 'Notification'}
                          </h3>
                          {notification.message && (
                            <p className="text-sm text-gray-600 mb-2 break-words break-all whitespace-pre-wrap">
                              {notification.message}
                            </p>
                          )}
                          {timeAgo && (
                            <p className="text-xs text-gray-500">{timeAgo}</p>
                          )}
                        </div>
                        {!notification.read && (
                          <div className="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0 mt-2"></div>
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
    </div>
  )
}

