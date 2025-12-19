import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { User, MapPin, Calendar, Users, Star } from 'lucide-react'
import { fanProfileService, firestoreService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import ConnectionButton from '../components/ConnectionButton'

export default function FanDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [currentUserId, setCurrentUserId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setCurrentUserId(user?.uid || null)
    })
    return unsubscribe
  }, [])

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['fanProfile', id],
    queryFn: async () => {
      if (!id) throw new Error('Fan ID required')
      return await fanProfileService.getProfile(id)
    },
    enabled: !!id,
  })

  // Get user data for connection counts
  const { data: userData } = useQuery({
    queryKey: ['userData', id],
    queryFn: async () => {
      if (!id) return null
      return await firestoreService.getUser(id)
    },
    enabled: !!id,
  })

  const connectionCounts = (userData as any)?.connections || {}

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-heading font-bold text-gray-900 mb-2">
            Profile not found
          </h1>
          <p className="text-gray-600 mb-6">
            This profile doesn't exist or isn't completed yet.
          </p>
          <Button onClick={() => navigate(-1)}>
            Go Back
          </Button>
        </div>
      </div>
    )
  }

  const isOwnProfile = currentUserId === id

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
            ← Back
          </Button>
        </motion.div>

        {/* Profile Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-8 mb-6"
        >
          <div className="flex flex-col md:flex-row gap-6">
            {/* Avatar */}
            <div className="relative">
              <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-200 border-4 border-white shadow-lg">
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary-50">
                    <User className="h-16 w-16 text-primary-500" />
                  </div>
                )}
              </div>
            </div>

            {/* Info */}
            <div className="flex-1">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
                    {profile.displayName}
                  </h1>
                  {profile.location && (
                    <div className="flex items-center gap-2 text-gray-600 mb-4">
                      <MapPin className="h-5 w-5" />
                      <span>{profile.location.city}{profile.location.country ? `, ${profile.location.country}` : ''}</span>
                    </div>
                  )}
                </div>
                {!isOwnProfile && id && (
                  <ConnectionButton targetUserId={id} />
                )}
              </div>

              {/* Connection Counts */}
              {(connectionCounts.totalCount > 0 || connectionCounts.fanCount > 0 || connectionCounts.chefCount > 0) && (
                <div className="flex items-center gap-4 text-sm text-gray-600 mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    <span className="font-medium">{connectionCounts.totalCount || 0} connections</span>
                  </div>
                  {connectionCounts.chefCount > 0 && (
                    <span className="text-gray-500">{connectionCounts.chefCount} chefs</span>
                  )}
                  {connectionCounts.fanCount > 0 && (
                    <span className="text-gray-500">{connectionCounts.fanCount} fans</span>
                  )}
                </div>
              )}

              {profile.bio && (
                <p className="text-gray-700 leading-relaxed mb-6 max-w-2xl">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-6 mb-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Star className="h-5 w-5 text-primary-500" />
            <h2 className="text-xl font-heading font-bold text-gray-900">Activity</h2>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-2xl font-bold text-gray-900">{profile.sessionsAttended || 0}</p>
              <p className="text-sm text-gray-600">Sessions Attended</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{profile.upcomingSessions || 0}</p>
              <p className="text-sm text-gray-600">Upcoming</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{profile.reviewsWritten || 0}</p>
              <p className="text-sm text-gray-600">Reviews Written</p>
            </div>
          </div>
        </motion.div>

        {/* Preferences */}
        {(profile.cuisineInterests?.length > 0 || profile.dietaryPreferences?.length > 0 || profile.experienceTypeInterests?.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl shadow-sm p-6"
          >
            <h2 className="text-xl font-heading font-bold text-gray-900 mb-4">Interests</h2>
            
            {profile.cuisineInterests && profile.cuisineInterests.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Cuisine Interests</h3>
                <div className="flex flex-wrap gap-2">
                  {profile.cuisineInterests.map((cuisine: string, index: number) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-sm font-medium"
                    >
                      {cuisine}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {profile.dietaryPreferences && profile.dietaryPreferences.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Dietary Preferences</h3>
                <div className="flex flex-wrap gap-2">
                  {profile.dietaryPreferences.map((pref: string, index: number) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium"
                    >
                      {pref}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {profile.experienceTypeInterests && profile.experienceTypeInterests.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Experience Interests</h3>
                <div className="flex flex-wrap gap-2">
                  {profile.experienceTypeInterests.map((exp: string, index: number) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-secondary-50 text-secondary-700 rounded-full text-sm font-medium"
                    >
                      {exp}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}

