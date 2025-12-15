import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail } from 'lucide-react'
import Button from '../../components/ui/Button'

export default function AuthChoicePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const path = location.pathname
  const role = path.includes('chef') ? 'chef' : 'fan'

  const handleEmailContinue = () => {
    const path = location.pathname
    if (path.includes('chef')) {
      navigate('/auth/chef/signup', { state: { role: 'chef' } })
    } else {
      navigate('/auth/fan/signup', { state: { role: 'fan' } })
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
            <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
              Welcome to ChefHouse
            </h1>
            <p className="text-gray-600">How would you like to continue?</p>
          </div>

          <div className="bg-white rounded-xl shadow-medium p-8 space-y-4">
            <Button
              onClick={handleEmailContinue}
              className="w-full flex items-center justify-center gap-3"
              size="lg"
            >
              <Mail className="h-5 w-5" />
              Continue with Email
            </Button>

            {/* Future: Social auth buttons (commented out for now) */}
            {/* 
            <Button
              variant="secondary"
              className="w-full flex items-center justify-center gap-3"
              size="lg"
            >
              <span>Continue with Google</span>
            </Button>
            
            <Button
              variant="secondary"
              className="w-full flex items-center justify-center gap-3"
              size="lg"
            >
              <span>Continue with Apple</span>
            </Button>
            */}

            <p className="text-center text-sm text-gray-500 mt-6">
              We never sell your data.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

