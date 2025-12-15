import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { useMutation } from '@tanstack/react-query'
import { Mail } from 'lucide-react'
import { authService } from '../services/firebase'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import toast from 'react-hot-toast'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
})

type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const loginMutation = useMutation({
    mutationFn: async (data: LoginForm) => {
      const result = await authService.sendMagicLink(data.email)
      return result.data as { email: string; message: string }
    },
    onSuccess: (data) => {
      toast.success('Check your email for the secure link')
      navigate('/auth/verify', { state: { email: data.email || '' } })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send login link')
    },
  })

  const onSubmit = async (data: LoginForm) => {
    setIsSubmitting(true)
    loginMutation.mutate(data)
    setIsSubmitting(false)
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
            <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
              Welcome back.
            </h1>
            <p className="text-gray-600">Continue where you left off.</p>
          </div>

          <div className="bg-white rounded-xl shadow-medium p-8">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <Input
                label="Email address"
                type="email"
                placeholder="you@example.com"
                {...register('email')}
                error={errors.email?.message}
              />

              <Button
                type="submit"
                className="w-full flex items-center justify-center gap-3"
                size="lg"
                isLoading={isSubmitting}
              >
                <Mail className="h-5 w-5" />
                Send me a secure link
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                New to ChefHouse?{' '}
                <Link to="/auth/role" className="text-primary-500 hover:underline font-medium">
                  Get started
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

