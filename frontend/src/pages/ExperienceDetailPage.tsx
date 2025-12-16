import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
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
  Sparkles
} from 'lucide-react'
import { experienceService, chefProfileService } from '../services/firebase'
import Button from '../components/ui/Button'

export default function ExperienceDetailPage() {
  const { id } = useParams()

  const { data: experience, isLoading } = useQuery({
    queryKey: ['experience', id],
    queryFn: async () => {
      if (!id) return null
      return await experienceService.getExperience(id)
    },
    enabled: !!id,
  })

  // Get chef profile
  const { data: chefProfile } = useQuery({
    queryKey: ['chefProfile', experience?.chefId],
    queryFn: async () => {
      if (!experience?.chefId) return null
      return await chefProfileService.getProfile(experience.chefId)
    },
    enabled: !!experience?.chefId,
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading experience...</p>
        </div>
      </div>
    )
  }

  if (!experience) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Experience not found</p>
          <Button onClick={() => window.history.back()}>Go Back</Button>
        </div>
      </div>
    )
  }

  const startDate = experience.startDate?.toDate 
    ? experience.startDate.toDate() 
    : (experience.startDate?.seconds 
      ? new Date(experience.startDate.seconds * 1000) 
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
        {experience.imageUrl && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <img
              src={experience.imageUrl}
              alt={experience.title}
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
                    {categoryLabels[experience.category] || experience.category}
                  </span>
                  <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                    {skillLevelLabels[experience.skillLevel] || experience.skillLevel}
                  </span>
                </div>
                <h1 className="text-4xl font-heading font-bold text-gray-900 mb-3">
                  {experience.title}
                </h1>
                <p className="text-xl text-gray-600 mb-4">
                  {experience.purposeStatement}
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
                    {experience.duration} minutes
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary-500" />
                <div>
                  <p className="text-sm text-gray-600">Capacity</p>
                  <p className="font-medium text-gray-900">
                    {experience.maxGuests} guests
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-primary-500" />
                <div>
                  <p className="text-sm text-gray-600">Price</p>
                  <p className="font-medium text-gray-900">
                    {experience.isFree 
                      ? 'Free' 
                      : `${experience.currency || 'USD'} ${experience.price || 0}`
                    }
                  </p>
                </div>
              </div>
            </div>

            {/* Location */}
            {experience.address && (
              <div className="flex items-start gap-2 mb-6 p-4 bg-gray-50 rounded-lg">
                <MapPin className="h-5 w-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">Location</p>
                  <p className="text-gray-600">
                    {[
                      experience.address.street,
                      experience.address.city,
                      experience.address.state,
                      experience.address.country,
                      experience.address.zipCode,
                    ].filter(Boolean).join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {experience.description && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  About This Experience
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                {experience.description}
              </p>
            </div>
          )}

          {/* What Makes It Unique */}
          {experience.whatMakesItUnique && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  What Makes It Unique
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed">
                {experience.whatMakesItUnique}
              </p>
            </div>
          )}

          {/* What Guests Will Learn */}
          {experience.whatGuestsWillLearn && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">
                  What You'll Learn
                </h2>
              </div>
              <p className="text-gray-700 leading-relaxed">
                {experience.whatGuestsWillLearn}
              </p>
            </div>
          )}

          {/* CTA */}
          <div className="pt-6 border-t border-gray-200">
            <Button
              size="lg"
              className="w-full"
              disabled
            >
              Booking Coming Soon
            </Button>
            {experience.isInviteOnly && (
              <p className="text-sm text-gray-500 text-center mt-2">
                This is an invite-only experience
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
