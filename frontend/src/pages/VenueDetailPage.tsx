import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, MapPin, Users, Building2 } from 'lucide-react'
import { venueService } from '../services/firebase'
import Button from '../components/ui/Button'

export default function VenueDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: venue, isLoading } = useQuery({
    queryKey: ['venue', id],
    queryFn: async () => {
      if (!id) throw new Error('Venue ID is required')
      return await venueService.getVenue(id)
    },
    enabled: !!id,
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading venue...</p>
        </div>
      </div>
    )
  }

  if (!venue) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 text-lg mb-2">Venue not found</p>
          <Button onClick={() => navigate('/venues')}>Back to Venues</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        {/* Back Button */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-6"
        >
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </motion.div>

        {/* Venue Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm overflow-hidden mb-6"
        >
          {/* Images */}
          {venue.images && venue.images.length > 0 ? (
            <div className="relative h-64 md:h-96 w-full overflow-hidden">
              <img
                src={venue.images[0]}
                alt={venue.name}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="relative h-64 md:h-96 w-full bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
              <Building2 className="h-24 w-24 text-primary-400" />
            </div>
          )}

          {/* Venue Info */}
          <div className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h1 className="text-3xl font-heading font-bold text-gray-900 mb-2">
                  {venue.name}
                </h1>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium capitalize">
                    {venue.type.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="flex items-center gap-2 text-gray-600 mb-4">
              <MapPin className="h-5 w-5" />
              <div>
                {venue.address.street && <p>{venue.address.street}</p>}
                <p>
                  {venue.address.city}
                  {venue.address.state && `, ${venue.address.state}`}
                  {venue.address.zipCode && ` ${venue.address.zipCode}`}
                </p>
                <p>{venue.address.country}</p>
              </div>
            </div>

            {/* Capacity */}
            <div className="flex items-center gap-2 text-gray-600 mb-4">
              <Users className="h-5 w-5" />
              <span className="font-medium">Capacity: {venue.capacity} guests</span>
            </div>

            {/* Description */}
            {venue.description && (
              <div className="mb-4">
                <h3 className="font-semibold text-gray-900 mb-2">About</h3>
                <p className="text-gray-700 whitespace-pre-wrap">{venue.description}</p>
              </div>
            )}

            {/* Amenities */}
            {venue.amenities && venue.amenities.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">Amenities</h3>
                <div className="flex flex-wrap gap-2">
                  {venue.amenities.map((amenity: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Additional Images */}
        {venue.images && venue.images.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl shadow-sm p-6"
          >
            <h3 className="font-semibold text-gray-900 mb-4">Gallery</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {venue.images.slice(1).map((image: string, idx: number) => (
                <div key={idx} className="relative h-48 rounded-lg overflow-hidden">
                  <img
                    src={image}
                    alt={`${venue.name} ${idx + 2}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

