import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { useMutation, useQuery } from '@tanstack/react-query'
import { 
  ChefHat, 
  Upload, 
  X, 
  Plus, 
  Award, 
  Sparkles,
  Save,
  Eye,
  ArrowLeft,
  Edit,
  XCircle,
  MapPin,
  CheckCircle2
} from 'lucide-react'
import { chefProfileService, storageService } from '../../services/firebase'
import { auth } from '../../config/firebase'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

// Draft schema - lenient validation for saving incomplete profiles
const draftProfileSchema = z.object({
  // Identity
  fullName: z.string().optional(),
  chefTitle: z.string().optional(),
  primaryLocation: z.object({
    city: z.string().optional(),
    country: z.string().optional(),
  }).optional().nullable(),
  
  // Expertise
  experienceLevel: z.enum(['0-2', '3-5', '6-10', '10+']).optional().nullable(),
  cuisineFocus: z.array(z.string()).default([]),
  signatureTechniques: z.array(z.string()).default([]),
  
  // Philosophy
  cookingValues: z.string().max(500, 'Must be 500 characters or less').optional(),
  ingredientPhilosophy: z.string().max(500, 'Must be 500 characters or less').optional(),
  sustainabilityStance: z.string().max(500, 'Must be 500 characters or less').optional(),
  
  // Credibility
  pastRestaurants: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  awards: z.array(z.string()).default([]),
  
  // Presence
  introStatement: z.string().max(300, 'Must be 300 characters or less').optional(),
  avatarUrl: z.string().optional().nullable(),
  coverImageUrl: z.string().optional().nullable(),
})

// Publish schema - strict validation for publishing
const publishProfileSchema = z.object({
  // Identity
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  chefTitle: z.string().min(3, 'Chef title is required (e.g., "Farm-to-Table Specialist")'),
  primaryLocation: z.object({
    city: z.string().min(1, 'City is required'),
    country: z.string().min(1, 'Country is required'),
  }).optional(),
  
  // Expertise
  experienceLevel: z.enum(['0-2', '3-5', '6-10', '10+']).optional(),
  cuisineFocus: z.array(z.string()).default([]),
  signatureTechniques: z.array(z.string()).default([]),
  
  // Philosophy
  cookingValues: z.string().max(500, 'Must be 500 characters or less').optional(),
  ingredientPhilosophy: z.string().max(500, 'Must be 500 characters or less').optional(),
  sustainabilityStance: z.string().max(500, 'Must be 500 characters or less').optional(),
  
  // Credibility
  pastRestaurants: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  awards: z.array(z.string()).default([]),
  
  // Presence
  introStatement: z.string().min(50, 'Intro statement must be at least 50 characters').max(300, 'Must be 300 characters or less'),
  avatarUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
})

type ChefProfileForm = z.infer<typeof draftProfileSchema>

const CUISINE_OPTIONS = [
  'Italian', 'French', 'Japanese', 'Chinese', 'Thai', 'Indian', 'Mexican',
  'Mediterranean', 'American', 'Spanish', 'Greek', 'Korean', 'Vietnamese',
  'Middle Eastern', 'Fusion', 'Vegetarian', 'Vegan', 'Farm-to-Table', 'Molecular'
]

const TECHNIQUE_OPTIONS = [
  'Sous Vide', 'Fermentation', 'Smoking', 'Grilling', 'Braising', 'Sautéing',
  'Pickling', 'Curing', 'Dehydration', 'Spherification', 'Gelification',
  'Emulsification', 'Molecular Gastronomy', 'Traditional', 'Modernist'
]

export default function ChefProfileCreatePage() {
  const navigate = useNavigate()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [isEditMode, setIsEditMode] = useState(false)

  // Get current user
  useEffect(() => {
    auth.onAuthStateChanged((user) => {
      setCurrentUser(user)
      if (user) {
        // Load existing profile if it exists
        profileQuery.refetch()
      }
    })
  }, [])

  // Load existing profile
  const profileQuery = useQuery({
    queryKey: ['chefProfile', currentUser?.uid],
    queryFn: async () => {
      if (!currentUser?.uid) return null
      return await chefProfileService.getProfile(currentUser.uid)
    },
    enabled: !!currentUser?.uid,
  })

  const { register, handleSubmit, formState: { errors }, control, setValue, watch } = useForm<ChefProfileForm>({
    resolver: zodResolver(draftProfileSchema),
    mode: 'onChange',
    defaultValues: {
      fullName: '',
      chefTitle: '',
      primaryLocation: null,
      experienceLevel: null,
      cuisineFocus: [],
      signatureTechniques: [],
      pastRestaurants: [],
      certifications: [],
      awards: [],
      introStatement: '',
      cookingValues: '',
      ingredientPhilosophy: '',
      sustainabilityStance: '',
      avatarUrl: null,
      coverImageUrl: null,
    },
  })

  // Note: cuisineFocus and signatureTechniques are handled via button clicks, not useFieldArray
  // Only pastRestaurants, certifications, and awards use useFieldArray

  const {
    fields: restaurantFields,
    append: appendRestaurant,
    remove: removeRestaurant,
  } = useFieldArray({
    control: control as any,
    name: 'pastRestaurants',
  })

  const {
    fields: certFields,
    append: appendCert,
    remove: removeCert,
  } = useFieldArray({
    control: control as any,
    name: 'certifications',
  })

  const {
    fields: awardFields,
    append: appendAward,
    remove: removeAward,
  } = useFieldArray({
    control: control as any,
    name: 'awards',
  })

  // Load existing profile data into form
  useEffect(() => {
    if (profileQuery.data) {
      const profile = profileQuery.data
      setValue('fullName', profile.fullName || '')
      setValue('chefTitle', profile.chefTitle || '')
      setValue('primaryLocation', profile.primaryLocation || undefined)
      setValue('experienceLevel', profile.experienceLevel || undefined)
      setValue('cuisineFocus', profile.cuisineFocus || [])
      setValue('signatureTechniques', profile.signatureTechniques || [])
      setValue('cookingValues', profile.cookingValues || '')
      setValue('ingredientPhilosophy', profile.ingredientPhilosophy || '')
      setValue('sustainabilityStance', profile.sustainabilityStance || '')
      setValue('pastRestaurants', profile.pastRestaurants || [])
      setValue('certifications', profile.certifications || [])
      setValue('awards', profile.awards || [])
      setValue('introStatement', profile.introStatement || '')
      setValue('avatarUrl', profile.avatarUrl || '')
      setValue('coverImageUrl', profile.coverImageUrl || '')
      
      if (profile.avatarUrl) setAvatarPreview(profile.avatarUrl)
      if (profile.coverImageUrl) setCoverPreview(profile.coverImageUrl)
    }
  }, [profileQuery.data, setValue])

  const updateMutation = useMutation({
    mutationFn: async (data: ChefProfileForm) => {
      // Upload images if new files selected
      let avatarUrl = data.avatarUrl
      let coverImageUrl = data.coverImageUrl

      if (avatarFile && currentUser) {
        avatarUrl = await storageService.uploadAvatar(currentUser.uid, avatarFile)
      }

      if (coverFile && currentUser) {
        coverImageUrl = await storageService.uploadCover(currentUser.uid, coverFile)
      }

      return await chefProfileService.updateProfile({
        ...data,
        avatarUrl,
        coverImageUrl,
      })
    },
    onSuccess: () => {
      toast.success('Profile saved successfully')
      profileQuery.refetch()
      setIsEditMode(false)
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save profile')
    },
  })

  const publishMutation = useMutation({
    mutationFn: async () => {
      return await chefProfileService.publishProfile()
    },
    onSuccess: () => {
      toast.success('Profile published! You can now create experiences.')
      // Refetch profile to update status
      profileQuery.refetch()
      setIsEditMode(false)
      // Don't navigate - stay on page to show public view
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to publish profile')
    },
  })

  // Save as draft (no strict validation)
  const handleSaveDraft = async () => {
    const formData = watch()
    
    setIsSaving(true)
    try {
      // Upload images if new files selected (with error handling)
      let avatarUrl = formData.avatarUrl || null
      let coverImageUrl = formData.coverImageUrl || null

      if (avatarFile && currentUser) {
        try {
          avatarUrl = await storageService.uploadAvatar(currentUser.uid, avatarFile)
          // Clear the file after successful upload
          setAvatarFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload avatar: ${error.message}`)
          // Continue saving other data even if image upload fails
        }
      }

      if (coverFile && currentUser) {
        try {
          coverImageUrl = await storageService.uploadCover(currentUser.uid, coverFile)
          // Clear the file after successful upload
          setCoverFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload cover image: ${error.message}`)
          // Continue saving other data even if image upload fails
        }
      }

      // Clean up empty strings and convert to null
      const cleanedData: any = {
        fullName: (formData.fullName as string)?.trim() || null,
        chefTitle: (formData.chefTitle as string)?.trim() || null,
        primaryLocation: (formData.primaryLocation as any)?.city && (formData.primaryLocation as any)?.country 
          ? formData.primaryLocation 
          : null,
        experienceLevel: formData.experienceLevel || null,
        cuisineFocus: (formData.cuisineFocus as string[]) || [],
        signatureTechniques: (formData.signatureTechniques as string[]) || [],
        cookingValues: (formData.cookingValues as string)?.trim() || null,
        ingredientPhilosophy: (formData.ingredientPhilosophy as string)?.trim() || null,
        sustainabilityStance: (formData.sustainabilityStance as string)?.trim() || null,
        pastRestaurants: ((formData.pastRestaurants as string[]) || []).filter((r: string) => r.trim()),
        certifications: ((formData.certifications as string[]) || []).filter((c: string) => c.trim()),
        awards: ((formData.awards as string[]) || []).filter((a: string) => a.trim()),
        introStatement: (formData.introStatement as string)?.trim() || null,
        avatarUrl,
        coverImageUrl,
        // Ensure status is set to draft when saving
        status: 'draft',
      }

      await updateMutation.mutateAsync(cleanedData)
    } catch (error: any) {
      console.error('Save draft error:', error)
      toast.error(error.message || 'Failed to save profile')
    } finally {
      setIsSaving(false)
    }
  }

  // Publish profile (with strict validation)
  const handlePublish = async () => {
    const formData = watch()
    
    // Validate with publish schema
    const publishData = publishProfileSchema.safeParse(formData)
    
    if (!publishData.success) {
      const errors = publishData.error.errors
      const errorMessages = errors.map(e => `${e.path.join('.')}: ${e.message}`)
      toast.error(`Please complete all required fields:\n${errorMessages.join('\n')}`, {
        duration: 5000,
      })
      return
    }

    setIsPublishing(true)
    try {
      // Upload images if new files selected (with error handling)
      let avatarUrl = formData.avatarUrl || null
      let coverImageUrl = formData.coverImageUrl || null

      if (avatarFile && currentUser) {
        try {
          avatarUrl = await storageService.uploadAvatar(currentUser.uid, avatarFile)
          setAvatarFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload avatar: ${error.message}`)
          throw error // Don't publish if required image upload fails
        }
      }

      if (coverFile && currentUser) {
        try {
          coverImageUrl = await storageService.uploadCover(currentUser.uid, coverFile)
          setCoverFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload cover image: ${error.message}`)
          // Cover image is optional, so continue
        }
      }

      // Save profile first with draft status
      const cleanedData: any = {
        ...publishData.data,
        avatarUrl,
        coverImageUrl,
        status: 'draft', // Ensure status is draft before publishing
      }

      await updateMutation.mutateAsync(cleanedData)
      
      // Wait a moment for Firestore to update
      await new Promise(resolve => setTimeout(resolve, 500))
      
      // Then publish
      await publishMutation.mutateAsync()
    } catch (error: any) {
      toast.error(error.message || 'Failed to publish profile')
    } finally {
      setIsPublishing(false)
    }
  }

  // Form submission handler (not used directly, but kept for form element)
  const onSubmit = async () => {
    // This is handled by button click handlers instead
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAvatarFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setCoverFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setCoverPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const profileStatus = profileQuery.data?.status || 'draft'
  const isPublished = profileStatus === 'published'
  const profileData = profileQuery.data
  const showPublicView = isPublished && profileData && !isEditMode
  
  // Separate loading states for independent button behavior
  const [isSaving, setIsSaving] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)

  // Public Profile View
  if (showPublicView) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container-custom py-8 max-w-5xl">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => navigate(-1)}
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div className="flex items-center justify-between">
              <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
              <Button
                onClick={() => setIsEditMode(true)}
                variant="secondary"
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
            </div>
          </div>

          {/* Public Profile Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-md overflow-hidden"
          >
            {/* Cover Image */}
            {profileData.coverImageUrl && (
              <div className="h-64 w-full">
                <img
                  src={profileData.coverImageUrl}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-8">
              {/* Avatar and Name */}
              <div className="flex items-start gap-6 mb-8 -mt-16">
                {profileData.avatarUrl ? (
                  <img
                    src={profileData.avatarUrl}
                    alt={profileData.fullName}
                    className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center border-4 border-white shadow-lg">
                    <ChefHat className="w-16 h-16 text-white" />
                  </div>
                )}
                <div className="flex-1 pt-20">
                  <h2 className="text-3xl font-bold text-gray-900 mb-2">
                    {profileData.fullName}
                  </h2>
                  {profileData.chefTitle && (
                    <p className="text-xl text-primary-600 font-medium mb-4">
                      {profileData.chefTitle}
                    </p>
                  )}
                  {profileData.primaryLocation && (
                    <div className="flex items-center gap-2 text-gray-600 mb-4">
                      <MapPin className="w-4 h-4" />
                      <span>{profileData.primaryLocation.city}{profileData.primaryLocation.country ? `, ${profileData.primaryLocation.country}` : ''}</span>
                    </div>
                  )}
                  {profileData.introStatement && (
                    <p className="text-gray-700 whitespace-pre-wrap break-words mb-6">
                      {profileData.introStatement}
                    </p>
                  )}
                </div>
              </div>

              {/* Cuisine Focus */}
              {profileData.cuisineFocus && profileData.cuisineFocus.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">Cuisine Focus</h3>
                  <div className="flex flex-wrap gap-2">
                    {profileData.cuisineFocus.map((cuisine: string) => (
                      <span
                        key={cuisine}
                        className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium"
                      >
                        {cuisine}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Signature Techniques */}
              {profileData.signatureTechniques && profileData.signatureTechniques.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">Signature Techniques</h3>
                  <div className="flex flex-wrap gap-2">
                    {profileData.signatureTechniques.map((technique: string) => (
                      <span
                        key={technique}
                        className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium"
                      >
                        {technique}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Philosophy */}
              {(profileData.cookingValues || profileData.ingredientPhilosophy || profileData.sustainabilityStance) && (
                <div className="mb-6 pt-6 border-t border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Philosophy</h3>
                  <div className="space-y-4">
                    {profileData.cookingValues && (
                      <div>
                        <h4 className="font-medium text-gray-900 mb-1">Cooking Values</h4>
                        <p className="text-gray-700 whitespace-pre-wrap break-words">{profileData.cookingValues}</p>
                      </div>
                    )}
                    {profileData.ingredientPhilosophy && (
                      <div>
                        <h4 className="font-medium text-gray-900 mb-1">Ingredient Philosophy</h4>
                        <p className="text-gray-700 whitespace-pre-wrap break-words">{profileData.ingredientPhilosophy}</p>
                      </div>
                    )}
                    {profileData.sustainabilityStance && (
                      <div>
                        <h4 className="font-medium text-gray-900 mb-1">Sustainability</h4>
                        <p className="text-gray-700 whitespace-pre-wrap break-words">{profileData.sustainabilityStance}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Credibility */}
              {(profileData.pastRestaurants?.length > 0 || profileData.certifications?.length > 0 || profileData.awards?.length > 0) && (
                <div className="pt-6 border-t border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Credibility</h3>
                  {profileData.pastRestaurants && profileData.pastRestaurants.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium text-gray-900 mb-2">Past Restaurants</h4>
                      <ul className="list-disc list-inside text-gray-700 space-y-1">
                        {profileData.pastRestaurants.map((restaurant: string, idx: number) => (
                          <li key={idx}>{restaurant}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profileData.certifications && profileData.certifications.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium text-gray-900 mb-2">Certifications</h4>
                      <div className="flex flex-wrap gap-2">
                        {profileData.certifications.map((cert: string, idx: number) => (
                          <span key={idx} className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                            {cert}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {profileData.awards && profileData.awards.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Awards</h4>
                      <div className="flex flex-wrap gap-2">
                        {profileData.awards.map((award: string, idx: number) => (
                          <span key={idx} className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-sm flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            {award}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    )
  }

  // Incomplete Profile - Show Complete Button
  if (profileData && !isPublished) {
    return (
      <div className="min-h-screen bg-gray-50 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="mb-8">
            <Button
              variant="ghost"
              onClick={() => navigate(-1)}
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div className="bg-white rounded-xl shadow-md p-12 text-center">
              <div className="w-20 h-20 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <ChefHat className="w-10 h-10 text-primary-600" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Complete Your Profile</h1>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                Finish setting up your professional profile to start creating sessions and connect with food lovers.
              </p>
              <Button
                onClick={() => setIsEditMode(true)}
                variant="primary"
                size="lg"
              >
                Complete Profile
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container-custom py-6">
          <div className="flex items-center gap-4 mb-4">
            {!isEditMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(-1)}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            )}
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-primary-50 rounded-full flex items-center justify-center">
                <ChefHat className="h-6 w-6 text-primary-500" />
              </div>
              <div>
                <h1 className="text-2xl font-heading font-bold text-gray-900">
                  Your Professional Profile
                </h1>
                <p className="text-sm text-gray-500">
                  {isPublished ? 'Published' : 'Draft'} • Build your culinary identity
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isPublished && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 rounded-full text-sm font-medium">
                  <Eye className="h-4 w-4" />
                  Published
                </div>
              )}
              {isEditMode && (
                <Button
                  variant="ghost"
                  onClick={() => setIsEditMode(false)}
                  className="text-gray-600"
                >
                  <XCircle className="w-4 h-4 mr-2" />
                  Close
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container-custom py-8 max-w-4xl">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Cover Image */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative"
          >
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Cover Image
            </label>
            <div className="relative h-48 bg-gray-100 rounded-xl overflow-hidden group cursor-pointer">
              {coverPreview ? (
                <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Upload className="h-12 w-12 text-gray-400" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <span className="text-white opacity-0 group-hover:opacity-100 transition-opacity text-sm font-medium">
                  Change Cover
                </span>
              </div>
            </div>
          </motion.div>

          {/* Avatar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex items-start gap-6"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Profile Photo
              </label>
              <div className="relative w-32 h-32 rounded-full overflow-hidden bg-gray-100 group cursor-pointer">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ChefHat className="h-8 w-8 text-gray-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <Upload className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            </div>
            <div className="flex-1 space-y-4">
              <Input
                label="Full Name *"
                placeholder="Marco Rossi"
                {...register('fullName')}
                error={errors.fullName?.message}
              />
              <Input
                label="Chef Title *"
                placeholder="Farm-to-Table Specialist"
                {...register('chefTitle')}
                error={errors.chefTitle?.message}
                helperText="Your professional identity (e.g., 'Sous Chef', 'Private Chef', 'Culinary Educator')"
              />
            </div>
          </motion.div>

          {/* Location */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-2 gap-4"
          >
            <Input
              label="City"
              placeholder="New York"
              {...register('primaryLocation.city' as any)}
              error={(errors.primaryLocation as any)?.city?.message}
            />
            <Input
              label="Country"
              placeholder="United States"
              {...register('primaryLocation.country' as any)}
              error={(errors.primaryLocation as any)?.country?.message}
            />
          </motion.div>

          {/* Intro Statement */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Intro Statement * <span className="text-gray-400">(50-300 characters)</span>
            </label>
            <textarea
              {...register('introStatement')}
              rows={4}
              className="input resize-none"
              placeholder="A brief, intentional statement about who you are as a chef and what makes your approach unique..."
            />
            {errors.introStatement && (
              <p className="mt-1 text-sm text-red-600">{errors.introStatement.message}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              {watch('introStatement')?.length || 0} / 300 characters
            </p>
          </motion.div>

          {/* Expertise Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="space-y-6 p-6 bg-white rounded-xl border border-gray-200"
          >
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5 text-primary-500" />
              <h2 className="text-xl font-heading font-bold text-gray-900">Expertise</h2>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Experience Level
              </label>
              <select {...register('experienceLevel')} className="input">
                <option value="">Select...</option>
                <option value="0-2">0-2 years</option>
                <option value="3-5">3-5 years</option>
                <option value="6-10">6-10 years</option>
                <option value="10+">10+ years</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Cuisine Focus
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {CUISINE_OPTIONS.map((cuisine) => {
                  const isSelected = watch('cuisineFocus')?.includes(cuisine)
                  return (
                    <button
                      key={cuisine}
                      type="button"
                      onClick={() => {
                        const current = watch('cuisineFocus') || []
                        if (isSelected) {
                          setValue('cuisineFocus', current.filter((c) => c !== cuisine))
                        } else {
                          setValue('cuisineFocus', [...current, cuisine])
                        }
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        isSelected
                          ? 'bg-primary-500 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {cuisine}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Signature Techniques
              </label>
              <div className="flex flex-wrap gap-2">
                {TECHNIQUE_OPTIONS.map((technique) => {
                  const isSelected = watch('signatureTechniques')?.includes(technique)
                  return (
                    <button
                      key={technique}
                      type="button"
                      onClick={() => {
                        const current = watch('signatureTechniques') || []
                        if (isSelected) {
                          setValue('signatureTechniques', current.filter((t) => t !== technique))
                        } else {
                          setValue('signatureTechniques', [...current, technique])
                        }
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        isSelected
                          ? 'bg-primary-500 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {technique}
                    </button>
                  )
                })}
              </div>
            </div>
          </motion.div>

          {/* Philosophy Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="space-y-4 p-6 bg-white rounded-xl border border-gray-200"
          >
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-primary-500" />
              <h2 className="text-xl font-heading font-bold text-gray-900">Philosophy</h2>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Cooking Values
              </label>
              <textarea
                {...register('cookingValues')}
                rows={3}
                className="input resize-none"
                placeholder="What values guide your cooking? (e.g., sustainability, tradition, innovation)"
              />
              {errors.cookingValues && (
                <p className="mt-1 text-sm text-red-600">{errors.cookingValues.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ingredient Philosophy
              </label>
              <textarea
                {...register('ingredientPhilosophy')}
                rows={3}
                className="input resize-none"
                placeholder="Your approach to ingredients (e.g., local sourcing, seasonal, organic)"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sustainability Stance
              </label>
              <textarea
                {...register('sustainabilityStance')}
                rows={3}
                className="input resize-none"
                placeholder="Your commitment to sustainable practices"
              />
            </div>
          </motion.div>

          {/* Credibility Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="space-y-4 p-6 bg-white rounded-xl border border-gray-200"
          >
            <h2 className="text-xl font-heading font-bold text-gray-900 mb-4">Credibility</h2>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Past Restaurants
              </label>
              {restaurantFields.map((field, index) => (
                <div key={field.id} className="flex gap-2 mb-2">
                  <Input
                    {...register(`pastRestaurants.${index}`)}
                    placeholder="Restaurant name"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => removeRestaurant(index)}
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => appendRestaurant('')}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Restaurant
              </Button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Certifications
              </label>
              {certFields.map((field, index) => (
                <div key={field.id} className="flex gap-2 mb-2">
                  <Input
                    {...register(`certifications.${index}`)}
                    placeholder="Certification name"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => removeCert(index)}
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => appendCert('')}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Certification
              </Button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Awards (Optional)
              </label>
              {awardFields.map((field, index) => (
                <div key={field.id} className="flex gap-2 mb-2">
                  <Input
                    {...register(`awards.${index}`)}
                    placeholder="Award name"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => removeAward(index)}
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => appendAward('')}
                className="mt-2"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Award
              </Button>
            </div>
          </motion.div>

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="flex items-center justify-between pt-6 border-t border-gray-200"
          >
            <div className="flex items-center gap-3">
              {!isPublished && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    try {
                      // Auto-save before leaving
                      await handleSaveDraft()
                      navigate('/feed')
                    } catch (error) {
                      // Error already handled in handleSaveDraft
                    }
                  }}
                  isLoading={isSaving}
                  disabled={isSaving || isPublishing}
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save & Close
                </Button>
              )}
              <div className="flex-1" />
              <Button
                type="button"
                onClick={async () => {
                  try {
                    await handlePublish()
                  } catch (error) {
                    // Error already handled in handlePublish
                  }
                }}
                isLoading={isPublishing}
                disabled={isSaving || isPublishing}
              >
                <Eye className="h-4 w-4 mr-2" />
                {isPublished ? 'Republish Profile' : 'Publish Profile'}
              </Button>
            </div>
          </motion.div>
        </form>
      </div>
    </div>
  )
}

