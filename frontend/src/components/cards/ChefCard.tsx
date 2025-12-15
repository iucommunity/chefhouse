import { Link } from 'react-router-dom'
import { Verified, MapPin, ChefHat } from 'lucide-react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'
import { motion } from 'framer-motion'
import Card from '../ui/Card'

interface ChefCardProps {
  id: string
  name: string
  avatar: string
  specialties: string[]
  location: string
  verified: boolean
  followerCount: number
  restaurant?: string
}

export default function ChefCard({
  id,
  name,
  avatar,
  specialties,
  location,
  verified,
  followerCount,
  restaurant,
}: ChefCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Link to={`/chef/${id}`}>
        <Card hover className="text-center">
          {/* Avatar */}
          <div className="relative inline-block mb-4">
            <div className="relative w-24 h-24 rounded-full overflow-hidden ring-4 ring-white shadow-medium">
              <LazyLoadImage
                src={avatar}
                alt={name}
                effect="blur"
                className="w-full h-full object-cover"
              />
            </div>
            {verified && (
              <div className="absolute bottom-0 right-0 bg-primary-500 rounded-full p-1.5">
                <Verified className="h-4 w-4 text-white" />
              </div>
            )}
          </div>

          {/* Name */}
          <h3 className="text-xl font-heading font-semibold text-gray-900 mb-1 flex items-center justify-center gap-2">
            {name}
            {verified && (
              <Verified className="h-5 w-5 text-primary-500" />
            )}
          </h3>

          {/* Restaurant */}
          {restaurant && (
            <div className="flex items-center justify-center gap-1 text-gray-600 mb-2">
              <ChefHat className="h-4 w-4" />
              <span className="text-sm">{restaurant}</span>
            </div>
          )}

          {/* Location */}
          <div className="flex items-center justify-center gap-1 text-gray-500 mb-3">
            <MapPin className="h-4 w-4" />
            <span className="text-sm">{location}</span>
          </div>

          {/* Specialties */}
          <div className="flex flex-wrap justify-center gap-2 mb-4">
            {specialties.slice(0, 2).map((specialty) => (
              <span
                key={specialty}
                className="px-3 py-1 bg-secondary-100 text-secondary-700 text-xs rounded-full font-medium"
              >
                {specialty}
              </span>
            ))}
          </div>

          {/* Follower Count */}
          <div className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{followerCount.toLocaleString()}</span> followers
          </div>
        </Card>
      </Link>
    </motion.div>
  )
}

