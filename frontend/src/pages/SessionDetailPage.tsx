import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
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
  CreditCard,
  Star,
  ArrowLeft
} from 'lucide-react'
import { sessionService, chefProfileService, paymentService, reviewService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import ConnectionButton from '../components/ConnectionButton'
import toast from 'react-hot-toast'

export default function SessionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const showReviewForm = searchParams.get('review') === 'true'
  
  // Review form state
  const [rating, setRating] = useState(0)
  const [whatStoodOut, setWhatStoodOut] = useState('')
  const [asDescribed, setAsDescribed] = useState('')
  const [wouldAttendAgain, setWouldAttendAgain] = useState('')
  const [privateFeedback, setPrivateFeedback] = useState('')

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

  // Check if session has ended (based on startDate + duration)
  const hasSessionEnded = (): boolean => {
    if (!session?.startDate || !session?.duration) return false
    const startDate = session.startDate?.toDate 
      ? session.startDate.toDate() 
      : (session.startDate?.seconds 
        ? new Date(session.startDate.seconds * 1000) 
        : null)
    if (!startDate) return false
    const endTime = new Date(startDate.getTime() + (session.duration * 60 * 1000))
    return endTime <= new Date()
  }

  const isSessionCompleted = session?.status === 'completed' || hasSessionEnded()

  // Check if user has already reviewed this session
  const { data: sessionReviews } = useQuery({
    queryKey: ['sessionReviews', id],
    queryFn: async () => {
      if (!id) return []
      return await reviewService.getSessionReviews(id)
    },
    enabled: !!id && !!auth.currentUser,
  })

  const userReview = sessionReviews?.find((review: any) => review.reviewerId === auth.currentUser?.uid)
  const hasUserReviewed = !!userReview

  // Check if user can review (session completed/ended, paid, attended, and hasn't reviewed yet)
  const canReview = isSessionCompleted && 
                    userJoined && 
                    (session?.isFree || paymentStatus === 'paid') &&
                    !hasUserReviewed

  // Review mutation
  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Session ID required')
      if (!rating || rating < 1 || rating > 5) {
        throw new Error('Please select a rating')
      }
      return await reviewService.createReview({
        sessionId: id,
        rating,
        whatStoodOut: whatStoodOut.trim() || undefined,
        asDescribed: asDescribed.trim() || undefined,
        wouldAttendAgain: wouldAttendAgain.trim() || undefined,
        privateFeedback: privateFeedback.trim() || undefined,
      })
    },
    onSuccess: () => {
      toast.success('Review submitted successfully!')
      setSearchParams({}) // Remove review param
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      queryClient.invalidateQueries({ queryKey: ['sessionReviews', id] }) // Refresh reviews to hide button
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to submit review')
    },
  })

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
        {/* Back Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </motion.div>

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
                <h1 className="text-4xl font-heading font-bold text-gray-900 mb-3 break-words break-all">
                  {session.title}
                </h1>
                <p className="text-xl text-gray-600 mb-4 break-words break-all whitespace-pre-wrap">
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
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap break-words break-all">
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
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{attendee.name}</p>
                        <p className="text-sm text-gray-500">{attendee.email}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-xs text-gray-500">
                          {attendee.joinedAt?.seconds
                            ? new Date(attendee.joinedAt.seconds * 1000).toLocaleDateString()
                            : attendee.joinedAt
                            ? 'Recently'
                            : ''}
                        </div>
                        {attendee.userId && (
                          <ConnectionButton targetUserId={attendee.userId} size="sm" />
                        )}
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
                    {!isSessionCompleted && (
                      <Button
                        variant="secondary"
                        onClick={() => navigate(`/chef/session/edit?id=${id}`)}
                      >
                        Manage Session
                      </Button>
                    )}
                    {isSessionCompleted && (
                      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                        <p className="text-sm font-medium text-primary-900">Session Completed</p>
                        <p className="text-xs text-primary-700 mt-1">This session has ended</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {isSessionCompleted ? (
                      // Session completed - show completion message
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
                        <CheckCircle2 className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm font-medium text-gray-900 mb-1">Session Completed</p>
                        <p className="text-xs text-gray-600 mb-4">This session has ended</p>
                      </div>
                    ) : (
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
                          {!isSessionCompleted && (
                            <Button
                              size="lg"
                              variant="secondary"
                              className="w-full"
                              onClick={() => cancelJoinMutation.mutate()}
                              disabled={cancelJoinMutation.isPending}
                            >
                              <XCircle className="h-5 w-5 mr-2" />
                              Cancel Join
                            </Button>
                          )}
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
                      {!isSessionCompleted && (
                        <Button
                          size="lg"
                          variant="secondary"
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
                      )}
                    </div>
                    )}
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

        {/* Review Form */}
        {showReviewForm && canReview && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl shadow-sm p-8 mb-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-heading font-bold text-gray-900 flex items-center gap-2">
                <Star className="h-6 w-6 text-primary-500" />
                Leave a Review
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearchParams({})}
              >
                Cancel
              </Button>
            </div>

            <div className="space-y-6">
              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Overall Rating <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="focus:outline-none transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-8 w-8 ${
                          star <= rating
                            ? 'fill-primary-500 text-primary-500'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                {rating > 0 && (
                  <p className="mt-2 text-sm text-gray-600">
                    {rating === 1 && 'Poor'}
                    {rating === 2 && 'Fair'}
                    {rating === 3 && 'Good'}
                    {rating === 4 && 'Very Good'}
                    {rating === 5 && 'Excellent'}
                  </p>
                )}
              </div>

              {/* What Stood Out */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  What stood out? (Optional)
                </label>
                <textarea
                  value={whatStoodOut}
                  onChange={(e) => setWhatStoodOut(e.target.value)}
                  placeholder="What made this session memorable?"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                  rows={3}
                />
              </div>

              {/* As Described */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Was it as described? (Optional)
                </label>
                <textarea
                  value={asDescribed}
                  onChange={(e) => setAsDescribed(e.target.value)}
                  placeholder="Did the session match what was advertised?"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                  rows={3}
                />
              </div>

              {/* Would Attend Again */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Would you attend again? (Optional)
                </label>
                <textarea
                  value={wouldAttendAgain}
                  onChange={(e) => setWouldAttendAgain(e.target.value)}
                  placeholder="Would you recommend this session to others?"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                  rows={3}
                />
              </div>

              {/* Private Feedback */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Private Feedback to Chef (Optional)
                </label>
                <textarea
                  value={privateFeedback}
                  onChange={(e) => setPrivateFeedback(e.target.value)}
                  placeholder="This feedback will only be visible to the chef..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                  rows={4}
                />
                <p className="mt-1 text-xs text-gray-500">
                  This message will only be seen by the chef, not published publicly.
                </p>
              </div>

              {/* Submit Button */}
              <div className="flex gap-3 pt-4">
                <Button
                  onClick={() => reviewMutation.mutate()}
                  disabled={reviewMutation.isPending || rating === 0}
                  className="flex-1"
                  size="lg"
                >
                  {reviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setSearchParams({})}
                  disabled={reviewMutation.isPending}
                  size="lg"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* User's Review (if already submitted) */}
        {hasUserReviewed && userReview && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl shadow-sm p-8 mb-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-heading font-bold text-gray-900 flex items-center gap-2">
                <Star className="h-6 w-6 text-primary-500" />
                Your Review
              </h2>
              <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-1">
                <p className="text-sm font-medium text-green-900">Submitted</p>
              </div>
            </div>

            <div className="space-y-6">
              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Overall Rating
                </label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-6 w-6 ${
                        star <= userReview.rating
                          ? 'fill-primary-500 text-primary-500'
                          : 'text-gray-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* What Stood Out */}
              {userReview.whatStoodOut && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    What stood out?
                  </label>
                  <p className="text-gray-700 bg-gray-50 rounded-lg p-4 break-words break-all whitespace-pre-wrap">
                    {userReview.whatStoodOut}
                  </p>
                </div>
              )}

              {/* As Described */}
              {userReview.asDescribed && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Was it as described?
                  </label>
                  <p className="text-gray-700 bg-gray-50 rounded-lg p-4 break-words break-all whitespace-pre-wrap">
                    {userReview.asDescribed}
                  </p>
                </div>
              )}

              {/* Would Attend Again */}
              {userReview.wouldAttendAgain && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Would you attend again?
                  </label>
                  <p className="text-gray-700 bg-gray-50 rounded-lg p-4 break-words break-all whitespace-pre-wrap">
                    {userReview.wouldAttendAgain}
                  </p>
                </div>
              )}

              {/* Review Date */}
              {userReview.createdAt && (
                <div className="pt-4 border-t border-gray-200">
                  <p className="text-xs text-gray-500">
                    Reviewed on {userReview.createdAt?.seconds 
                      ? new Date(userReview.createdAt.seconds * 1000).toLocaleDateString()
                      : 'Recently'}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Reviews Section (for chefs viewing their completed sessions) */}
        {isOwner && isSessionCompleted && sessionReviews && sessionReviews.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-xl shadow-sm p-8 mb-6"
          >
            <h2 className="text-2xl font-heading font-bold text-gray-900 mb-6 flex items-center gap-2">
              <Star className="h-6 w-6 text-primary-500" />
              Reviews ({sessionReviews.length})
            </h2>
            <div className="space-y-6">
              {sessionReviews.map((review: any) => (
                <div key={review.id} className="border border-gray-200 rounded-lg p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-5 w-5 ${
                              star <= review.rating
                                ? 'fill-primary-500 text-primary-500'
                                : 'text-gray-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {review.createdAt && (
                      <p className="text-xs text-gray-500">
                        {review.createdAt?.seconds
                          ? new Date(review.createdAt.seconds * 1000).toLocaleDateString()
                          : 'Recently'}
                      </p>
                    )}
                  </div>
                  {review.whatStoodOut && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-700 mb-1">What stood out?</p>
                      <p className="text-gray-600 break-words break-all whitespace-pre-wrap">{review.whatStoodOut}</p>
                    </div>
                  )}
                  {review.asDescribed && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-700 mb-1">Was it as described?</p>
                      <p className="text-gray-600 break-words break-all whitespace-pre-wrap">{review.asDescribed}</p>
                    </div>
                  )}
                  {review.wouldAttendAgain && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Would you attend again?</p>
                      <p className="text-gray-600 break-words break-all whitespace-pre-wrap">{review.wouldAttendAgain}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Review Prompt (if session completed but review form not shown and not reviewed) */}
        {!showReviewForm && canReview && !hasUserReviewed && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-primary-50 border border-primary-200 rounded-xl p-6 mb-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-heading font-semibold text-gray-900 mb-1">
                  Share Your Experience
                </h3>
                <p className="text-sm text-gray-600">
                  Help others by leaving a review of this completed session.
                </p>
              </div>
              <Button
                onClick={() => setSearchParams({ review: 'true' })}
                variant="primary"
              >
                <Star className="h-4 w-4 mr-2" />
                Leave a Review
              </Button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

