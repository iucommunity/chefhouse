import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { api } from '../../services/api'
import toast from 'react-hot-toast'

export default function MagicLinkCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')

  const verifyMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post('/auth/verify-magic-link', { token })
      return response.data
    },
    onSuccess: (data) => {
      // Store token
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      
      toast.success('Welcome back!')
      
      // Navigate to welcome or feed
      if (!data.user.emailVerified) {
        navigate('/auth/verify', { state: { email: data.user.email } })
      } else {
        navigate('/auth/welcome', { state: { role: data.user.role } })
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Invalid or expired link')
      navigate('/login')
    },
  })

  useEffect(() => {
    if (token) {
      verifyMutation.mutate(token)
    } else {
      toast.error('Invalid link')
      navigate('/login')
    }
  }, [token])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
        <p className="text-gray-600">Verifying your link...</p>
      </div>
    </div>
  )
}

