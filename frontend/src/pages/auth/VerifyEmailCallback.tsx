import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { api } from '../../services/api'
import toast from 'react-hot-toast'

export default function VerifyEmailCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')

  const verifyMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post('/auth/verify-email', { token })
      return response.data
    },
    onSuccess: (data) => {
      // Store token
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      
      toast.success('Email verified! Welcome to ChefHouse')
      
      // Navigate to welcome screen
      navigate('/auth/welcome', { state: { role: data.user.role } })
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Invalid or expired verification link')
      navigate('/login')
    },
  })

  useEffect(() => {
    if (token) {
      verifyMutation.mutate(token)
    } else {
      toast.error('Invalid verification link')
      navigate('/login')
    }
  }, [token])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
        <p className="text-gray-600">Verifying your email...</p>
      </div>
    </div>
  )
}

