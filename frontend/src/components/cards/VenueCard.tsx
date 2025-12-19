import { motion } from 'framer-motion'
import { MapPin, Users, Building2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface VenueCardProps {
  id: string
  name: string
  type?: string
  address: {
    city: string
    country: string
    street?: string
    state?: string
  }
  capacity: number
  amenities?: string[]
  description?: string
  images?: string[]
}

export default function VenueCard({
  id,
  name,
  type,
  address,
  capacity,
  amenities,
  description,
  images,
}: VenueCardProps) {
  const navigate = useNavigate()
  const primaryImage = images && images.length > 0 ? images[0] : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className="bg-white rounded-xl shadow-sm hover:shadow-md transition-all overflow-hidden cursor-pointer"
      onClick={() => navigate(`/venue/${id}`)}
    >
      {/* Image */}
      {primaryImage ? (
        <div className="relative h-48 w-full overflow-hidden">
          <img
            src={primaryImage}
            alt={name}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-3 right-3">
            <span className="px-3 py-1 bg-white/90 backdrop-blur-sm rounded-full text-xs font-medium text-gray-700 capitalize">
              {type ? type.replace('_', ' ') : 'Venue'}
            </span>
          </div>
        </div>
      ) : (
        <div className="relative h-48 w-full bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
          <Building2 className="h-16 w-16 text-primary-400" />
          <div className="absolute top-3 right-3">
            <span className="px-3 py-1 bg-white/90 backdrop-blur-sm rounded-full text-xs font-medium text-gray-700 capitalize">
              {type ? type.replace('_', ' ') : 'Venue'}
            </span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-5">
        <h3 className="font-semibold text-lg text-gray-900 mb-2 line-clamp-1">
          {name}
        </h3>
        
        {description && (
          <p className="text-sm text-gray-600 mb-3 line-clamp-2">
            {description}
          </p>
        )}

        {/* Location */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
          <MapPin className="h-4 w-4" />
          <span>
            {address.street && `${address.street}, `}
            {address.city}, {address.country}
          </span>
        </div>

        {/* Capacity */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
          <Users className="h-4 w-4" />
          <span>Capacity: {capacity} guests</span>
        </div>

        {/* Amenities */}
        {amenities && amenities.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {amenities.slice(0, 3).map((amenity, idx) => (
              <span
                key={idx}
                className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs"
              >
                {amenity}
              </span>
            ))}
            {amenities.length > 3 && (
              <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                +{amenities.length - 3} more
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}

