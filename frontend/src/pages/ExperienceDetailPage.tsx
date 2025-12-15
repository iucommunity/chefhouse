import { motion } from 'framer-motion'
import { Calendar, MapPin, Users } from 'lucide-react'

export default function ExperienceDetailPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-12"
        >
          <h1 className="text-3xl font-heading font-bold text-gray-900 mb-4">
            Experience Details
          </h1>
          <p className="text-gray-600">
            Experience details will be available here once experiences are created.
          </p>
        </motion.div>
      </div>
    </div>
  )
}
