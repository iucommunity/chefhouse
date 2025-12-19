import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Compass, Calendar, Building2, Users, Filter, Search, ChefHat, User } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { sessionService, venueService, chefProfileService, fanProfileService } from '../services/firebase'
import { db, auth } from '../config/firebase'
import { collection, query, where, getDocs, limit as firestoreLimit } from 'firebase/firestore'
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

  // People filters
  const [peopleRoleFilter, setPeopleRoleFilter] = useState<'chef' | 'fan' | null>(null)
  const [peopleCityFilter, setPeopleCityFilter] = useState('')
  // Chef-specific filters
  const [chefCuisineFilter, setChefCuisineFilter] = useState<string[]>([])
  const [chefSessionLevelFilter, setChefSessionLevelFilter] = useState<string | null>(null)
  const [chefVerifiedFilter, setChefVerifiedFilter] = useState<boolean | null>(null)
  // Fan-specific filters
  const [fanCuisineFilter, setFanCuisineFilter] = useState<string[]>([])
  const [fanDietaryFilter, setFanDietaryFilter] = useState<string[]>([])
  const [fanExperienceTypeFilter, setFanExperienceTypeFilter] = useState<string[]>([])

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
      const result = await venueService.getVenues({
        city: venueCityFilter || undefined,
        country: venueCountryFilter || undefined,
      })
      return result || []
    },
    enabled: activeTab === 'venues',
  })

  // People query - get all users with profiles
  const { data: people, isLoading: peopleLoading } = useQuery({
    queryKey: ['people', peopleRoleFilter, peopleCityFilter, chefCuisineFilter, chefSessionLevelFilter, chefVerifiedFilter, fanCuisineFilter, fanDietaryFilter, fanExperienceTypeFilter],
    queryFn: async () => {
      // Get current user ID to exclude them
      const currentUser = auth.currentUser
      const currentUserId = currentUser?.uid

      // Get all users from Firestore
      let usersQuery = query(collection(db, 'users'), firestoreLimit(100))
      
      // Filter by role if specified
      if (peopleRoleFilter) {
        usersQuery = query(collection(db, 'users'), where('role', '==', peopleRoleFilter), firestoreLimit(100))
      }

      const usersSnapshot = await getDocs(usersQuery)
      const users = usersSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))

      // Get profiles for each user
      const peopleWithProfiles = await Promise.all(
        users.map(async (user: any) => {
          // Skip current user
          if (currentUserId && user.id === currentUserId) {
            return null
          }

          // Skip admin and restaurant_admin roles
          if (user.role === 'admin' || user.role === 'restaurant_admin') {
            return null
          }

          // Skip inactive users
          if (user.status !== 'active') {
            return null
          }

          let profile: any = null
          let location: any = null

          if (user.role === 'chef') {
            try {
              profile = await chefProfileService.getProfile(user.id)
              if (profile && profile.status === 'published') {
                location = profile?.primaryLocation
              } else {
                return null // Skip unpublished chef profiles
              }
            } catch (e) {
              // Profile doesn't exist or not published
              return null
            }
          } else if (user.role === 'fan') {
            try {
              profile = await fanProfileService.getProfile(user.id)
              if (profile && profile.profileCompleted) {
                location = profile?.location
              } else {
                return null // Skip incomplete fan profiles
              }
            } catch (e) {
              // Profile doesn't exist
              return null
            }
          }

          // Filter by city if specified
          if (peopleCityFilter && location) {
            const cityLower = peopleCityFilter.toLowerCase()
            const profileCity = location?.city?.toLowerCase() || ''
            if (!profileCity.includes(cityLower)) {
              return null
            }
          }

          // Chef-specific filters
          if (user.role === 'chef' && profile) {
            // Cuisine filter
            if (chefCuisineFilter.length > 0) {
              const profileCuisines = profile.cuisineFocus || []
              const hasMatchingCuisine = chefCuisineFilter.some(filterCuisine => 
                profileCuisines.some((cuisine: string) => 
                  cuisine.toLowerCase().includes(filterCuisine.toLowerCase())
                )
              )
              if (!hasMatchingCuisine) return null
            }

            // Session level filter
            if (chefSessionLevelFilter && profile.sessionLevel !== chefSessionLevelFilter) {
              return null
            }

            // Verified filter
            if (chefVerifiedFilter !== null && profile.verified !== chefVerifiedFilter) {
              return null
            }
          }

          // Fan-specific filters
          if (user.role === 'fan' && profile) {
            // Cuisine interests filter
            if (fanCuisineFilter.length > 0) {
              const profileCuisines = profile.cuisineInterests || []
              const hasMatchingCuisine = fanCuisineFilter.some(filterCuisine => 
                profileCuisines.some((cuisine: string) => 
                  cuisine.toLowerCase().includes(filterCuisine.toLowerCase())
                )
              )
              if (!hasMatchingCuisine) return null
            }

            // Dietary preferences filter
            if (fanDietaryFilter.length > 0) {
              const profileDietary = profile.dietaryPreferences || []
              const hasMatchingDietary = fanDietaryFilter.some(filterDietary => 
                profileDietary.some((dietary: string) => 
                  dietary.toLowerCase().includes(filterDietary.toLowerCase())
                )
              )
              if (!hasMatchingDietary) return null
            }

            // Experience type filter
            if (fanExperienceTypeFilter.length > 0) {
              const profileExperienceTypes = profile.experienceTypeInterests || []
              const hasMatchingExperienceType = fanExperienceTypeFilter.some(filterType => 
                profileExperienceTypes.some((type: string) => 
                  type.toLowerCase().includes(filterType.toLowerCase())
                )
              )
              if (!hasMatchingExperienceType) return null
            }
          }

          return {
            id: user.id,
            email: user.email,
            role: user.role,
            profile,
            location,
          }
        })
      )

      return peopleWithProfiles.filter((p: any) => p !== null && p.profile !== null)
    },
    enabled: activeTab === 'people',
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

  const clearPeopleFilters = () => {
    setPeopleRoleFilter(null)
    setPeopleCityFilter('')
    setChefCuisineFilter([])
    setChefSessionLevelFilter(null)
    setChefVerifiedFilter(null)
    setFanCuisineFilter([])
    setFanDietaryFilter([])
    setFanExperienceTypeFilter([])
  }

  const hasActiveSessionFilters = timeFilter || categoryFilter || skillLevelFilter || cityFilter
  const hasActiveVenueFilters = venueTypeFilter || venueCityFilter || venueCountryFilter
  const hasActivePeopleFilters = peopleRoleFilter || peopleCityFilter || 
    chefCuisineFilter.length > 0 || chefSessionLevelFilter || chefVerifiedFilter !== null ||
    fanCuisineFilter.length > 0 || fanDietaryFilter.length > 0 || fanExperienceTypeFilter.length > 0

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
    if (!venue) return false
    // Backend already filters by status='approved', but double-check
    if (venue.status && venue.status !== 'approved') return false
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
  }) || []

  // Filter people by search
  const filteredPeople = people?.filter((person: any) => {
    if (!searchQuery) return true
    const searchLower = searchQuery.toLowerCase()
    const name = person.role === 'chef' ? person.profile?.fullName : person.profile?.displayName
    const email = person.email || ''
    return (
      name?.toLowerCase().includes(searchLower) ||
      email.toLowerCase().includes(searchLower)
    )
  }) || []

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
                {activeTab === 'people' && hasActivePeopleFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearPeopleFilters}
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
                <div className="space-y-6">
                  {/* Role Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Role
                    </label>
                    <div className="space-y-2">
                      {[
                        { value: 'chef', label: 'Chef' },
                        { value: 'fan', label: 'Fan' },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => setPeopleRoleFilter(peopleRoleFilter === option.value ? null : option.value as 'chef' | 'fan')}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                            peopleRoleFilter === option.value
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
                      value={peopleCityFilter}
                      onChange={(e) => setPeopleCityFilter(e.target.value)}
                    />
                  </div>

                  {/* Chef-specific filters */}
                  {(peopleRoleFilter === 'chef' || !peopleRoleFilter) && (
                    <>
                      {/* Chef Cuisine Focus */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Cuisine Focus
                        </label>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {[
                            'Italian', 'French', 'Japanese', 'Chinese', 'Mexican', 
                            'Thai', 'Indian', 'Mediterranean', 'American', 'Spanish',
                            'Korean', 'Vietnamese', 'Greek', 'Lebanese', 'Moroccan'
                          ].map((cuisine) => (
                            <label key={cuisine} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={chefCuisineFilter.includes(cuisine)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setChefCuisineFilter([...chefCuisineFilter, cuisine])
                                  } else {
                                    setChefCuisineFilter(chefCuisineFilter.filter(c => c !== cuisine))
                                  }
                                }}
                                className="rounded text-primary-500 focus:ring-primary-500"
                              />
                              <span className="text-sm text-gray-700">{cuisine}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Chef Session Level */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Experience Level
                        </label>
                        <div className="space-y-2">
                          {[
                            { value: '0-2', label: '0-2 years' },
                            { value: '3-5', label: '3-5 years' },
                            { value: '6-10', label: '6-10 years' },
                            { value: '10+', label: '10+ years' },
                          ].map((option) => (
                            <button
                              key={option.value}
                              onClick={() => setChefSessionLevelFilter(chefSessionLevelFilter === option.value ? null : option.value)}
                              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                                chefSessionLevelFilter === option.value
                                  ? 'bg-primary-50 text-primary-700 font-medium'
                                  : 'text-gray-700 hover:bg-gray-50'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Chef Verified */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Verification Status
                        </label>
                        <div className="space-y-2">
                          {[
                            { value: true, label: 'Verified Only' },
                            { value: false, label: 'Not Verified' },
                          ].map((option) => (
                            <button
                              key={String(option.value)}
                              onClick={() => setChefVerifiedFilter(chefVerifiedFilter === option.value ? null : option.value)}
                              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                                chefVerifiedFilter === option.value
                                  ? 'bg-primary-50 text-primary-700 font-medium'
                                  : 'text-gray-700 hover:bg-gray-50'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Fan-specific filters */}
                  {(peopleRoleFilter === 'fan' || !peopleRoleFilter) && (
                    <>
                      {/* Fan Cuisine Interests */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Cuisine Interests
                        </label>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {[
                            'Italian', 'French', 'Japanese', 'Chinese', 'Mexican', 
                            'Thai', 'Indian', 'Mediterranean', 'American', 'Spanish',
                            'Korean', 'Vietnamese', 'Greek', 'Lebanese', 'Moroccan'
                          ].map((cuisine) => (
                            <label key={cuisine} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={fanCuisineFilter.includes(cuisine)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFanCuisineFilter([...fanCuisineFilter, cuisine])
                                  } else {
                                    setFanCuisineFilter(fanCuisineFilter.filter(c => c !== cuisine))
                                  }
                                }}
                                className="rounded text-primary-500 focus:ring-primary-500"
                              />
                              <span className="text-sm text-gray-700">{cuisine}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Fan Dietary Preferences */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Dietary Preferences
                        </label>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {[
                            'Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 
                            'Halal', 'Kosher', 'Paleo', 'Keto', 'Nut-Free', 'Shellfish-Free'
                          ].map((dietary) => (
                            <label key={dietary} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={fanDietaryFilter.includes(dietary)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFanDietaryFilter([...fanDietaryFilter, dietary])
                                  } else {
                                    setFanDietaryFilter(fanDietaryFilter.filter(d => d !== dietary))
                                  }
                                }}
                                className="rounded text-primary-500 focus:ring-primary-500"
                              />
                              <span className="text-sm text-gray-700">{dietary}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Fan Experience Type Interests */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Experience Type
                        </label>
                        <div className="space-y-2">
                          {[
                            'Tasting', 'Learning', 'Social', 'Workshop', 'Dinner', 'Pop-up'
                          ].map((type) => (
                            <label key={type} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={fanExperienceTypeFilter.includes(type)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFanExperienceTypeFilter([...fanExperienceTypeFilter, type])
                                  } else {
                                    setFanExperienceTypeFilter(fanExperienceTypeFilter.filter(t => t !== type))
                                  }
                                }}
                                className="rounded text-primary-500 focus:ring-primary-500"
                              />
                              <span className="text-sm text-gray-700">{type}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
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
              <PeopleTab people={filteredPeople} isLoading={peopleLoading} />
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
function PeopleTab({ people, isLoading }: { people: any[] | undefined; isLoading: boolean }) {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading people...</p>
        </div>
      </div>
    )
  }

  if (!people || people.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No people found</p>
        <p className="text-gray-500 text-sm">
          Try adjusting your filters or check back later
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {people.map((person: any) => {
        const isChef = person.role === 'chef'
        const profile = person.profile
        const name = isChef ? profile?.fullName : profile?.displayName
        const avatar = isChef ? profile?.avatarUrl : profile?.photoURL
        const location = person.location
        const title = isChef ? profile?.chefTitle : undefined

        return (
          <motion.div
            key={person.id}
            whileHover={{ scale: 1.01 }}
            className="bg-white rounded-xl shadow-sm p-4 hover:shadow-md transition-all cursor-pointer"
            onClick={() => {
              if (isChef) {
                navigate(`/chef/${person.id}`)
              } else {
                navigate(`/fan/${person.id}`)
              }
            }}
          >
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  isChef ? (
                    <ChefHat className="h-6 w-6 text-primary-500" />
                  ) : (
                    <User className="h-6 w-6 text-primary-500" />
                  )
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-gray-900 truncate">
                    {name || person.email}
                  </h3>
                  <span className="px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full text-xs font-medium capitalize">
                    {person.role}
                  </span>
                </div>
                {title && (
                  <p className="text-sm text-gray-600 truncate mb-1">
                    {title}
                  </p>
                )}
                {location?.city && (
                  <p className="text-xs text-gray-500">
                    {location.city}{location.country ? `, ${location.country}` : ''}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

