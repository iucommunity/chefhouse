import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { 
  Filter, 
  Calendar, 
  MapPin, 
  Sparkles,
  Clock,
  Search
} from 'lucide-react'
import { sessionService } from '../services/firebase'
import SessionPreviewCard from '../components/cards/SessionPreviewCard'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

type TimeFilter = 'thisWeek' | 'thisMonth' | 'later' | null
type CategoryFilter = 'dinner' | 'workshop' | 'tasting' | 'pop-up' | 'other' | null
type SkillLevelFilter = 'beginner' | 'intermediate' | 'advanced' | 'all' | null

export default function ExplorePage() {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>(null)
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(null)
  const [skillLevelFilter, setSkillLevelFilter] = useState<SkillLevelFilter>(null)
  const [cityFilter, setCityFilter] = useState('')

  const { data: sessions, isLoading } = useQuery({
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
  })

  const clearFilters = () => {
    setTimeFilter(null)
    setCategoryFilter(null)
    setSkillLevelFilter(null)
    setCityFilter('')
  }

  const hasActiveFilters = timeFilter || categoryFilter || skillLevelFilter || cityFilter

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
            Discover Sessions
          </h1>
          <p className="text-gray-600 text-lg">
            Find upcoming culinary experiences worth your time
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

          {/* Time Filter */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="h-4 w-4 text-gray-500" />
              <label className="text-sm font-medium text-gray-700">Time</label>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['thisWeek', 'thisMonth', 'later'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setTimeFilter(timeFilter === filter ? null : filter)}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
                    timeFilter === filter
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {filter === 'thisWeek' ? 'This Week' : 
                   filter === 'thisMonth' ? 'This Month' : 
                   'Later'}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-gray-500" />
              <label className="text-sm font-medium text-gray-700">Category</label>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['dinner', 'workshop', 'tasting', 'pop-up', 'other'] as const).map((category) => (
                <button
                  key={category}
                  onClick={() => setCategoryFilter(categoryFilter === category ? null : category)}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-all capitalize ${
                    categoryFilter === category
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {category === 'pop-up' ? 'Pop-up' : category}
                </button>
              ))}
            </div>
          </div>

          {/* Skill Level Filter */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-gray-500" />
              <label className="text-sm font-medium text-gray-700">Skill Level</label>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['beginner', 'intermediate', 'advanced', 'all'] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setSkillLevelFilter(skillLevelFilter === level ? null : level)}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-all capitalize ${
                    skillLevelFilter === level
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {level === 'all' ? 'All Levels' : level}
                </button>
              ))}
            </div>
          </div>

          {/* Location Filter */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-gray-500" />
              <label className="text-sm font-medium text-gray-700">Location</label>
            </div>
            <Input
              type="text"
              placeholder="Search by city..."
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              icon={<Search className="h-4 w-4" />}
              className="max-w-md"
            />
          </div>
        </motion.div>

        {/* Results */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading sessions...</p>
            </div>
          </div>
        ) : sessions && sessions.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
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
                chef={session.chef}
                attendeeCount={session.attendeeCount}
                remainingSeats={session.remainingSeats}
                isFull={session.isFull}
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
            <Sparkles className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No sessions found</p>
            <p className="text-gray-500 text-sm">
              {hasActiveFilters 
                ? 'Try adjusting your filters to see more results.'
                : 'Check back soon for upcoming sessions.'}
            </p>
          </motion.div>
        )}
      </div>
    </div>
  )
}
