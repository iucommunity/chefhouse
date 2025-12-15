import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChefHat, Sparkles } from 'lucide-react'
import { auth } from '../config/firebase'
import { chefProfileService } from '../services/firebase'
import { useQuery } from '@tanstack/react-query'
import Button from '../components/ui/Button'

export default function FeedPage() {
  const navigate = useNavigate()

  // Check if user is a chef and if their profile is complete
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

  const { data: profileComplete } = useQuery({
    queryKey: ['chefProfileComplete', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid) return null
      try {
        return await chefProfileService.checkComplete()
      } catch {
        return null
      }
    },
    enabled: !!(currentUser as any)?.uid,
  })

  useEffect(() => {
    if (currentUser && profileComplete && !profileComplete.complete) {
      // Show a gentle reminder, but don't block
    }
  }, [currentUser, profileComplete])

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-12"
        >
          <div className="w-20 h-20 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <ChefHat className="h-10 w-10 text-primary-500" />
          </div>
          <h1 className="text-3xl font-heading font-bold text-gray-900 mb-4">
            Your Feed
          </h1>
          <p className="text-lg text-gray-600 mb-8 max-w-md mx-auto">
            Stories and experiences from chefs you follow will appear here.
          </p>

          {currentUser && profileComplete && !profileComplete.complete && (
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6 max-w-md mx-auto">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-primary-500" />
                <h2 className="text-lg font-heading font-bold text-gray-900">
                  Complete Your Profile
                </h2>
              </div>
              <p className="text-gray-600 mb-4 text-sm">
                To create experiences and share your culinary journey, complete your professional profile first.
              </p>
              <Button
                onClick={() => navigate('/chef/profile/create')}
                className="w-full"
              >
                Complete Profile
              </Button>
            </div>
          )}

          <div className="text-gray-500 text-sm">
            Feed coming soon...
          </div>
        </motion.div>
      </div>
    </div>
  )
}
