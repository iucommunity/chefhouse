import { useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ChefHat, User, Plus, Calendar, MapPin, Users, Eye } from 'lucide-react'
import { auth } from '../config/firebase'
import { firestoreService, experienceService } from '../services/firebase'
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

  // Get chef experiences if user is a chef
  const role = (userData as any)?.role || 'fan'
  const { data: experiences } = useQuery({
    queryKey: ['chefExperiences', (currentUser as any)?.uid],
    queryFn: async () => {
      if (!(currentUser as any)?.uid || role !== 'chef') return []
      return await experienceService.getChefExperiences((currentUser as any).uid)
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
                onClick={() => navigate('/chef/experience/create')}
                variant="outline"
                className="w-full md:w-auto"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Experience
              </Button>
            </div>
          )}
        </motion.div>

        {/* Experiences List (Chef Only) */}
        {role === 'chef' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-xl shadow-sm p-8"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-heading font-bold text-gray-900">My Experiences</h2>
            </div>

            {experiences && experiences.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {experiences.map((experience: any) => {
                  const startDate = experience.startDate?.toDate 
                    ? experience.startDate.toDate() 
                    : (experience.startDate?.seconds 
                      ? new Date(experience.startDate.seconds * 1000) 
                      : null)
                  
                  return (
                    <Link
                      key={experience.id}
                      to={`/chef/experience/edit?id=${experience.id}`}
                      className="block"
                    >
                      <motion.div
                        whileHover={{ scale: 1.02 }}
                        className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
                      >
                        {experience.imageUrl && (
                          <img
                            src={experience.imageUrl}
                            alt={experience.title}
                            className="w-full h-48 object-cover rounded-lg mb-4"
                          />
                        )}
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="text-lg font-heading font-bold text-gray-900">
                            {experience.title || 'Untitled Experience'}
                          </h3>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            experience.status === 'published' 
                              ? 'bg-green-100 text-green-800'
                              : experience.status === 'draft'
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {experience.status}
                          </span>
                        </div>
                        <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                          {experience.purposeStatement || experience.description}
                        </p>
                        <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                          {startDate && (
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              {startDate.toLocaleDateString()}
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            {experience.maxGuests} guests
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-medium">
                              {experience.isFree ? 'Free' : `${experience.currency || 'USD'} ${experience.price || 0}`}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <Eye className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-4">No experiences yet</p>
                <Button
                  onClick={() => navigate('/chef/experience/create')}
                  variant="outline"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Experience
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
