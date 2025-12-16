import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, DollarSign, TrendingUp, Clock, CheckCircle, CreditCard, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { paymentService } from '../services/firebase'
import Button from '../components/ui/Button'

interface Payment {
  id: string
  status: 'created' | 'pending' | 'paid' | 'refunded' | 'failed'
  chefPayoutStatus?: 'pending_payout' | 'paid_out'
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

  const { data: payments, isLoading } = useQuery({
    queryKey: ['chefPayments'],
    queryFn: async () => {
      return await paymentService.getUserPayments('chef')
    },
  })

  // Calculate totals
  const totals = payments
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
          paidOut: 0,
          totalPayments: 0,
        }
      )
    : {
        totalEarnings: 0,
        totalPlatformFees: 0,
        totalRevenue: 0,
        pendingPayouts: 0,
        paidOut: 0,
        totalPayments: 0,
      }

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
              {formatCurrency(totals.totalEarnings)}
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
              {formatCurrency(totals.pendingPayouts)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Awaiting payout</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-lg shadow-sm p-6 border border-gray-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Paid Out</h3>
              <CheckCircle className="h-5 w-5 text-blue-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(totals.paidOut)}</p>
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
                                <CheckCircle className="h-4 w-4 text-blue-500" />
                                <span className="font-medium text-blue-600">Paid Out</span>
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
          <p className="text-sm text-blue-800 mb-3">
            Currently, payouts are processed manually. Once a payment is marked as "paid" in the
            system, your earnings will show as "Pending Payout" until the payout is processed.
          </p>
          <p className="text-sm text-blue-800">
            <strong>Platform Fee:</strong> ChefHouse charges a 10% platform fee on each session
            payment. This fee covers payment processing, platform maintenance, and support.
          </p>
        </div>
      </div>
    </div>
  )
}

