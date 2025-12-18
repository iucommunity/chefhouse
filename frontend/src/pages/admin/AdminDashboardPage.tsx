import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users,
  Calendar,
  DollarSign,
  MessageSquare,
  Activity,
  Shield,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  Ban,
  RefreshCw,
} from 'lucide-react'
import { adminService } from '../../services/firebase'
import { firestoreService } from '../../services/firebase'
import { auth } from '../../config/firebase'
import Button from '../../components/ui/Button'
import toast from 'react-hot-toast'

type TabType = 'users' | 'sessions' | 'payments' | 'reviews' | 'health'

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabType>('health')
  const queryClient = useQueryClient()

  // Check if user is admin
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      return new Promise((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          unsubscribe()
          resolve(user)
        })
      })
    },
  })

  const { data: userData } = useQuery({
    queryKey: ['userData', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid) return null
      return await firestoreService.getUser((currentUser as any).uid)
    },
    enabled: !!(currentUser as any)?.uid,
  })

  const isAdmin = (userData as any)?.role === 'admin' && (userData as any)?.status === 'active'

  // System Health Query
  const { data: systemHealth } = useQuery({
    queryKey: ['adminSystemHealth'],
    queryFn: () => adminService.getSystemHealth(),
    enabled: isAdmin,
    refetchInterval: 30000, // Refresh every 30 seconds
  })

  // Users Query
  const { data: usersData } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: () => adminService.getUsers({ limit: 100 }),
    enabled: isAdmin && activeTab === 'users',
  })

  // Sessions Query
  const { data: sessionsData } = useQuery({
    queryKey: ['adminSessions'],
    queryFn: () => adminService.getSessions({ limit: 100 }),
    enabled: isAdmin && activeTab === 'sessions',
  })

  // Payments Query
  const { data: paymentsData } = useQuery({
    queryKey: ['adminPayments'],
    queryFn: () => adminService.getPayments({ limit: 100 }),
    enabled: isAdmin && activeTab === 'payments',
  })

  // Reviews Query
  const { data: reviewsData } = useQuery({
    queryKey: ['adminReviews'],
    queryFn: () => adminService.getReviews({ limit: 100 }),
    enabled: isAdmin && activeTab === 'reviews',
  })

  // Mutations
  const updateUserStatusMutation = useMutation({
    mutationFn: ({ userId, status, reason }: { userId: string; status: 'active' | 'suspended' | 'deleted'; reason?: string }) =>
      adminService.updateUserStatus(userId, status, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] })
      toast.success('User status updated')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update user status')
    },
  })

  const cancelSessionMutation = useMutation({
    mutationFn: ({ sessionId, reason }: { sessionId: string; reason?: string }) =>
      adminService.cancelSession(sessionId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSessions'] })
      toast.success('Session canceled')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to cancel session')
    },
  })

  const triggerRefundMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason?: string }) =>
      adminService.triggerRefund(paymentId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminPayments'] })
      toast.success('Refund processed')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to process refund')
    },
  })

  const removeReviewMutation = useMutation({
    mutationFn: ({ reviewId, reason }: { reviewId: string; reason?: string }) =>
      adminService.removeReview(reviewId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] })
      toast.success('Review removed')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to remove review')
    },
  })

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Please sign in to access admin dashboard.</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Shield className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">You do not have admin privileges.</p>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'health' as TabType, label: 'System Health', icon: Activity },
    { id: 'users' as TabType, label: 'Users', icon: Users },
    { id: 'sessions' as TabType, label: 'Sessions', icon: Calendar },
    { id: 'payments' as TabType, label: 'Payments', icon: DollarSign },
    { id: 'reviews' as TabType, label: 'Reviews', icon: MessageSquare },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-7xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-8 mb-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
                <Shield className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h1 className="text-3xl font-heading font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-gray-600">Platform control & moderation</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-8"
        >
          <div className="flex items-center gap-2 mb-6 border-b border-gray-200">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors border-b-2 ${
                    isActive
                      ? 'text-red-500 border-red-500'
                      : 'text-gray-600 border-transparent hover:text-gray-900'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Tab Content */}
          <div className="mt-6">
            {activeTab === 'health' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-5 w-5 text-yellow-600" />
                      <h3 className="font-semibold text-gray-900">Pending Payouts</h3>
                    </div>
                    <p className="text-3xl font-bold text-yellow-600">
                      {systemHealth?.stats.pendingPayouts || 0}
                    </p>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Ban className="h-5 w-5 text-red-600" />
                      <h3 className="font-semibold text-gray-900">Suspended Users</h3>
                    </div>
                    <p className="text-3xl font-bold text-red-600">
                      {systemHealth?.stats.suspendedUsers || 0}
                    </p>
                  </div>
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-5 w-5 text-orange-600" />
                      <h3 className="font-semibold text-gray-900">Failed Notifications (24h)</h3>
                    </div>
                    <p className="text-3xl font-bold text-orange-600">
                      {systemHealth?.stats.failedNotifications24h || 0}
                    </p>
                  </div>
                </div>

                {systemHealth?.failedNotifications && systemHealth.failedNotifications.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Failed Notifications</h3>
                    <div className="space-y-2">
                      {systemHealth.failedNotifications.slice(0, 10).map((notification: any) => (
                        <div key={notification.id} className="bg-red-50 border border-red-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-gray-900">{notification.type}</p>
                              <p className="text-sm text-gray-600">User: {notification.userId}</p>
                              {notification.error && (
                                <p className="text-xs text-red-600 mt-1">{notification.error}</p>
                              )}
                            </div>
                            <span className="text-xs text-gray-500">
                              {notification.createdAt?.toDate?.()?.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {systemHealth?.recentActions && systemHealth.recentActions.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Admin Actions</h3>
                    <div className="space-y-2">
                      {systemHealth.recentActions.slice(0, 10).map((action: any) => (
                        <div key={action.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-gray-900">{action.action}</p>
                              {action.reason && (
                                <p className="text-sm text-gray-600">{action.reason}</p>
                              )}
                            </div>
                            <span className="text-xs text-gray-500">
                              {action.timestamp?.toDate?.()?.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'users' && (
              <div className="space-y-4">
                {usersData?.users.map((user: any) => (
                  <div key={user.id} className="border rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{user.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs px-2 py-1 bg-gray-100 rounded-full">{user.role}</span>
                        <span
                          className={`text-xs px-2 py-1 rounded-full ${
                            user.status === 'active'
                              ? 'bg-green-100 text-green-800'
                              : user.status === 'suspended'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {user.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {user.status === 'active' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            if (confirm('Suspend this user?')) {
                              updateUserStatusMutation.mutate({
                                userId: user.id,
                                status: 'suspended',
                                reason: 'Admin action',
                              })
                            }
                          }}
                        >
                          <Ban className="h-4 w-4 mr-2" />
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            updateUserStatusMutation.mutate({
                              userId: user.id,
                              status: 'active',
                            })
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-2" />
                          Activate
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'sessions' && (
              <div className="space-y-4">
                {sessionsData?.sessions.map((session: any) => (
                  <div key={session.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{session.title}</p>
                        <p className="text-sm text-gray-600">Chef: {session.chefId}</p>
                        <span
                          className={`text-xs px-2 py-1 rounded-full mt-2 inline-block ${
                            session.status === 'published'
                              ? 'bg-green-100 text-green-800'
                              : session.status === 'completed'
                              ? 'bg-blue-100 text-blue-800'
                              : session.status === 'canceled'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {session.status}
                        </span>
                      </div>
                      {session.status === 'published' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            if (confirm('Cancel this session? Refunds will be processed.')) {
                              cancelSessionMutation.mutate({
                                sessionId: session.id,
                                reason: 'Admin cancellation',
                              })
                            }
                          }}
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'payments' && (
              <div className="space-y-4">
                {paymentsData?.payments.map((payment: any) => (
                  <div key={payment.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">
                          ${payment.amount?.totalAmount || 0} - {payment.status}
                        </p>
                        <p className="text-sm text-gray-600">
                          Payer: {payment.payerId} | Chef: {payment.chefId}
                        </p>
                        <p className="text-sm text-gray-600">Payout: {payment.chefPayoutStatus || 'N/A'}</p>
                      </div>
                      <div className="flex gap-2">
                        {payment.status === 'paid' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              if (confirm('Process refund for this payment?')) {
                                triggerRefundMutation.mutate({
                                  paymentId: payment.id,
                                  reason: 'Admin-initiated refund',
                                })
                              }
                            }}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Refund
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-4">
                {reviewsData?.reviews.map((review: any) => (
                  <div key={review.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">Rating: {review.rating}/5</p>
                        <p className="text-sm text-gray-600">Reviewer: {review.reviewerId}</p>
                        <p className="text-sm text-gray-600">Chef: {review.chefId}</p>
                        {review.whatStoodOut && (
                          <p className="text-sm text-gray-700 mt-2">{review.whatStoodOut}</p>
                        )}
                        <span
                          className={`text-xs px-2 py-1 rounded-full mt-2 inline-block ${
                            review.status === 'published'
                              ? 'bg-green-100 text-green-800'
                              : review.status === 'removed'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {review.status}
                        </span>
                      </div>
                      {review.status === 'published' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            if (confirm('Remove this review?')) {
                              removeReviewMutation.mutate({
                                reviewId: review.id,
                                reason: 'Policy violation',
                              })
                            }
                          }}
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

