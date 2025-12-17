import { useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ChefHat, User, Plus, Calendar, Users, Eye, UsersRound, DollarSign, CheckCircle2 } from 'lucide-react'
import { auth } from '../config/firebase'
import { firestoreService, sessionService } from '../services/firebase'
import Button from '../components/ui/Button'

export default function ProfilePage() {
  const navigate = useNavigate()

  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      return new Promise((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          unsubscribe()
          resolve(user)
        })
      })
    },
  })

  const { data: userData } = useQuery({
    queryKey: ['userData', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid) return null
      return await firestoreService.getUser((currentUser as any).uid)
    },
    enabled: !!(currentUser as any)?.uid,
  })

  // Get chef sessions if user is a chef
  const role = (userData as any)?.role || 'fan'
  const { data: sessions } = useQuery({
    queryKey: ['chefSessions', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid || role !== 'chef') return []
      return await sessionService.getChefSessions((currentUser as any).uid)
    },
    enabled: !!(currentUser as any)?.uid && role === 'chef',
  })

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Please sign in to view your profile.</p>
          <Button onClick={() => navigate('/login')}>Sign In</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-8 mb-6"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 rounded-full bg-primary-50 flex items-center justify-center">
              {role === 'chef' ? (
                <ChefHat className="h-10 w-10 text-primary-500" />
              ) : (
                <User className="h-10 w-10 text-primary-500" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-heading font-bold text-gray-900">
                {(currentUser as any)?.email}
              </h1>
              <p className="text-gray-600 capitalize">{role}</p>
            </div>
          </div>

          {role === 'chef' && (
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => navigate('/chef/profile/create')}
                className="w-full md:w-auto"
              >
                Manage Chef Profile
              </Button>
              <Button
                onClick={() => navigate('/chef/session/create')}
                variant="secondary"
                className="w-full md:w-auto"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Session
              </Button>
              <Button
                onClick={() => navigate('/chef/earnings')}
                variant="secondary"
                className="w-full md:w-auto"
              >
                <DollarSign className="h-4 w-4 mr-2" />
                View Earnings
              </Button>
            </div>
          )}
          
          {role === 'fan' && (
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => navigate('/joined')}
                variant="secondary"
                className="w-full md:w-auto"
              >
                <Calendar className="h-4 w-4 mr-2" />
                My Joined Sessions
              </Button>
              <Button
                onClick={() => navigate('/saved')}
                variant="secondary"
                className="w-full md:w-auto"
              >
                <Eye className="h-4 w-4 mr-2" />
                Saved Sessions
              </Button>
            </div>
          )}
        </motion.div>

        {/* Sessions List (Chef Only) */}
        {role === 'chef' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-xl shadow-sm p-8"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-heading font-bold text-gray-900">My Sessions</h2>
            </div>

            {sessions && sessions.length > 0 ? (
              <>
                {/* Helper function to check if session has ended */}
                {(() => {
                  const now = new Date()
                  
                  // Completed Sessions (status === "completed" OR has ended by time)
                  const completedSessions = sessions.filter((s: any) => {
                    if (s.status === "completed") return true
                    if (s.status === "canceled") return false
                    if (!s.startDate || !s.duration) return false
                    const startDate = s.startDate?.toDate 
                      ? s.startDate.toDate() 
                      : (s.startDate?.seconds 
                        ? new Date(s.startDate.seconds * 1000) 
                        : null)
                    if (!startDate) return false
                    const endTime = new Date(startDate.getTime() + (s.duration * 60 * 1000))
                    return endTime <= now
                  })

                  // Upcoming Sessions (not completed/canceled, startDate > now)
                  const upcomingSessions = sessions.filter((s: any) => {
                    if (s.status === "completed" || s.status === "canceled") return false
                    if (!s.startDate) return false
                    const startDate = s.startDate?.toDate 
                      ? s.startDate.toDate() 
                      : (s.startDate?.seconds 
                        ? new Date(s.startDate.seconds * 1000) 
                        : null)
                    return startDate && startDate > now
                  })

                  // Past Sessions (not completed/canceled, has ended but status not updated)
                  const pastSessions = sessions.filter((s: any) => {
                    if (s.status === "completed" || s.status === "canceled") return false
                    if (!s.startDate || !s.duration) return false
                    const startDate = s.startDate?.toDate 
                      ? s.startDate.toDate() 
                      : (s.startDate?.seconds 
                        ? new Date(s.startDate.seconds * 1000) 
                        : null)
                    if (!startDate) return false
                    const endTime = new Date(startDate.getTime() + (s.duration * 60 * 1000))
                    return endTime <= now && startDate <= now
                  })

                  // Canceled Sessions
                  const canceledSessions = sessions.filter((s: any) => s.status === "canceled")

                  const renderSessionCard = (session: any, showEdit: boolean = true) => {
                    const startDate = session.startDate?.toDate 
                      ? session.startDate.toDate() 
                      : (session.startDate?.seconds 
                        ? new Date(session.startDate.seconds * 1000) 
                        : null)
                    const isCompleted = session.status === "completed" || completedSessions.includes(session)
                    
                    return (
                      <motion.div
                        key={session.id}
                        whileHover={{ scale: 1.02 }}
                        className={`border rounded-lg p-6 hover:shadow-md transition-shadow ${
                          isCompleted 
                            ? 'border-primary-200 bg-primary-50/30' 
                            : session.status === "canceled"
                            ? 'border-red-200 bg-red-50/30'
                            : 'border-gray-200'
                        }`}
                      >
                        <Link to={`/session/${session.id}`} className="block">
                          {session.imageUrl && (
                            <img
                              src={session.imageUrl}
                              alt={session.title}
                              className="w-full h-48 object-cover rounded-lg mb-4"
                            />
                          )}
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-heading font-bold text-gray-900 break-words break-all">
                              {session.title || 'Untitled Session'}
                            </h3>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              session.status === 'published' 
                                ? 'bg-green-100 text-green-800'
                                : session.status === 'draft'
                                ? 'bg-gray-100 text-gray-800'
                                : session.status === 'completed'
                                ? 'bg-primary-100 text-primary-800'
                                : session.status === 'canceled'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {session.status}
                            </span>
                          </div>
                          <p className="text-gray-600 text-sm mb-4 line-clamp-2 break-words break-all">
                            {session.purposeStatement || session.description}
                          </p>
                          <div className="flex flex-wrap gap-4 text-sm text-gray-500 mb-4">
                            {startDate && (
                              <div className="flex items-center gap-1">
                                <Calendar className="h-4 w-4" />
                                {startDate.toLocaleDateString()}
                              </div>
                            )}
                            <div className="flex items-center gap-1">
                              <Users className="h-4 w-4" />
                              {session.attendeeCount !== undefined 
                                ? `${session.attendeeCount} / ${session.maxGuests} guests`
                                : `${session.maxGuests} guests`}
                              {session.isFull && (
                                <span className="ml-1 text-xs text-red-600">Full</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-medium">
                                {session.isFree ? 'Free' : `${session.currency || 'USD'} ${session.price || 0}`}
                              </span>
                            </div>
                          </div>
                        </Link>
                        <div className="flex gap-2 pt-4 border-t border-gray-100">
                          {showEdit && !isCompleted && session.status !== "canceled" && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={(e) => {
                                e.preventDefault()
                                navigate(`/chef/session/edit?id=${session.id}`)
                              }}
                              className="flex-1"
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              Edit
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault()
                              navigate(`/session/${session.id}`)
                            }}
                            className={(!showEdit || isCompleted || session.status === "canceled") ? "w-full" : "flex-1"}
                          >
                            <UsersRound className="h-4 w-4 mr-2" />
                            {isCompleted ? "View Details & Reviews" : session.status === "canceled" ? "View Details" : "Attendees"}
                          </Button>
                        </div>
                      </motion.div>
                    )
                  }

                  return (
                    <>
                      {/* Completed Sessions */}
                      {completedSessions.length > 0 && (
                        <div className="mb-8">
                          <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5 text-primary-500" />
                            Completed Sessions ({completedSessions.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {completedSessions.map((session: any) => renderSessionCard(session, false))}
                          </div>
                        </div>
                      )}

                      {/* Upcoming Sessions */}
                      {upcomingSessions.length > 0 && (
                        <div className="mb-8">
                          <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4">
                            Upcoming Sessions ({upcomingSessions.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {upcomingSessions.map((session: any) => renderSessionCard(session, true))}
                          </div>
                        </div>
                      )}

                      {/* Past Sessions (ended but not marked completed) */}
                      {pastSessions.length > 0 && (
                        <div className="mb-8">
                          <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4">
                            Past Sessions ({pastSessions.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {pastSessions.map((session: any) => renderSessionCard(session, false))}
                          </div>
                        </div>
                      )}

                      {/* Canceled Sessions */}
                      {canceledSessions.length > 0 && (
                        <div className="mb-8">
                          <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4">
                            Canceled Sessions ({canceledSessions.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {canceledSessions.map((session: any) => renderSessionCard(session, false))}
                          </div>
                        </div>
                      )}
                    </>
                  )
                })()}
              </>
            ) : (
              <div className="text-center py-12">
                <Eye className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-4">No sessions yet</p>
                <Button
                  onClick={() => navigate('/chef/session/create')}
                  variant="secondary"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Session
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
