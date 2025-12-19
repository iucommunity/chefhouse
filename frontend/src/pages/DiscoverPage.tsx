import { useState } from 'react'
import { motion } from 'framer-motion'
import { Compass, Calendar, Building2, Users, Filter, Search } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { sessionService, venueService } from '../services/firebase'
import SessionPreviewCard from '../components/cards/SessionPreviewCard'
import VenueCard from '../components/cards/VenueCard'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

type TabType = 'sessions' | 'venues' | 'people'
type TimeFilter = 'thisWeek' | 'thisMonth' | 'later' | null
type CategoryFilter = 'dinner' | 'workshop' | 'tasting' | 'pop-up' | 'other' | null
type SkillLevelFilter = 'beginner' | 'intermediate' | 'advanced' | 'all' | null

export default function DiscoverPage() {
  const [activeTab, setActiveTab] = useState<TabType>('sessions')
  const [searchQuery, setSearchQuery] = useState('')
  
  // Session filters
  const [timeFilter, setTimeFilter] = useState<TimeFilter>(null)
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(null)
  const [skillLevelFilter, setSkillLevelFilter] = useState<SkillLevelFilter>(null)
  const [cityFilter, setCityFilter] = useState('')
  
  // Venue filters
  const [venueTypeFilter, setVenueTypeFilter] = useState<string | null>(null)
  const [venueCityFilter, setVenueCityFilter] = useState('')
  const [venueCountryFilter, setVenueCountryFilter] = useState('')

  // Sessions query
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['discoverableSessions', timeFilter, categoryFilter, skillLevelFilter, cityFilter],
    queryFn: async () => {
      return await sessionService.getDiscoverableSessions({
        timeFilter: timeFilter || undefined,
        categoryFilter: categoryFilter || undefined,
        skillLevelFilter: skillLevelFilter || undefined,
        city: cityFilter || undefined,
        limit: 50,
      })
    },
    enabled: activeTab === 'sessions',
  })

  // Venues query
  const { data: venues, isLoading: venuesLoading } = useQuery({
    queryKey: ['venues', venueCityFilter, venueCountryFilter],
    queryFn: async () => {
      return await venueService.getVenues({
        city: venueCityFilter || undefined,
        country: venueCountryFilter || undefined,
      })
    },
    enabled: activeTab === 'venues',
  })

  const clearSessionFilters = () => {
    setTimeFilter(null)
    setCategoryFilter(null)
    setSkillLevelFilter(null)
    setCityFilter('')
  }

  const clearVenueFilters = () => {
    setVenueTypeFilter(null)
    setVenueCityFilter('')
    setVenueCountryFilter('')
  }

  const hasActiveSessionFilters = timeFilter || categoryFilter || skillLevelFilter || cityFilter
  const hasActiveVenueFilters = venueTypeFilter || venueCityFilter || venueCountryFilter

  // Filter sessions by search
  const filteredSessions = sessions?.filter((session: any) => {
    if (!searchQuery) return true
    const searchLower = searchQuery.toLowerCase()
    return (
      session.title?.toLowerCase().includes(searchLower) ||
      session.description?.toLowerCase().includes(searchLower) ||
      session.purposeStatement?.toLowerCase().includes(searchLower)
    )
  })

  // Filter venues by search and type
  const filteredVenues = venues?.filter((venue: any) => {
    if (!venue || venue.status !== 'approved') return false
    if (venueTypeFilter && venue.type !== venueTypeFilter) return false
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase()
      if (
        !venue.name?.toLowerCase().includes(searchLower) &&
        !venue.description?.toLowerCase().includes(searchLower)
      ) {
        return false
      }
    }
    return true
  })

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
            Discover
          </h1>
          <p className="text-gray-600 text-lg">
            Explore culinary experiences, venues, and people
          </p>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-1 mb-6 flex gap-1"
        >
          <button
            onClick={() => setActiveTab('sessions')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'sessions'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Sessions
          </button>
          <button
            onClick={() => setActiveTab('venues')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'venues'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Venues
          </button>
          <button
            onClick={() => setActiveTab('people')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'people'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Users className="h-4 w-4" />
            People
          </button>
        </motion.div>

        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mb-6"
        >
          <Input
            type="text"
            placeholder={activeTab === 'sessions' ? 'Search sessions...' : activeTab === 'venues' ? 'Search venues...' : 'Search people...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search className="h-4 w-4" />}
          />
        </motion.div>

        {/* Content with Sidebar */}
        <div className="flex gap-6">
          {/* Left Sidebar - Filters */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="w-64 flex-shrink-0"
          >
            <div className="bg-white rounded-xl shadow-sm p-6 sticky top-24">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Filter className="h-5 w-5 text-gray-600" />
                  <h3 className="font-semibold text-gray-900">Filters</h3>
                </div>
                {activeTab === 'sessions' && hasActiveSessionFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearSessionFilters}
                  >
                    Clear
                  </Button>
                )}
                {activeTab === 'venues' && hasActiveVenueFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearVenueFilters}
                  >
                    Clear
                  </Button>
                )}
              </div>

              {activeTab === 'sessions' && (
                <div className="space-y-6">
                  {/* Time Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      When
                    </label>
                    <div className="space-y-2">
                      {[
                        { value: 'thisWeek', label: 'This Week' },
                        { value: 'thisMonth', label: 'This Month' },
                        { value: 'later', label: 'Later' },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setTimeFilter(timeFilter === option.value ? null : option.value as TimeFilter)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                            timeFilter === option.value
                              ? 'bg-primary-50 text-primary-700 font-medium'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Category
                    </label>
                    <div className="space-y-2">
                      {[
                        { value: 'dinner', label: 'Dinner' },
                        { value: 'workshop', label: 'Workshop' },
                        { value: 'tasting', label: 'Tasting' },
                        { value: 'pop-up', label: 'Pop-up' },
                        { value: 'other', label: 'Other' },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setCategoryFilter(categoryFilter === option.value ? null : option.value as CategoryFilter)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                            categoryFilter === option.value
                              ? 'bg-primary-50 text-primary-700 font-medium'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Skill Level Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Skill Level
                    </label>
                    <div className="space-y-2">
                      {[
                        { value: 'beginner', label: 'Beginner' },
                        { value: 'intermediate', label: 'Intermediate' },
                        { value: 'advanced', label: 'Advanced' },
                        { value: 'all', label: 'All Levels' },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setSkillLevelFilter(skillLevelFilter === option.value ? null : option.value as SkillLevelFilter)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                            skillLevelFilter === option.value
                              ? 'bg-primary-50 text-primary-700 font-medium'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* City Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City
                    </label>
                    <Input
                      type="text"
                      placeholder="Enter city"
                      value={cityFilter}
                      onChange={(e) => setCityFilter(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'venues' && (
                <div className="space-y-6">
                  {/* Venue Type Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Type
                    </label>
                    <div className="space-y-2">
                      {[
                        { value: 'restaurant', label: 'Restaurant' },
                        { value: 'private_venue', label: 'Private Venue' },
                        { value: 'event_space', label: 'Event Space' },
                        { value: 'cooking_studio', label: 'Cooking Studio' },
                        { value: 'other', label: 'Other' },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setVenueTypeFilter(venueTypeFilter === option.value ? null : option.value)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                            venueTypeFilter === option.value
                              ? 'bg-primary-50 text-primary-700 font-medium'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* City Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City
                    </label>
                    <Input
                      type="text"
                      placeholder="Enter city"
                      value={venueCityFilter}
                      onChange={(e) => setVenueCityFilter(e.target.value)}
                    />
                  </div>

                  {/* Country Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Country
                    </label>
                    <Input
                      type="text"
                      placeholder="Enter country"
                      value={venueCountryFilter}
                      onChange={(e) => setVenueCountryFilter(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'people' && (
                <div className="text-center py-8 text-gray-500">
                  <Users className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-sm">People discovery coming soon</p>
                </div>
              )}
            </div>
          </motion.div>

          {/* Main Content */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="flex-1"
          >
            {activeTab === 'sessions' && (
              <SessionsTab sessions={filteredSessions} isLoading={sessionsLoading} />
            )}
            {activeTab === 'venues' && (
              <VenuesTab venues={filteredVenues} isLoading={venuesLoading} />
            )}
            {activeTab === 'people' && (
              <PeopleTab />
            )}
          </motion.div>
        </div>
      </div>
    </div>
  )
}

// Sessions Tab Component
function SessionsTab({ sessions, isLoading }: { sessions: any[] | undefined; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading sessions...</p>
        </div>
      </div>
    )
  }

  if (!sessions || sessions.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No sessions found</p>
        <p className="text-gray-500 text-sm">
          Try adjusting your filters or check back later
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {sessions.map((session: any) => (
        <SessionPreviewCard
          key={session.id}
          id={session.id}
          title={session.title}
          purposeStatement={session.purposeStatement}
          category={session.category}
          startDate={session.startDate}
          duration={session.duration}
          locationType={session.locationType}
          address={session.address}
          maxGuests={session.maxGuests}
          price={session.price}
          currency={session.currency}
          isFree={session.isFree}
          imageUrl={session.imageUrl}
          chef={session.chef || {
            id: session.chefId || '',
            fullName: 'Chef',
            chefTitle: undefined,
            avatarUrl: undefined,
          }}
          attendeeCount={session.attendeeCount}
          remainingSeats={session.remainingSeats}
          isFull={session.isFull}
        />
      ))}
    </div>
  )
}

// Venues Tab Component
function VenuesTab({ venues, isLoading }: { venues: any[] | undefined; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading venues...</p>
        </div>
      </div>
    )
  }

  if (!venues || venues.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No venues found</p>
        <p className="text-gray-500 text-sm">
          Try adjusting your filters or check back later
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {venues.map((venue: any) => (
        <VenueCard key={venue.id} venue={venue} />
      ))}
    </div>
  )
}

// People Tab Component
function PeopleTab() {
  return (
    <div className="bg-white rounded-xl shadow-sm p-12 text-center">
      <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
      <p className="text-gray-600 text-lg mb-2">People discovery coming soon</p>
      <p className="text-gray-500 text-sm">
        Connect with chefs and fellow food enthusiasts
      </p>
    </div>
  )
}

