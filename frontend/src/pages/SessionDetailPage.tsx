import { useParams, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  DollarSign, 
  BookOpen, 
  Lightbulb,
  ChefHat,
  Sparkles,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  XCircle,
  CreditCard
} from 'lucide-react'
import { sessionService, chefProfileService, paymentService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import toast from 'react-hot-toast'

export default function SessionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: session, isLoading } = useQuery({
    queryKey: ['session', id],
    queryFn: async () => {
      if (!id) return null
      return await sessionService.getSession(id)
    },
    enabled: !!id,
  })

  // Get chef profile
  const { data: chefProfile } = useQuery({
    queryKey: ['chefProfile', session?.chefId],
    queryFn: async () => {
      if (!session?.chefId) return null
      return await chefProfileService.getProfile(session.chefId)
    },
    enabled: !!session?.chefId,
  })

  // Check if session is saved
  const { data: savedSessions } = useQuery({
    queryKey: ['savedSessions'],
    queryFn: async () => {
      return await sessionService.getSavedSessions()
    },
    enabled: !!auth.currentUser,
  })

  const isSaved = savedSessions?.some((s: any) => s.id === id) || false

  // Save/Unsave mutations
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Session ID required')
      return await sessionService.saveSession(id)
    },
    onSuccess: () => {
      toast.success('Session saved!')
      queryClient.invalidateQueries({ queryKey: ['savedSessions'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save session')
    },
  })

  const unsaveMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Session ID required')
      return await sessionService.unsaveSession(id)
    },
    onSuccess: () => {
      toast.success('Session removed from saved')
      queryClient.invalidateQueries({ queryKey: ['savedSessions'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to unsave session')
    },
  })

  // Join/Cancel mutations
  const joinMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Session ID required')
      return await sessionService.joinSession(id)
    },
    onSuccess: async (data: any) => {
      toast.success('Successfully joined session!')
      // If attendanceId is returned, update the session query cache directly
      if (data?.attendanceId) {
        queryClient.setQueryData(['session', id], (old: any) => {
          if (old) {
            return { ...old, attendanceId: data.attendanceId, userJoined: true }
          }
          return old
        })
      }
      // Invalidate and refetch to get full session data
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      queryClient.invalidateQueries({ queryKey: ['joinedSessions'] })
      // Refetch after a short delay to ensure Firestore has updated
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['session', id] })
      }, 500)
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to join session')
    },
  })

  const cancelJoinMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Session ID required')
      return await sessionService.cancelJoin(id)
    },
    onSuccess: () => {
      toast.success('Join canceled')
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      queryClient.invalidateQueries({ queryKey: ['joinedSessions'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to cancel join')
    },
  })

  // Payment checkout mutation
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!id) {
        throw new Error('Session ID is required')
      }
      // If attendanceId is not available, refetch session data first
      let currentAttendanceId = attendanceId
      if (!currentAttendanceId) {
        // Refetch session to get attendanceId
        const refreshedSession = await sessionService.getSession(id)
        currentAttendanceId = refreshedSession?.attendanceId
      }
      if (!currentAttendanceId) {
        throw new Error('Attendance ID not found. Please try refreshing the page.')
      }
      return await paymentService.createCheckoutSession(id, currentAttendanceId)
    },
    onSuccess: (data) => {
      // Redirect to Stripe checkout
      window.location.href = data.checkoutUrl
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to start checkout')
    },
  })

  const userJoined = session?.userJoined || false
  const isFull = session?.isFull || false
  const remainingSeats = session?.remainingSeats ?? 0
  const attendeeCount = session?.attendeeCount ?? 0
  const isOwner = !!session && !!auth.currentUser && auth.currentUser.uid === session.chefId
  const attendanceId = session?.attendanceId
  const paymentStatus = session?.paymentStatus
  const needsPayment = userJoined && !session?.isFree && paymentStatus !== 'paid'

  // Get attendees if user is the chef (only when session is loaded and user is owner)
  const { data: attendees, isLoading: isLoadingAttendees } = useQuery({
    queryKey: ['sessionAttendees', id],
    queryFn: async () => {
      if (!id || !isOwner) return []
      return await sessionService.getSessionAttendees(id)
    },
    enabled: !!id && !!session && isOwner,
  })

  // Refetch session if user has joined but attendanceId is missing
  useEffect(() => {
    if (userJoined && !attendanceId && !isLoading && id) {
      // Immediately refetch, then retry if needed
      queryClient.refetchQueries({ queryKey: ['session', id] })
      
      // Wait a bit for Firestore to update, then refetch again
      const timer = setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['session', id] })
      }, 1000)
      
      // If still missing after 3 seconds, try one more time
      const retryTimer = setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['session', id] })
      }, 3000)
      
      return () => {
        clearTimeout(timer)
        clearTimeout(retryTimer)
      }
    }
  }, [userJoined, attendanceId, isLoading, id, queryClient])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading session...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Session not found</p>
          <Button onClick={() => window.history.back()}>Go Back</Button>
        </div>
      </div>
    )
  }

  const startDate = session.startDate?.toDate 
    ? session.startDate.toDate() 
    : (session.startDate?.seconds 
      ? new Date(session.startDate.seconds * 1000) 
      : null)

  const categoryLabels: Record<string, string> = {
    'dinner': 'Dinner',
    'workshop': 'Workshop',
    'tasting': 'Tasting',
    'pop-up': 'Pop-up',
    'other': 'Other',
  }

  const skillLevelLabels: Record<string, string> = {
    'beginner': 'Beginner',
    'intermediate': 'Intermediate',
    'advanced': 'Advanced',
    'all': 'All Levels',
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        {/* Hero Image */}
        {session.imageUrl && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <img
              src={session.imageUrl}
              alt={session.title}
              className="w-full h-96 object-cover rounded-xl shadow-lg"
            />
          </motion.div>
        )}

        {/* Main Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-8 mb-6"
        >
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium">
                    {categoryLabels[session.category] || session.category}
                  </span>
                  <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                    {skillLevelLabels[session.skillLevel] || session.skillLevel}
                  </span>
                </div>
                <h1 className="text-4xl font-heading font-bold text-gray-900 mb-3">
                  {session.title}
                </h1>
                <p className="text-xl text-gray-600 mb-4">
                  {session.purposeStatement}
                </p>
              </div>
            </div>

            {/* Chef Info */}
            {chefProfile && (
              <div className="flex items-center gap-3 mb-6 pb-6 border-b border-gray-200">
                <div className="w-12 h-12 rounded-full bg-primary-50 flex items-center justify-center">
                  {chefProfile.avatarUrl ? (
                    <img
                      src={chefProfile.avatarUrl}
                      alt={chefProfile.fullName}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <ChefHat className="h-6 w-6 text-primary-500" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{chefProfile.fullName}</p>
                  {chefProfile.chefTitle && (
                    <p className="text-sm text-gray-600">{chefProfile.chefTitle}</p>
                  )}
                </div>
              </div>
            )}

            {/* Key Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {startDate && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary-500" />
                  <div>
                    <p className="text-sm text-gray-600">Date</p>
                    <p className="font-medium text-gray-900">
                      {startDate.toLocaleDateString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary-500" />
                <div>
                  <p className="text-sm text-gray-600">Duration</p>
                  <p className="font-medium text-gray-900">
                    {session.duration} minutes
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary-500" />
                <div>
                  <p className="text-sm text-gray-600">Capacity</p>
                  <p className="font-medium text-gray-900">
                    {session.maxGuests} guests
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-primary-500" />
                <div>
                  <p className="text-sm text-gray-600">Price</p>
                  <p className="font-medium text-gray-900">
                    {session.isFree 
                      ? 'Free' 
                      : `${session.currency || 'USD'} ${session.price || 0}`
                    }
                  </p>
                </div>
              </div>
            </div>

            {/* Location */}
            {session.address && (
              <div className="flex items-start gap-2 mb-6 p-4 bg-gray-50 rounded-lg">
                <MapPin className="h-5 w-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">Location</p>
                  <p className="text-gray-600">
                    {[
                      session.address.street,
                      session.address.city,
                      session.address.state,
                      session.address.country,
                      session.address.zipCode,
                    ].filter(Boolean).join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {session.description && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  About This Session
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                {session.description}
              </p>
            </div>
          )}

          {/* What Makes It Unique */}
          {session.whatMakesItUnique && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  What Makes It Unique
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed">
                {session.whatMakesItUnique}
              </p>
            </div>
          )}

          {/* What Guests Will Learn */}
          {session.whatGuestsWillLearn && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  What You'll Learn
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed">
                {session.whatGuestsWillLearn}
              </p>
            </div>
          )}

          {/* Attendees List (Chef View) */}
          {isOwner && (
            <div className="mb-6 pt-6 border-t border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary-500" />
                  <h2 className="text-xl font-heading font-bold text-gray-900">
                    Attendees
                  </h2>
                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium">
                    {attendeeCount}
                  </span>
                </div>
              </div>
              {isLoadingAttendees ? (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500 mx-auto"></div>
                  <p className="text-sm text-gray-500 mt-2">Loading attendees...</p>
                </div>
              ) : attendees && attendees.length > 0 ? (
                <div className="space-y-2">
                  {attendees.map((attendee: any) => (
                    <div
                      key={attendee.userId}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{attendee.name}</p>
                        <p className="text-sm text-gray-500">{attendee.email}</p>
                      </div>
                      <div className="text-xs text-gray-500">
                        {attendee.joinedAt?.seconds
                          ? new Date(attendee.joinedAt.seconds * 1000).toLocaleDateString()
                          : attendee.joinedAt
                          ? 'Recently'
                          : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">
                  No attendees yet
                </p>
              )}
            </div>
          )}

          {/* CTA */}
          <div className="pt-6 border-t border-gray-200 space-y-3">
            {auth.currentUser ? (
              <>
                {isOwner ? (
                  <div className="text-center py-4">
                    <p className="text-gray-600 mb-2">This is your session</p>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/chef/session/edit?id=${id}`)}
                    >
                      Manage Session
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-3">
                      {userJoined ? (
                        <>
                          {needsPayment ? (
                            <Button
                              size="lg"
                              className="w-full"
                              onClick={async () => {
                                // Ensure we have the latest session data with attendanceId
                                if (!attendanceId) {
                                  // Refetch session to get attendanceId
                                  const result = await queryClient.refetchQueries({ 
                                    queryKey: ['session', id],
                                    exact: true 
                                  })
                                  // Wait a moment for the query to complete
                                  await new Promise(resolve => setTimeout(resolve, 300))
                                  // Check again after refetch
                                  const updatedSession = queryClient.getQueryData(['session', id]) as any
                                  if (!updatedSession?.attendanceId) {
                                    toast.error('Unable to load attendance information. Please refresh the page.')
                                    return
                                  }
                                }
                                checkoutMutation.mutate()
                              }}
                              disabled={checkoutMutation.isPending || isLoading}
                            >
                              <CreditCard className="h-5 w-5 mr-2" />
                              {checkoutMutation.isPending 
                                ? 'Processing...' 
                                : isLoading
                                ? 'Loading...' 
                                : !attendanceId
                                ? 'Loading payment info...'
                                : 'Confirm & Pay'}
                            </Button>
                          ) : paymentStatus === 'paid' ? (
                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                              <CheckCircle2 className="h-6 w-6 text-green-600 mx-auto mb-2" />
                              <p className="text-sm font-medium text-green-900">Payment Confirmed</p>
                              <p className="text-xs text-green-700 mt-1">You're all set for this session!</p>
                            </div>
                          ) : (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                              <CheckCircle2 className="h-6 w-6 text-blue-600 mx-auto mb-2" />
                              <p className="text-sm font-medium text-blue-900">Joined</p>
                              {session?.isFree && (
                                <p className="text-xs text-blue-700 mt-1">This session is free</p>
                              )}
                            </div>
                          )}
                          <Button
                            size="lg"
                            variant="outline"
                            className="w-full"
                            onClick={() => cancelJoinMutation.mutate()}
                            disabled={cancelJoinMutation.isPending}
                          >
                            <XCircle className="h-5 w-5 mr-2" />
                            Cancel Join
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="lg"
                          className="w-full"
                          onClick={() => joinMutation.mutate()}
                          disabled={joinMutation.isPending || isFull}
                        >
                          {isFull ? (
                            <>
                              <XCircle className="h-5 w-5 mr-2" />
                              Full
                            </>
                          ) : (
                            'Join Session'
                          )}
                        </Button>
                      )}
                      <Button
                        size="lg"
                        variant="outline"
                        onClick={() => {
                          if (isSaved) {
                            unsaveMutation.mutate()
                          } else {
                            saveMutation.mutate()
                          }
                        }}
                        disabled={saveMutation.isPending || unsaveMutation.isPending}
                      >
                        {isSaved ? (
                          <>
                            <BookmarkCheck className="h-5 w-5 mr-2" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-5 w-5 mr-2" />
                            Save
                          </>
                        )}
                      </Button>
                    </div>
                    {session.isInviteOnly && (
                      <p className="text-sm text-gray-500 text-center">
                        This is an invite-only session
                      </p>
                    )}
                    {isFull && !userJoined && (
                      <p className="text-sm text-red-600 text-center">
                        This session is full. You can save it to be notified if a spot opens.
                      </p>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => navigate('/login')}
                >
                  Sign In to Join
                </Button>
                <p className="text-sm text-gray-500 text-center">
                  Sign in to join sessions and save your favorites
                </p>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

