import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { useMutation } from '@tanstack/react-query'
import { authService } from '../../services/firebase'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

const chefSignupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  cookingLocation: z.string().optional(),
  yearsExperience: z.string().optional(),
})

type ChefSignupForm = z.infer<typeof chefSignupSchema>

export default function ChefSignupPage() {
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [userExists, setUserExists] = useState(false)
  const [existingEmail, setExistingEmail] = useState('')

  const { register, handleSubmit, formState: { errors } } = useForm<ChefSignupForm>({
    resolver: zodResolver(chefSignupSchema),
  })

  const signupMutation = useMutation({
    mutationFn: async (data: ChefSignupForm) => {
      const result = await authService.register({
        email: data.email,
        name: data.name,
        role: 'chef',
        cookingLocation: data.cookingLocation,
        yearsExperience: data.yearsExperience,
      })
      return result.data as { email: string; role: string; message: string }
    },
    onSuccess: (data) => {
      toast.success('Check your email for verification link')
      navigate('/auth/verify', { state: { email: data.email || '' } })
    },
    onError: (error: any) => {
      const errorMessage = error.message || 'Signup failed'
      
      // Check if user already exists
      if (errorMessage.includes('already exists') || errorMessage.includes('already-exists')) {
        setUserExists(true)
        setExistingEmail('')
        toast.error('An account with this email already exists')
      } else {
        toast.error(errorMessage)
      }
    },
  })

  const onSubmit = async (data: ChefSignupForm) => {
    setIsSubmitting(true)
    signupMutation.mutate(data)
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
              Start your culinary journey
            </h1>
          </div>

          <div className="bg-white rounded-xl shadow-medium p-8">
            {/* User Exists Message */}
            {userExists && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-primary-50 border border-primary-200 rounded-lg"
              >
                <p className="text-sm text-gray-700 mb-3">
                  An account with this email already exists. Would you like to sign in instead?
                </p>
                <Button
                  onClick={() => navigate('/login')}
                  className="w-full"
                  size="sm"
                >
                  Sign In
                </Button>
              </motion.div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <Input
                label="Full name"
                placeholder="Your name"
                {...register('name')}
                error={errors.name?.message}
              />

              <Input
                label="Email address"
                type="email"
                placeholder="chef@example.com"
                {...register('email', {
                  onChange: () => {
                    // Reset user exists state when email changes
                    if (userExists) {
                      setUserExists(false)
                    }
                  }
                })}
                error={errors.email?.message}
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Where do you cook most often?
                </label>
                <select
                  {...register('cookingLocation')}
                  className="input"
                >
                  <option value="">Select...</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="home">Home</option>
                  <option value="catering">Catering</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Years of experience (Optional)
                </label>
                <select
                  {...register('yearsExperience')}
                  className="input"
                >
                  <option value="">Select...</option>
                  <option value="0-2">0-2</option>
                  <option value="3-5">3-5</option>
                  <option value="6-10">6-10</option>
                  <option value="10+">10+</option>
                </select>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isSubmitting}
              >
                Continue
              </Button>
            </form>

            <p className="text-center text-sm text-gray-500 mt-6">
              You can complete your profile later.
            </p>

            <div className="mt-6 pt-6 border-t border-gray-200 text-center">
              <p className="text-sm text-gray-600">
                Already have an account?{' '}
                <Link to="/login" className="text-primary-500 hover:underline font-medium">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

