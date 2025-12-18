import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { 
  ChefHat, 
  User, 
  Plus, 
  Calendar, 
  Users, 
  Eye, 
  UsersRound, 
  CheckCircle2,
  BookmarkCheck,
  XCircle
} from 'lucide-react'
import { auth } from '../config/firebase'
import { firestoreService, sessionService, chefProfileService } from '../services/firebase'
import Button from '../components/ui/Button'
import { Link } from 'react-router-dom'

type TabType = 'upcoming' | 'saved' | 'canceled' | 'completed'

export default function ProfilePage() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabType>('upcoming')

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

  const role = (userData as any)?.role || 'fan'
  const userId = (currentUser as any)?.uid

  // Get chef profile for name and avatar
  const { data: chefProfile } = useQuery({
    queryKey: ['chefProfile', userId],
    queryFn: async () => {
      if (!userId || role !== 'chef') return null
      try {
        return await chefProfileService.getProfile(userId)
      } catch {
        return null
      }
    },
    enabled: !!userId && role === 'chef',
  })

  // Get sessions based on role
  const { data: chefSessions } = useQuery({
    queryKey: ['chefSessions', userId],
    queryFn: async () => {
      if (!userId || role !== 'chef') return []
      return await sessionService.getChefSessions(userId)
    },
    enabled: !!userId && role === 'chef',
  })

  const { data: joinedSessions } = useQuery({
    queryKey: ['joinedSessions', userId],
    queryFn: async () => {
      if (!userId) return []
      return await sessionService.getUserJoinedSessions()
    },
    enabled: !!userId,
  })

  const { data: savedSessions } = useQuery({
    queryKey: ['savedSessions', userId],
    queryFn: async () => {
      if (!userId) return []
      return await sessionService.getSavedSessions()
    },
    enabled: !!userId,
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

  // Helper function to categorize sessions
  const categorizeSessions = (sessions: any[]) => {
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

    const completed = sessions.filter((s: any) => {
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

    const canceled = sessions.filter((s: any) => s.status === "canceled")

    return { upcoming, completed, canceled }
  }

  // Get sessions for current tab
  const getTabSessions = () => {
    if (role === 'chef') {
      const sessions = chefSessions || []
      const { upcoming, completed, canceled } = categorizeSessions(sessions)
      
      switch (activeTab) {
        case 'upcoming':
          return upcoming
        case 'saved':
          return savedSessions || []
        case 'completed':
          return completed
        case 'canceled':
          return canceled
        default:
          return []
      }
    } else {
      switch (activeTab) {
        case 'upcoming':
          return categorizeSessions(joinedSessions || []).upcoming
        case 'saved':
          return savedSessions || []
        case 'completed':
          return categorizeSessions(joinedSessions || []).completed
        case 'canceled':
          return categorizeSessions(joinedSessions || []).canceled
        default:
          return []
      }
    }
  }

  const tabSessions = getTabSessions()

  const renderSessionCard = (session: any, showEdit: boolean = true) => {
    const startDate = session.startDate?.toDate 
      ? session.startDate.toDate() 
      : (session.startDate?.seconds 
        ? new Date(session.startDate.seconds * 1000) 
        : null)
    const isCompleted = session.status === "completed" || categorizeSessions([session]).completed.includes(session)
    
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
        {role === 'chef' && (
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
        )}
      </motion.div>
    )
  }

  const tabs = role === 'chef' 
    ? [
        { id: 'upcoming' as TabType, label: 'Upcoming', icon: Calendar },
        { id: 'saved' as TabType, label: 'Saved', icon: BookmarkCheck },
        { id: 'completed' as TabType, label: 'Completed', icon: CheckCircle2 },
        { id: 'canceled' as TabType, label: 'Canceled', icon: XCircle },
      ]
    : [
        { id: 'upcoming' as TabType, label: 'Upcoming', icon: Calendar },
        { id: 'saved' as TabType, label: 'Saved', icon: BookmarkCheck },
        { id: 'completed' as TabType, label: 'Completed', icon: CheckCircle2 },
        { id: 'canceled' as TabType, label: 'Canceled', icon: XCircle },
      ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-6xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-8 mb-6"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              {chefProfile?.avatarUrl ? (
                <img
                  src={chefProfile.avatarUrl}
                  alt={chefProfile.fullName || (currentUser as any)?.email}
                  className="w-20 h-20 rounded-full object-cover"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-primary-50 flex items-center justify-center">
                  {role === 'chef' ? (
                    <ChefHat className="h-10 w-10 text-primary-500" />
                  ) : (
                    <User className="h-10 w-10 text-primary-500" />
                  )}
                </div>
              )}
              <div>
                <h1 className="text-2xl font-heading font-bold text-gray-900 break-words break-all">
                  {chefProfile?.fullName || (currentUser as any)?.email}
                </h1>
                {role && (
                  <p className="text-gray-600 capitalize">{role}</p>
                )}
              </div>
            </div>
            {role === 'chef' && (
              <Button
                onClick={() => navigate('/chef/session/create')}
                variant="secondary"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Session
              </Button>
            )}
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-8"
        >
          <div className="flex items-center gap-2 mb-6 border-b border-gray-200">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors border-b-2 ${
                    isActive
                      ? 'text-primary-500 border-primary-500'
                      : 'text-gray-600 border-transparent hover:text-gray-900'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Tab Content */}
          {tabSessions && tabSessions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tabSessions.map((session: any) => renderSessionCard(session, role === 'chef'))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Eye className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">
                {activeTab === 'upcoming' && 'No upcoming sessions'}
                {activeTab === 'saved' && 'No saved sessions'}
                {activeTab === 'completed' && 'No completed sessions'}
                {activeTab === 'canceled' && 'No canceled sessions'}
              </p>
              {role === 'chef' && activeTab === 'upcoming' && (
                <Button
                  onClick={() => navigate('/chef/session/create')}
                  variant="secondary"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Session
                </Button>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
