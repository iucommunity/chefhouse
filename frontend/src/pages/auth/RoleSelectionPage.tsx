import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChefHat, Heart } from 'lucide-react'

export default function RoleSelectionPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h1 className="text-5xl font-heading font-bold text-gray-900 mb-4">
            ChefHouse
          </h1>
          <p className="text-xl text-gray-600 max-w-md mx-auto">
            Built for chefs, not influencers.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Chef Card */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <button
              onClick={() => navigate('/auth/chef')}
              className="w-full bg-white rounded-xl shadow-soft p-8 text-left hover:shadow-medium transition-all duration-200 hover:scale-[1.02] group"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 rounded-full bg-primary-50 flex items-center justify-center group-hover:bg-primary-100 transition-colors">
                  <ChefHat className="h-8 w-8 text-primary-500" />
                </div>
                <h2 className="text-2xl font-heading font-semibold text-gray-900">
                  I am a Chef
                </h2>
              </div>
              <p className="text-gray-600 leading-relaxed">
                A professional space to teach, host, and build your culinary voice.
              </p>
            </button>
          </motion.div>

          {/* Food Lover Card */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <button
              onClick={() => navigate('/auth/fan')}
              className="w-full bg-white rounded-xl shadow-soft p-8 text-left hover:shadow-medium transition-all duration-200 hover:scale-[1.02] group"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 rounded-full bg-secondary-50 flex items-center justify-center group-hover:bg-secondary-100 transition-colors">
                  <Heart className="h-8 w-8 text-secondary-500" />
                </div>
                <h2 className="text-2xl font-heading font-semibold text-gray-900">
                  I am a Food Lover
                </h2>
              </div>
              <p className="text-gray-600 leading-relaxed">
                Learn directly from chefs and join intimate experiences.
              </p>
            </button>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="text-center"
        >
          <button
            onClick={() => navigate('/login')}
            className="text-gray-600 hover:text-gray-900 transition-colors text-sm"
          >
            Already have an account? Sign in
          </button>
        </motion.div>
      </div>
    </div>
  )
}

