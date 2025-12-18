import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { 
  Filter, 
  MapPin, 
  Building2,
  Search
} from 'lucide-react'
import { venueService } from '../services/firebase'
import VenueCard from '../components/cards/VenueCard'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

type VenueTypeFilter = 'restaurant' | 'private_venue' | 'event_space' | 'cooking_studio' | 'other' | null

export default function VenuesPage() {
  const [typeFilter, setTypeFilter] = useState<VenueTypeFilter>(null)
  const [cityFilter, setCityFilter] = useState('')
  const [countryFilter, setCountryFilter] = useState('')

  const { data: venues, isLoading } = useQuery({
    queryKey: ['venues', cityFilter, countryFilter],
    queryFn: async () => {
      return await venueService.getVenues({
        city: cityFilter || undefined,
        country: countryFilter || undefined,
      })
    },
  })

  // Filter venues by type on the frontend (since backend doesn't support type filter yet)
  const filteredVenues = venues?.filter((venue: any) => {
    if (typeFilter && venue.type !== typeFilter) {
      return false
    }
    return true
  })

  const clearFilters = () => {
    setTypeFilter(null)
    setCityFilter('')
    setCountryFilter('')
  }

  const hasActiveFilters = typeFilter || cityFilter || countryFilter

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
            Discover Venues
          </h1>
          <p className="text-gray-600 text-lg">
            Find the perfect space for your culinary experiences
          </p>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-6 mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-gray-600" />
              <h3 className="font-semibold text-gray-900">Filters</h3>
            </div>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                Clear All
              </Button>
            )}
          </div>

          {/* Type Filter */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="h-4 w-4 text-gray-500" />
              <label className="text-sm font-medium text-gray-700">Venue Type</label>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['restaurant', 'private_venue', 'event_space', 'cooking_studio', 'other'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setTypeFilter(typeFilter === type ? null : type)}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-all capitalize ${
                    typeFilter === type
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {type.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Location Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="h-4 w-4 text-gray-500" />
                <label className="text-sm font-medium text-gray-700">City</label>
              </div>
              <Input
                type="text"
                placeholder="Search by city..."
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                icon={<Search className="h-4 w-4" />}
              />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="h-4 w-4 text-gray-500" />
                <label className="text-sm font-medium text-gray-700">Country</label>
              </div>
              <Input
                type="text"
                placeholder="Search by country..."
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                icon={<Search className="h-4 w-4" />}
              />
            </div>
          </div>
        </motion.div>

        {/* Results */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading venues...</p>
            </div>
          </div>
        ) : filteredVenues && filteredVenues.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredVenues.map((venue: any) => (
              <VenueCard
                key={venue.id}
                id={venue.id}
                name={venue.name}
                type={venue.type}
                address={venue.address}
                capacity={venue.capacity}
                amenities={venue.amenities}
                description={venue.description}
                images={venue.images}
              />
            ))}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center py-12"
          >
            <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No venues found</p>
            <p className="text-gray-500 text-sm">
              {hasActiveFilters 
                ? 'Try adjusting your filters to see more results.'
                : 'No venues available at this time.'}
            </p>
          </motion.div>
        )}
      </div>
    </div>
  )
}

