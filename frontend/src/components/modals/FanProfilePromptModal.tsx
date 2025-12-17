import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Button from '../ui/Button'

interface FanProfilePromptModalProps {
  isOpen: boolean
  onClose: () => void
  trigger: 'first_join' | 'first_payment' | 'first_session_end'
}

export default function FanProfilePromptModal({ isOpen, onClose, trigger }: FanProfilePromptModalProps) {
  const navigate = useNavigate()

  const handleSetupProfile = () => {
    navigate('/fan/profile/setup')
    onClose()
  }

  const getTriggerMessage = () => {
    switch (trigger) {
      case 'first_join':
        return "You've joined your first session!"
      case 'first_payment':
        return "Payment confirmed!"
      case 'first_session_end':
        return "You've completed your first session!"
      default:
        return "Great choice!"
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 relative">
              {/* Close button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Icon */}
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-pink-500 rounded-full flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
              </div>

              {/* Content */}
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {getTriggerMessage()}
                </h2>
                <p className="text-gray-600 mb-4">
                  Complete your profile to help chefs understand your preferences and get personalized session recommendations.
                </p>
                <div className="bg-orange-50 border border-orange-100 rounded-lg p-4 text-left">
                  <p className="text-sm text-gray-700 mb-2 font-medium">
                    It takes less than 2 minutes:
                  </p>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Tell us about your cuisine interests</li>
                    <li>• Share your dietary preferences</li>
                    <li>• Choose your experience types</li>
                  </ul>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleSetupProfile}
                  variant="primary"
                  className="w-full"
                >
                  Complete Profile Now
                </Button>
                <button
                  onClick={onClose}
                  className="text-sm text-gray-600 hover:text-gray-900 py-2"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

