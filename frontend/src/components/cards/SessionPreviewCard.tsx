import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  DollarSign,
  ChefHat
} from 'lucide-react'

interface SessionPreviewCardProps {
  id: string
  title: string
  purposeStatement?: string
  category: string
  startDate: any // Firestore Timestamp or serialized
  duration: number
  locationType: string
  address?: {
    city?: string
    country?: string
  }
  maxGuests: number
  price: number
  currency: string
  isFree: boolean
  imageUrl?: string
  chef: {
    id: string
    fullName: string
    chefTitle?: string
    avatarUrl?: string
  }
  attendeeCount?: number
  remainingSeats?: number
  isFull?: boolean
}

const categoryLabels: Record<string, string> = {
  'dinner': 'Dinner',
  'workshop': 'Workshop',
  'tasting': 'Tasting',
  'pop-up': 'Pop-up',
  'other': 'Other',
}

const locationTypeLabels: Record<string, string> = {
  'restaurant': 'Restaurant',
  'private_venue': 'Private Venue',
  'outdoor': 'Outdoor',
  'chef_provided': 'Chef Provided',
}

export default function SessionPreviewCard({
  id,
  title,
  purposeStatement,
  category,
  startDate,
  duration,
  locationType,
  address,
  maxGuests,
  price,
  currency,
  isFree,
  imageUrl,
  chef,
  attendeeCount,
  remainingSeats,
  isFull,
}: SessionPreviewCardProps) {
  // Parse start date
  let parsedDate: Date | null = null
  if (startDate) {
    if (startDate.toDate && typeof startDate.toDate === 'function') {
      parsedDate = startDate.toDate()
    } else if (startDate.seconds) {
      parsedDate = new Date(startDate.seconds * 1000)
    } else if (startDate instanceof Date) {
      parsedDate = startDate
    } else if (typeof startDate === 'string') {
      parsedDate = new Date(startDate)
    }
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    })
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <Link to={`/session/${id}`}>
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow"
      >
        {/* Image */}
        {imageUrl ? (
          <div className="relative h-48 w-full overflow-hidden">
            <img
              src={imageUrl}
              alt={title}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3">
              <span className="px-3 py-1 bg-white/90 backdrop-blur-sm rounded-full text-sm font-medium text-gray-900">
                {categoryLabels[category] || category}
              </span>
            </div>
          </div>
        ) : (
          <div className="h-48 w-full bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
            <ChefHat className="h-16 w-16 text-primary-500 opacity-50" />
          </div>
        )}

        {/* Content */}
        <div className="p-5">
          {/* Chef Info */}
          {chef && (
            <div className="flex items-center gap-3 mb-3">
              {chef.avatarUrl ? (
                <img
                  src={chef.avatarUrl}
                  alt={chef.fullName}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                  <ChefHat className="h-4 w-4 text-primary-500" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {chef.fullName || 'Chef'}
                </p>
                {chef.chefTitle && (
                  <p className="text-xs text-gray-500 truncate">
                    {chef.chefTitle}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Title */}
          <h3 className="text-lg font-heading font-bold text-gray-900 mb-2 line-clamp-2">
            {title}
          </h3>

          {/* Purpose Statement */}
          {purposeStatement && (
            <p className="text-sm text-gray-600 mb-4 line-clamp-2">
              {purposeStatement}
            </p>
          )}

          {/* Key Details */}
          <div className="space-y-2 mb-4">
            {parsedDate && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Calendar className="h-4 w-4 text-primary-500 flex-shrink-0" />
                <span className="font-medium">
                  {formatDate(parsedDate)} at {formatTime(parsedDate)}
                </span>
              </div>
            )}
            
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="h-4 w-4 text-primary-500 flex-shrink-0" />
              <span>{duration} minutes</span>
            </div>

            {(address?.city || locationType) && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <MapPin className="h-4 w-4 text-primary-500 flex-shrink-0" />
                <span className="truncate">
                  {address?.city ? `${address.city}${address.country ? `, ${address.country}` : ''}` : locationTypeLabels[locationType] || locationType}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Users className="h-4 w-4 text-primary-500 flex-shrink-0" />
              <span>
                {attendeeCount !== undefined 
                  ? `${attendeeCount} / ${maxGuests} guests`
                  : `Up to ${maxGuests} guests`}
              </span>
              {remainingSeats !== undefined && remainingSeats > 0 && (
                <span className="text-xs text-green-600">
                  ({remainingSeats} left)
                </span>
              )}
              {isFull && (
                <span className="text-xs text-red-600 font-medium">Full</span>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
              <DollarSign className="h-4 w-4 text-primary-500 flex-shrink-0" />
              <span>
                {isFree ? 'Free' : `${currency} ${price.toFixed(2)}`}
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    </Link>
  )
}

