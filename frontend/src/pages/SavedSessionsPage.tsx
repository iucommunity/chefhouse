import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { BookmarkCheck, Sparkles, ArrowLeft } from 'lucide-react'
import { sessionService } from '../services/firebase'
import { auth } from '../config/firebase'
import { useNavigate } from 'react-router-dom'
import SessionPreviewCard from '../components/cards/SessionPreviewCard'
import Button from '../components/ui/Button'

export default function SavedSessionsPage() {
  const navigate = useNavigate()

  const { data: savedSessions, isLoading } = useQuery({
    queryKey: ['savedSessions'],
    queryFn: async () => {
      return await sessionService.getSavedSessions()
    },
    enabled: !!auth.currentUser,
  })

  if (!auth.currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <BookmarkCheck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">Please sign in to view your saved sessions.</p>
          <Button onClick={() => navigate('/login')}>Sign In</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-4 mb-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(-1)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </div>
          <div className="flex items-center gap-3 mb-2">
            <BookmarkCheck className="h-8 w-8 text-primary-500" />
            <h1 className="text-4xl font-heading font-bold text-gray-900">
              Saved Sessions
            </h1>
          </div>
          <p className="text-gray-600 text-lg">
            Sessions you've bookmarked for later
          </p>
        </motion.div>

        {/* Sessions List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading saved sessions...</p>
            </div>
          </div>
        ) : savedSessions && savedSessions.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
                {savedSessions.map((session: any) => (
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
            transition={{ delay: 0.1 }}
            className="text-center py-12"
          >
            <Sparkles className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No saved sessions yet</p>
            <p className="text-gray-500 text-sm mb-6">
              Start exploring and save sessions you're interested in
            </p>
            <Button onClick={() => navigate('/explore')}>
              Explore Sessions
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  )
}

