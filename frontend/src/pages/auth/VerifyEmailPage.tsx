import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, ArrowLeft } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { authService } from '../../services/firebase'
import Button from '../../components/ui/Button'
import toast from 'react-hot-toast'

export default function VerifyEmailPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const email = location.state?.email || ''
  const [resendCooldown, setResendCooldown] = useState(0)

  const resendMutation = useMutation({
    mutationFn: async () => {
      if (!email) {
        throw new Error('Email is required')
      }
      const result = await authService.resendVerification(email)
      return result.data as { message: string }
    },
    onSuccess: () => {
      toast.success('Verification link sent!')
      setResendCooldown(60)
      const interval = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to resend')
    },
  })

  const handleResend = () => {
    if (resendCooldown === 0) {
      resendMutation.mutate()
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Mail className="h-10 w-10 text-primary-500" />
            </div>
            <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
              Check your inbox
            </h1>
            <p className="text-gray-600 mb-4">
              We sent a secure link to:
            </p>
            <p className="text-lg font-medium text-gray-900 mb-6">{email}</p>
            <p className="text-sm text-gray-500">
              This helps us keep ChefHouse safe.
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-medium p-8 space-y-4">

            <Button
              onClick={handleResend}
              variant="secondary"
              className="w-full"
              disabled={resendCooldown > 0}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend link'}
            </Button>

            <button
              onClick={() => navigate('/login')}
              className="w-full flex items-center justify-center gap-2 text-gray-600 hover:text-gray-900 transition-colors text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to login
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

