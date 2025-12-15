import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChefHat, Compass } from 'lucide-react'
import Button from '../../components/ui/Button'

export default function WelcomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const role = location.state?.role || 'fan' // 'chef' or 'fan'

  if (role === 'chef') {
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
                Create your profile
              </Button>
              <Button
                onClick={() => navigate('/feed')}
                variant="ghost"
                className="w-full"
              >
                Do this later
              </Button>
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

