import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ChefHat, User } from 'lucide-react'
import { auth } from '../config/firebase'
import { firestoreService } from '../services/firebase'
import Button from '../components/ui/Button'

export default function ProfilePage() {
  const navigate = useNavigate()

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

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Please sign in to view your profile.</p>
          <Button onClick={() => navigate('/login')}>Sign In</Button>
        </div>
      </div>
    )
  }

  const role = (userData as any)?.role || 'fan'

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-8"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 rounded-full bg-primary-50 flex items-center justify-center">
              {role === 'chef' ? (
                <ChefHat className="h-10 w-10 text-primary-500" />
              ) : (
                <User className="h-10 w-10 text-primary-500" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-heading font-bold text-gray-900">
                {(currentUser as any)?.email}
              </h1>
              <p className="text-gray-600 capitalize">{role}</p>
            </div>
          </div>

          {role === 'chef' && (
            <Button
              onClick={() => navigate('/chef/profile/create')}
              className="w-full md:w-auto"
            >
              Manage Chef Profile
            </Button>
          )}
        </motion.div>
      </div>
    </div>
  )
}
