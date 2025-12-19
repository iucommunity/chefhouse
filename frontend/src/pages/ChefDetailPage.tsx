import React from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { 
  ChefHat, 
  MapPin, 
  Award, 
  Sparkles, 
  CheckCircle
} from 'lucide-react'
import { chefProfileService, firestoreService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import ConnectionButton from '../components/ConnectionButton'
import { Users } from 'lucide-react'

export default function ChefDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [currentUserId, setCurrentUserId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setCurrentUserId(user?.uid || null)
    })
    return unsubscribe
  }, [])

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['chefProfile', id],
    queryFn: async () => {
      if (!id) throw new Error('Chef ID required')
      return await chefProfileService.getProfile(id)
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
            Chef not found
          </h1>
          <p className="text-gray-600 mb-6">
            This chef profile doesn't exist or isn't published yet.
          </p>
          <Button onClick={() => window.history.back()}>
            Go Back
          </Button>
        </div>
      </div>
    )
  }

  const isOwnProfile = currentUserId === id

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Cover Image */}
      {profile.coverImageUrl && (
        <div className="h-64 bg-gray-200 relative overflow-hidden">
          <img 
            src={profile.coverImageUrl} 
            alt="Cover" 
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="container-custom py-8 max-w-4xl">
        {/* Profile Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row gap-6 mb-8"
        >
          {/* Avatar */}
          <div className="relative">
            <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-200 border-4 border-white shadow-lg">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.fullName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-primary-50">
                  <ChefHat className="h-16 w-16 text-primary-500" />
                </div>
              )}
            </div>
            {profile.verified && (
              <div className="absolute bottom-0 right-0 w-10 h-10 bg-primary-500 rounded-full flex items-center justify-center border-4 border-white">
                <CheckCircle className="h-6 w-6 text-white" />
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
                  {profile.fullName}
                </h1>
                {profile.chefTitle && (
                  <p className="text-xl text-gray-600 mb-4">{profile.chefTitle}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!isOwnProfile && id && <ConnectionButton targetUserId={id} />}
                {isOwnProfile && (
                  <Button
                    variant="secondary"
                    onClick={() => window.location.href = '/chef/profile/create'}
                  >
                    Edit Profile
                  </Button>
                )}
              </div>
            </div>

            {profile.primaryLocation && (
              <div className="flex items-center gap-2 text-gray-600 mb-4">
                <MapPin className="h-5 w-5" />
                <span>{profile.primaryLocation.city}, {profile.primaryLocation.country}</span>
              </div>
            )}

            {profile.introStatement && (
              <p className="text-gray-700 leading-relaxed mb-6 max-w-2xl">
                {profile.introStatement}
              </p>
            )}

            {/* Connection Counts */}
            {(connectionCounts.totalCount > 0 || connectionCounts.fanCount > 0 || connectionCounts.chefCount > 0) && (
              <div className="flex items-center gap-4 text-sm text-gray-600 mb-6">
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
          </div>
        </motion.div>

        {/* Expertise Section */}
        {profile.cuisineFocus && profile.cuisineFocus.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-xl shadow-sm p-6 mb-6"
          >
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5 text-primary-500" />
              <h2 className="text-xl font-heading font-bold text-gray-900">Expertise</h2>
            </div>
            
            {profile.experienceLevel && (
              <div className="mb-4">
                <span className="text-sm font-medium text-gray-500">Experience Level</span>
                <p className="text-gray-900 font-medium">{profile.experienceLevel} years</p>
              </div>
            )}

            {profile.cuisineFocus.length > 0 && (
              <div className="mb-4">
                <span className="text-sm font-medium text-gray-500 mb-2 block">Cuisine Focus</span>
                <div className="flex flex-wrap gap-2">
                  {profile.cuisineFocus.map((cuisine: string, index: number) => (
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

            {profile.signatureTechniques && profile.signatureTechniques.length > 0 && (
              <div>
                <span className="text-sm font-medium text-gray-500 mb-2 block">Signature Techniques</span>
                <div className="flex flex-wrap gap-2">
                  {profile.signatureTechniques.map((technique: string, index: number) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium"
                    >
                      {technique}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Philosophy Section */}
        {(profile.cookingValues || profile.ingredientPhilosophy || profile.sustainabilityStance) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl shadow-sm p-6 mb-6"
          >
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-primary-500" />
              <h2 className="text-xl font-heading font-bold text-gray-900">Philosophy</h2>
            </div>

            <div className="space-y-4">
              {profile.cookingValues && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Cooking Values</h3>
                  <p className="text-gray-700 leading-relaxed">{profile.cookingValues}</p>
                </div>
              )}

              {profile.ingredientPhilosophy && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Ingredient Philosophy</h3>
                  <p className="text-gray-700 leading-relaxed">{profile.ingredientPhilosophy}</p>
                </div>
              )}

              {profile.sustainabilityStance && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Sustainability</h3>
                  <p className="text-gray-700 leading-relaxed">{profile.sustainabilityStance}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Credibility Section */}
        {(profile.pastRestaurants?.length > 0 || 
          profile.certifications?.length > 0 || 
          profile.awards?.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-xl shadow-sm p-6"
          >
            <h2 className="text-xl font-heading font-bold text-gray-900 mb-4">Credibility</h2>

            <div className="space-y-4">
              {profile.pastRestaurants && profile.pastRestaurants.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Past Restaurants</h3>
                  <ul className="space-y-1">
                    {profile.pastRestaurants.map((restaurant: string, index: number) => (
                      <li key={index} className="text-gray-700">• {restaurant}</li>
                    ))}
                  </ul>
                </div>
              )}

              {profile.certifications && profile.certifications.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Certifications</h3>
                  <ul className="space-y-1">
                    {profile.certifications.map((cert: string, index: number) => (
                      <li key={index} className="text-gray-700">• {cert}</li>
                    ))}
                  </ul>
                </div>
              )}

              {profile.awards && profile.awards.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Awards</h3>
                  <ul className="space-y-1">
                    {profile.awards.map((award: string, index: number) => (
                      <li key={index} className="text-gray-700">• {award}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
