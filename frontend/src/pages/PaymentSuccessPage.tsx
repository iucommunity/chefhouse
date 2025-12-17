import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, ArrowRight } from 'lucide-react'
import { paymentService, fanProfileService } from '../services/firebase'
import Button from '../components/ui/Button'
import { useQuery } from '@tanstack/react-query'
import FanProfilePromptModal from '../components/modals/FanProfilePromptModal'

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const sessionId = searchParams.get('session_id')
  const [paymentVerified, setPaymentVerified] = useState(false)
  const [showProfilePrompt, setShowProfilePrompt] = useState(false)

  // Check fan profile completion
  const { data: profileCheck } = useQuery({
    queryKey: ['fanProfileCheck'],
    queryFn: async () => {
      try {
        return await fanProfileService.checkComplete()
      } catch {
        return null
      }
    },
  })

  // Check user's payment count to determine if this is first payment
  const { data: payments } = useQuery({
    queryKey: ['userPayments'],
    queryFn: async () => {
      try {
        return await paymentService.getUserPayments('payer')
      } catch {
        return []
      }
    },
  })

  // Verify payment and check if we should show profile prompt
  useEffect(() => {
    if (sessionId) {
      // Payment is verified by webhook, just show success
      setPaymentVerified(true)
      
      // Show profile prompt if profile is not complete and this is first or second payment
      if (profileCheck && !profileCheck.complete && payments && payments.length <= 2) {
        // Delay prompt slightly for better UX
        setTimeout(() => setShowProfilePrompt(true), 2000)
      }
    }
  }, [sessionId, profileCheck, payments])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center"
      >
        {paymentVerified ? (
          <>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15 }}
              className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6"
            >
              <CheckCircle2 className="h-12 w-12 text-green-600" />
            </motion.div>
            <h1 className="text-3xl font-heading font-bold text-gray-900 mb-3">
              Payment Successful!
            </h1>
            <p className="text-gray-600 mb-6">
              Your payment has been confirmed. You're all set for the session!
            </p>
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => navigate('/joined')}
                className="w-full"
              >
                View My Sessions
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/')}
                className="w-full"
              >
                Back to Home
              </Button>
            </div>
          </>
        ) : (
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Verifying payment...</p>
          </div>
        )}
      </motion.div>

      {/* Fan Profile Prompt Modal */}
      <FanProfilePromptModal
        isOpen={showProfilePrompt}
        onClose={() => setShowProfilePrompt(false)}
        trigger="first_payment"
      />
    </div>
  )
}

