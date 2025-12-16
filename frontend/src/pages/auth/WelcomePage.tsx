import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChefHat, Compass } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { auth } from '../../config/firebase'
import { firestoreService, chefProfileService } from '../../services/firebase'
import Button from '../../components/ui/Button'

export default function WelcomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const role = location.state?.role || 'fan' // 'chef' or 'fan'

  // Get current user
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

  // Get user data to check role
  const { data: userData } = useQuery({
    queryKey: ['userData', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid) return null
      return await firestoreService.getUser((currentUser as any).uid)
    },
    enabled: !!(currentUser as any)?.uid,
  })

  // Check chef profile status
  const { data: profileStatus } = useQuery({
    queryKey: ['chefProfileStatus', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid) return null
      try {
        return await chefProfileService.checkComplete()
      } catch {
        return null
      }
    },
    enabled: !!(currentUser as any)?.uid && ((userData as any)?.role === 'chef' || role === 'chef'),
  })

  // Determine actual role (from userData if available, otherwise from location state)
  const actualRole = (userData as any)?.role || role

  // Redirect if profile is completed (published)
  useEffect(() => {
    if (actualRole === 'chef' && profileStatus?.published) {
      // Profile is published, redirect to feed
      navigate('/feed', { replace: true })
    }
  }, [profileStatus, actualRole, navigate])

  if (actualRole === 'chef') {
    // Show loading state while checking profile
    if (profileStatus === undefined) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      )
    }

    // If profile is published, we'll redirect (handled by useEffect)
    // Show loading while redirecting
    if (profileStatus?.published) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Redirecting...</p>
          </div>
        </div>
      )
    }
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center"
          >
            <div className="w-20 h-20 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <ChefHat className="h-10 w-10 text-primary-500" />
            </div>
            <h1 className="text-4xl font-heading font-bold text-gray-900 mb-4">
              Welcome to your kitchen.
            </h1>
            <p className="text-lg text-gray-600 mb-8 leading-relaxed max-w-sm mx-auto">
              ChefHouse is a space to teach, host, and grow— without noise.
            </p>

            <div className="bg-white rounded-xl shadow-medium p-8 space-y-4">
              <Button
                onClick={() => navigate('/chef/profile/create')}
                className="w-full"
                size="lg"
              >
                {profileStatus && profileStatus.hasRequiredFields ? 'Complete Profile' : 'Create your profile'}
              </Button>
              {(!profileStatus || !profileStatus.hasRequiredFields) && (
                <Button
                  onClick={() => navigate('/feed')}
                  variant="ghost"
                  className="w-full"
                >
                  Do this later
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <div className="w-20 h-20 bg-secondary-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Compass className="h-10 w-10 text-secondary-500" />
          </div>
          <h1 className="text-4xl font-heading font-bold text-gray-900 mb-4">
            You're at the table.
          </h1>
          <p className="text-lg text-gray-600 mb-8 leading-relaxed max-w-sm mx-auto">
            Follow chefs and join experiences when you're ready.
          </p>

          <div className="bg-white rounded-xl shadow-medium p-8">
            <Button
              onClick={() => navigate('/explore')}
              className="w-full"
              size="lg"
            >
              Explore chefs
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

