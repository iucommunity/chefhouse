import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, DollarSign, TrendingUp, Clock, CheckCircle, CreditCard, Users, AlertCircle, ExternalLink } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { paymentService, stripeConnectService } from '../services/firebase'
import Button from '../components/ui/Button'
import toast from 'react-hot-toast'

interface Payment {
  id: string
  status: 'created' | 'pending' | 'paid' | 'refunded' | 'failed'
  chefPayoutStatus?: 'pending_payout' | 'scheduled' | 'paid_out' | 'failed'
  chefPayoutAmount?: number
  amount?: {
    basePrice: number
    platformFee: number
    totalAmount: number
    currency: string
  }
  // Also support flat structure (from backend)
  basePrice?: number
  platformFee?: number
  totalAmount?: number
  currency?: string
  sessionId: string
  payerId: string
  createdAt: any
  paidAt?: any
  refundedAt?: any
}

export default function ChefEarningsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()

  // Check for success/refresh params from Stripe onboarding
  const isSuccess = searchParams.get('success') === 'true'
  const isRefresh = searchParams.get('refresh') === 'true'

  // Get Stripe Connect account status
  const { data: connectStatus, isLoading: isLoadingConnect } = useQuery({
    queryKey: ['stripeConnectStatus'],
    queryFn: async () => {
      return await stripeConnectService.getAccountStatus()
    },
  })

  // Get chef earnings summary
  const { data: earnings, isLoading: isLoadingEarnings } = useQuery({
    queryKey: ['chefEarnings'],
    queryFn: async () => {
      return await paymentService.getChefEarnings()
    },
  })

  // Get payments
  const { data: payments, isLoading: isLoadingPayments } = useQuery({
    queryKey: ['chefPayments'],
    queryFn: async () => {
      return await paymentService.getUserPayments('chef')
    },
  })

  // Create Connect account mutation
  const createAccountMutation = useMutation({
    mutationFn: async () => {
      return await stripeConnectService.createConnectAccount()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stripeConnectStatus'] })
      toast.success('Stripe Connect account created')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create account')
    },
  })

  // Create onboarding link mutation
  const createOnboardingLinkMutation = useMutation({
    mutationFn: async () => {
      return await stripeConnectService.createOnboardingLink()
    },
    onSuccess: (data) => {
      window.location.href = data.url
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create onboarding link')
    },
  })

  // Schedule payouts mutation
  const schedulePayoutsMutation = useMutation({
    mutationFn: async () => {
      return await paymentService.schedulePayouts()
    },
    onSuccess: async (data: any) => {
      if (data.scheduledCount > 0) {
        toast.success(data.message || 'Payouts scheduled successfully')
      } else {
        // Show detailed reasons why no payouts were scheduled
        if (data.reasons && data.reasons.length > 0) {
          const reasonsText = data.reasons.slice(0, 3).join('; ') // Show first 3 reasons
          toast.error(
            `No payouts scheduled. ${data.pendingCount || 0} pending. ${reasonsText}${data.reasons.length > 3 ? '...' : ''}`,
            { duration: 6000 }
          )
        } else {
          toast.info(data.message || `No payouts to schedule. ${data.pendingCount || 0} pending.`)
        }
      }
      // Force immediate refetch of both queries
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['chefEarnings'] }),
        queryClient.refetchQueries({ queryKey: ['chefPayments'] })
      ])
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to schedule payouts')
    },
  })

  // Process payouts mutation
  const processPayoutsMutation = useMutation({
    mutationFn: async (paymentIds: string[]) => {
      if (connectStatus?.payoutsEnabled) {
        return await paymentService.processPayoutWithStripe(paymentIds)
      } else {
        return await paymentService.processPayout(paymentIds)
      }
    },
    onSuccess: async (data) => {
      toast.success(data.message || 'Payouts processed successfully')
      // Force immediate refetch of both queries
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['chefEarnings'] }),
        queryClient.refetchQueries({ queryKey: ['chefPayments'] })
      ])
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to process payouts')
    },
  })

  // Show success message if redirected from Stripe
  React.useEffect(() => {
    if (isSuccess) {
      toast.success('Stripe account connected successfully!')
      queryClient.invalidateQueries({ queryKey: ['stripeConnectStatus'] })
      navigate('/chef/earnings', { replace: true })
    }
    if (isRefresh) {
      queryClient.invalidateQueries({ queryKey: ['stripeConnectStatus'] })
      navigate('/chef/earnings', { replace: true })
    }
  }, [isSuccess, isRefresh, queryClient, navigate])

  const isLoading = isLoadingPayments || isLoadingEarnings || isLoadingConnect

  // Use earnings data if available, otherwise calculate from payments
  const totals = earnings || (payments
    ? payments.reduce(
        (acc: any, payment: Payment) => {
          if (payment.status === 'paid') {
            const platformFee = payment.amount?.platformFee || 0
            const basePrice = payment.amount?.basePrice || 0
            const payoutAmount = payment.chefPayoutAmount || 0
            
            acc.totalEarnings += payoutAmount
            acc.totalPlatformFees += platformFee
            acc.totalRevenue += basePrice
            acc.pendingPayouts +=
              payment.chefPayoutStatus === 'pending_payout' ? payoutAmount : 0
            acc.scheduledPayouts +=
              payment.chefPayoutStatus === 'scheduled' ? payoutAmount : 0
            acc.paidOut +=
              payment.chefPayoutStatus === 'paid_out' ? payoutAmount : 0
            acc.totalPayments += 1
          }
          return acc
        },
        {
          totalEarnings: 0,
          totalPlatformFees: 0,
          totalRevenue: 0,
          pendingPayouts: 0,
          scheduledPayouts: 0,
          paidOut: 0,
          totalPayments: 0,
        }
      )
    : {
        totalEarnings: 0,
        totalPlatformFees: 0,
        totalRevenue: 0,
        pendingPayouts: 0,
        scheduledPayouts: 0,
        paidOut: 0,
        totalPayments: 0,
      })

  // Get scheduled payments for processing
  const scheduledPayments = payments?.filter(
    (p: Payment) => p.status === 'paid' && p.chefPayoutStatus === 'scheduled'
  ) || []

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount)
  }

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A'
    const date = timestamp.seconds
      ? new Date(timestamp.seconds * 1000)
      : timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading earnings...</p>
        </div>
      </div>
    )
  }

  const paidPayments = payments?.filter((p: Payment) => p.status === 'paid') || []

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate('/profile')}
            className="mb-4 -ml-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Profile
          </Button>
          <h1 className="text-3xl font-heading font-bold text-gray-900 mb-2">
            Earnings & Payments
          </h1>
          <p className="text-gray-600">Track your session payments and payouts</p>
        </div>

        {/* Stripe Connect Setup Banner */}
        {!connectStatus?.payoutsEnabled && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-primary-50 to-primary-100 border border-primary-200 rounded-lg p-6 mb-8"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <AlertCircle className="h-6 w-6 text-primary-600" />
                  <h3 className="text-lg font-heading font-semibold text-gray-900">
                    Set Up Automatic Payouts
                  </h3>
                </div>
                <p className="text-gray-700 mb-4">
                  Connect your Stripe account to receive automatic payouts. Once connected, your earnings will be automatically transferred to your bank account.
                </p>
                {!connectStatus?.hasAccount ? (
                  <Button
                    onClick={() => createAccountMutation.mutate()}
                    disabled={createAccountMutation.isPending}
                  >
                    {createAccountMutation.isPending ? 'Creating Account...' : 'Create Stripe Account'}
                  </Button>
                ) : !connectStatus?.payoutsEnabled ? (
                  <Button
                    onClick={() => createOnboardingLinkMutation.mutate()}
                    disabled={createOnboardingLinkMutation.isPending}
                  >
                    {createOnboardingLinkMutation.isPending ? 'Loading...' : (
                      <>
                        Complete Setup <ExternalLink className="h-4 w-4 ml-2" />
                      </>
                    )}
                  </Button>
                ) : null}
              </div>
            </div>
          </motion.div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Total Earnings</h3>
              <TrendingUp className="h-5 w-5 text-green-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(totals.totalEarnings || 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {totals.totalPayments} {totals.totalPayments === 1 ? 'payment' : 'payments'}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Pending Payout</h3>
              <Clock className="h-5 w-5 text-yellow-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(totals.pendingPayouts || 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Awaiting scheduling</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Scheduled</h3>
              <Clock className="h-5 w-5 text-blue-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(totals.scheduledPayouts || 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Ready for payout</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Paid Out</h3>
              <CheckCircle className="h-5 w-5 text-green-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(totals.paidOut || 0)}</p>
            <p className="text-xs text-gray-500 mt-1">Received</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Platform Fees</h3>
              <DollarSign className="h-5 w-5 text-purple-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(totals.totalPlatformFees)}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {((totals.totalPlatformFees / totals.totalRevenue) * 100 || 0).toFixed(1)}% of
              revenue
            </p>
          </motion.div>
        </div>

        {/* Payout Actions */}
        {(totals.pendingPayouts > 0 || totals.scheduledPayouts > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-heading font-semibold text-gray-900 mb-1">
                  Payout Management
                </h3>
                <p className="text-sm text-gray-600">
                  {totals.pendingPayouts > 0 && `${formatCurrency(totals.pendingPayouts)} pending scheduling`}
                  {totals.pendingPayouts > 0 && totals.scheduledPayouts > 0 && ' • '}
                  {totals.scheduledPayouts > 0 && `${formatCurrency(totals.scheduledPayouts)} ready for payout`}
                </p>
              </div>
              <div className="flex gap-3">
                {totals.pendingPayouts > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => schedulePayoutsMutation.mutate()}
                    disabled={schedulePayoutsMutation.isPending}
                  >
                    {schedulePayoutsMutation.isPending ? 'Scheduling...' : 'Schedule Payouts'}
                  </Button>
                )}
                {totals.scheduledPayouts > 0 && scheduledPayments.length > 0 && (
                  <Button
                    onClick={() => {
                      const paymentIds = scheduledPayments.map((p: Payment) => p.id)
                      processPayoutsMutation.mutate(paymentIds)
                    }}
                    disabled={processPayoutsMutation.isPending || !connectStatus?.payoutsEnabled}
                  >
                    {processPayoutsMutation.isPending 
                      ? 'Processing...' 
                      : connectStatus?.payoutsEnabled
                      ? 'Process Payouts'
                      : 'Complete Setup First'}
                  </Button>
                )}
              </div>
            </div>
            {earnings && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <p className="text-xs text-gray-500">
                  Minimum payout threshold: {formatCurrency(earnings.minimumThreshold || 50)} • 
                  Payout delay: {earnings.payoutDelayHours || 48} hours after session completion
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* Payments List */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-heading font-bold text-gray-900">Payment History</h2>
            <p className="text-sm text-gray-600 mt-1">
              All completed payments for your sessions
            </p>
          </div>

          {paidPayments.length === 0 ? (
            <div className="p-12 text-center">
              <CreditCard className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">No payments yet</p>
              <p className="text-sm text-gray-500">
                Payments will appear here once fans pay for your sessions
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {paidPayments.map((payment: Payment, index: number) => (
                <motion.div
                  key={payment.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="p-6 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary-100">
                          <DollarSign className="h-5 w-5 text-primary-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            {formatCurrency(
                              payment.chefPayoutAmount || 0,
                              payment.amount?.currency || 'USD'
                            )}
                          </p>
                          <p className="text-sm text-gray-500">
                            Session Payment • {formatDate(payment.paidAt || payment.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="ml-13 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Revenue</p>
                          <p className="font-medium text-gray-900">
                            {formatCurrency(
                              payment.amount?.basePrice || 0,
                              payment.amount?.currency || 'USD'
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Platform Fee</p>
                          <p className="font-medium text-gray-900">
                            {formatCurrency(
                              payment.amount?.platformFee || 0,
                              payment.amount?.currency || 'USD'
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Your Earnings</p>
                          <p className="font-medium text-green-600">
                            {formatCurrency(
                              payment.chefPayoutAmount || 0,
                              payment.amount?.currency || 'USD'
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Payout Status</p>
                          <div className="flex items-center gap-2">
                            {payment.chefPayoutStatus === 'paid_out' ? (
                              <>
                                <CheckCircle className="h-4 w-4 text-green-500" />
                                <span className="font-medium text-green-600">Paid Out</span>
                              </>
                            ) : payment.chefPayoutStatus === 'scheduled' ? (
                              <>
                                <Clock className="h-4 w-4 text-blue-500" />
                                <span className="font-medium text-blue-600">Scheduled</span>
                              </>
                            ) : payment.chefPayoutStatus === 'failed' ? (
                              <>
                                <AlertCircle className="h-4 w-4 text-red-500" />
                                <span className="font-medium text-red-600">Failed</span>
                              </>
                            ) : (
                              <>
                                <Clock className="h-4 w-4 text-yellow-500" />
                                <span className="font-medium text-yellow-600">Pending</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Info Box */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">About Payouts</h3>
          {connectStatus?.payoutsEnabled ? (
            <>
              <p className="text-sm text-blue-800 mb-3">
                <strong>Automatic Payouts Enabled:</strong> Your earnings are automatically transferred to your connected bank account via Stripe.
              </p>
              <p className="text-sm text-blue-800 mb-3">
                Payouts are scheduled 48 hours after session completion and processed automatically once they reach the minimum threshold of {formatCurrency(earnings?.minimumThreshold || 50)}.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-blue-800 mb-3">
                <strong>Manual Payouts:</strong> Set up Stripe Connect above to enable automatic payouts. Until then, payouts are processed manually.
              </p>
              <p className="text-sm text-blue-800 mb-3">
                Payouts are scheduled 48 hours after session completion. Minimum payout threshold: {formatCurrency(earnings?.minimumThreshold || 50)}.
              </p>
            </>
          )}
          <p className="text-sm text-blue-800">
            <strong>Platform Fee:</strong> ChefHouse charges a 10% platform fee on each session
            payment. This fee covers payment processing, platform maintenance, and support.
          </p>
        </div>
      </div>
    </div>
  )
}

