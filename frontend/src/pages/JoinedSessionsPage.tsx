import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { CheckCircle2, Calendar, Clock, ArrowLeft, Star } from 'lucide-react'
import { sessionService } from '../services/firebase'
import { auth } from '../config/firebase'
import { useNavigate } from 'react-router-dom'
import SessionPreviewCard from '../components/cards/SessionPreviewCard'
import Button from '../components/ui/Button'

export default function JoinedSessionsPage() {
  const navigate = useNavigate()

  const { data: joinedSessions, isLoading } = useQuery({
    queryKey: ['joinedSessions'],
    queryFn: async () => {
      return await sessionService.getUserJoinedSessions()
    },
    enabled: !!auth.currentUser,
  })

  if (!auth.currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <CheckCircle2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">Please sign in to view your joined sessions.</p>
          <Button onClick={() => navigate('/login')}>Sign In</Button>
        </div>
      </div>
    )
  }

  // Separate upcoming, past, and completed sessions
  const now = new Date()
  
  // Helper function to check if session has ended
  const hasSessionEnded = (session: any): boolean => {
    if (!session.startDate || !session.duration) return false
    const startDate = session.startDate?.toDate 
      ? session.startDate.toDate() 
      : (session.startDate?.seconds 
        ? new Date(session.startDate.seconds * 1000) 
        : null)
    if (!startDate) return false
    
    // Calculate end time (startDate + duration in minutes)
    const endTime = new Date(startDate.getTime() + (session.duration * 60 * 1000))
    return endTime <= now
  }
  
  // First, filter completed sessions (status === "completed" OR session has ended)
  const completedSessions = (joinedSessions || []).filter((session: any) => {
    return session.status === "completed" || hasSessionEnded(session)
  })

  // Then filter upcoming and past (excluding completed)
  const upcomingSessions = (joinedSessions || []).filter((session: any) => {
    // Exclude completed, canceled, and ended sessions
    if (session.status === "completed" || session.status === "canceled" || hasSessionEnded(session)) return false
    if (!session.startDate) return false
    const startDate = session.startDate?.toDate 
      ? session.startDate.toDate() 
      : (session.startDate?.seconds 
        ? new Date(session.startDate.seconds * 1000) 
        : null)
    return startDate && startDate > now
  })

  const pastSessions = (joinedSessions || []).filter((session: any) => {
    // Exclude completed, canceled, and ended sessions
    if (session.status === "completed" || session.status === "canceled" || hasSessionEnded(session)) return false
    if (!session.startDate) return false
    const startDate = session.startDate?.toDate 
      ? session.startDate.toDate() 
      : (session.startDate?.seconds 
        ? new Date(session.startDate.seconds * 1000) 
        : null)
    return startDate && startDate <= now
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
          <div className="flex items-center gap-4 mb-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(-1)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </div>
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle2 className="h-8 w-8 text-primary-500" />
            <h1 className="text-4xl font-heading font-bold text-gray-900">
              My Sessions
            </h1>
          </div>
          <p className="text-gray-600 text-lg">
            Sessions you've committed to attend
          </p>
        </motion.div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading your sessions...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Upcoming Sessions */}
            {upcomingSessions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mb-12"
              >
                <div className="flex items-center gap-2 mb-6">
                  <Calendar className="h-5 w-5 text-primary-500" />
                  <h2 className="text-2xl font-heading font-bold text-gray-900">
                    Upcoming
                  </h2>
                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium">
                    {upcomingSessions.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {upcomingSessions.map((session: any) => (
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
                </div>
              </motion.div>
            )}

            {/* Completed Sessions */}
            {completedSessions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-12"
              >
                <div className="flex items-center gap-2 mb-6">
                  <Star className="h-5 w-5 text-primary-500" />
                  <h2 className="text-2xl font-heading font-bold text-gray-900">
                    Completed Sessions
                  </h2>
                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium">
                    {completedSessions.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {completedSessions.map((session: any) => (
                    <motion.div
                      key={session.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="relative"
                    >
                      <SessionPreviewCard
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
                      <div className="mt-4">
                        <Button
                          onClick={() => navigate(`/session/${session.id}?review=true`)}
                          className="w-full"
                          variant="primary"
                        >
                          <Star className="h-4 w-4 mr-2" />
                          Leave a Review
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Past Sessions (not yet completed) */}
            {pastSessions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <div className="flex items-center gap-2 mb-6">
                  <Clock className="h-5 w-5 text-gray-500" />
                  <h2 className="text-2xl font-heading font-bold text-gray-900">
                    Past Sessions
                  </h2>
                  <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                    {pastSessions.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {pastSessions.map((session: any) => (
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
                </div>
              </motion.div>
            )}

            {/* Empty State */}
            {upcomingSessions.length === 0 && pastSessions.length === 0 && completedSessions.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-center py-12"
              >
                <CheckCircle2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 text-lg mb-2">No joined sessions yet</p>
                <p className="text-gray-500 text-sm mb-6">
                  Start exploring and join sessions you're interested in
                </p>
                <Button onClick={() => navigate('/explore')}>
                  Explore Sessions
                </Button>
              </motion.div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

