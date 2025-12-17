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
                {/* Completed Sessions */}
                {sessions.filter((s: any) => s.status === "completed").length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-primary-500" />
                      Completed Sessions
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {sessions
                        .filter((s: any) => s.status === "completed")
                        .map((session: any) => {
                          const startDate = session.startDate?.toDate 
                            ? session.startDate.toDate() 
                            : (session.startDate?.seconds 
                              ? new Date(session.startDate.seconds * 1000) 
                              : null)
                          
                          return (
                            <motion.div
                              key={session.id}
                              whileHover={{ scale: 1.02 }}
                              className="border border-primary-200 rounded-lg p-6 hover:shadow-md transition-shadow bg-primary-50/30"
                            >
                              <Link to={`/session/${session.id}`} className="block">
                                {session.imageUrl && (
                                  <img
                                    src={session.imageUrl}
                                    alt={session.title}
                                    className="w-full h-48 object-cover rounded-lg mb-4"
                                  />
                                )}
                                <h3 className="text-lg font-heading font-bold text-gray-900 mb-2 break-words">
                                  {session.title}
                                </h3>
                                <p className="text-sm text-gray-600 mb-4 line-clamp-2 break-words">
                                  {session.purposeStatement}
                                </p>
                                <div className="flex items-center gap-4 text-sm text-gray-500">
                                  {startDate && (
                                    <span className="flex items-center gap-1">
                                      <Calendar className="h-4 w-4" />
                                      {startDate.toLocaleDateString()}
                                    </span>
                                  )}
                                  <span className="flex items-center gap-1">
                                    <Users className="h-4 w-4" />
                                    {session.attendeeCount || 0} / {session.maxGuests}
                                  </span>
                                </div>
                                <div className="mt-4">
                                  <span className="px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium">
                                    Completed
                                  </span>
                                </div>
                              </Link>
                            </motion.div>
                          )
                        })}
                    </div>
                  </div>
                )}

                {/* Upcoming Sessions */}
                {(() => {
                  const now = new Date()
                  const upcoming = sessions.filter((s: any) => {
                    if (s.status === "completed" || s.status === "canceled") return false
                    if (!s.startDate) return false
                    const startDate = s.startDate?.toDate 
                      ? s.startDate.toDate() 
                      : (s.startDate?.seconds 
                        ? new Date(s.startDate.seconds * 1000) 
                        : null)
                    return startDate && startDate > now
                  })
                  return upcoming.length > 0
                })() && (
                  <div className="mb-8">
                    <h3 className="text-lg font-heading font-semibold text-gray-900 mb-4">
                      Upcoming Sessions
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {sessions
                        .filter((s: any) => {
                          if (s.status === "completed" || s.status === "canceled") return false
                          if (!s.startDate) return false
                          const now = new Date()
                          const startDate = s.startDate?.toDate 
                            ? s.startDate.toDate() 
                            : (s.startDate?.seconds 
                              ? new Date(s.startDate.seconds * 1000) 
                              : null)
                          return startDate && startDate > now
                        })
                        .map((session: any) => {
                          const startDate = session.startDate?.toDate 
                            ? session.startDate.toDate() 
                            : (session.startDate?.seconds 
                              ? new Date(session.startDate.seconds * 1000) 
                              : null)
                          
                          return (
                            <motion.div
                              key={session.id}
                              whileHover={{ scale: 1.02 }}
                              className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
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
                                  <h3 className="text-lg font-heading font-bold text-gray-900 break-words">
                                    {session.title || 'Untitled Session'}
                                  </h3>
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    session.status === 'published' 
                                      ? 'bg-green-100 text-green-800'
                                      : session.status === 'draft'
                                      ? 'bg-gray-100 text-gray-800'
                                      : 'bg-yellow-100 text-yellow-800'
                                  }`}>
                                    {session.status}
                                  </span>
                                </div>
                                <p className="text-gray-600 text-sm mb-4 line-clamp-2 break-words">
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
                                {session.status !== "completed" && (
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
                                  className={session.status === "completed" ? "w-full" : "flex-1"}
                                >
                                  <UsersRound className="h-4 w-4 mr-2" />
                                  {session.status === "completed" ? "View Details" : "Attendees"}
                                </Button>
                              </div>
                            </motion.div>
                          )
                        })}
                    </div>
                  </div>
                )}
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
