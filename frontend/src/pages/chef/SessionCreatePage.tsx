import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { useMutation, useQuery } from '@tanstack/react-query'
import { 
  Sparkles, 
  X, 
  Save,
  Eye,
  Calendar,
  Users,
  DollarSign,
  BookOpen,
  Lightbulb,
  Image as ImageIcon,
  ArrowLeft
} from 'lucide-react'
import { sessionService, storageService } from '../../services/firebase'
import { auth } from '../../config/firebase'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

// Draft schema - lenient validation for saving incomplete sessions
const draftSessionSchema = z.object({
  title: z.string().optional(),
  purposeStatement: z.string().optional(),
  category: z.enum(['dinner', 'workshop', 'tasting', 'pop-up', 'other']).optional(),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced', 'all']).optional(),
  startDate: z.string().optional(),
  startTime: z.string().optional(),
  duration: z.number().min(15).max(1440).optional(),
  locationType: z.enum(['restaurant', 'private_venue', 'outdoor', 'chef_provided']).optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    zipCode: z.string().optional(),
  }).optional(),
  maxGuests: z.number().min(1).max(100).optional(),
  minGuests: z.number().min(0).optional(),
  isInviteOnly: z.boolean().optional(),
  price: z.number().min(0).optional(),
  currency: z.string().optional(),
  description: z.string().optional(),
  whatMakesItUnique: z.string().optional(),
  whatGuestsWillLearn: z.string().optional(),
  imageUrl: z.string().optional(),
})

// Publish schema - strict validation for publishing
const publishSessionSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  purposeStatement: z.string().min(10, 'Purpose statement must be at least 10 characters'),
  category: z.enum(['dinner', 'workshop', 'tasting', 'pop-up', 'other']),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced', 'all']),
  startDate: z.string().min(1, 'Start date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  duration: z.number().min(15, 'Duration must be at least 15 minutes').max(1440, 'Duration cannot exceed 24 hours'),
  locationType: z.enum(['restaurant', 'private_venue', 'outdoor', 'chef_provided']),
  address: z.object({
    city: z.string().min(1, 'City is required'),
    country: z.string().min(1, 'Country is required'),
    street: z.string().optional(),
    state: z.string().optional(),
    zipCode: z.string().optional(),
  }).optional(),
  maxGuests: z.number().min(1, 'Maximum guests must be at least 1').max(100, 'Maximum guests cannot exceed 100'),
  minGuests: z.number().min(0).optional(),
  isInviteOnly: z.boolean(),
  price: z.number().min(0),
  currency: z.string().min(1, 'Currency is required'),
  description: z.string().min(50, 'Description must be at least 50 characters'),
  whatMakesItUnique: z.string().min(20, 'What makes it unique must be at least 20 characters'),
  whatGuestsWillLearn: z.string().min(20, 'What guests will learn must be at least 20 characters'),
  imageUrl: z.string().optional(),
})

type DraftSessionForm = z.infer<typeof draftSessionSchema>

export default function SessionCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('id')
  const isEditMode = !!sessionId

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)

  // Get current user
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

  // Get existing session if editing
  const { data: existingSession, isLoading: isLoadingSession, refetch: refetchSession } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: async () => {
      if (!sessionId) return null
      return await sessionService.getSession(sessionId)
    },
    enabled: isEditMode && !!sessionId,
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DraftSessionForm>({
    resolver: zodResolver(draftSessionSchema),
    defaultValues: {
      category: 'dinner',
      skillLevel: 'all',
      locationType: 'chef_provided',
      duration: 120,
      maxGuests: 10,
      isInviteOnly: false,
      price: 0,
      currency: 'USD',
    },
  })

  // Load existing session data
  useEffect(() => {
    if (existingSession) {
      // Handle Firestore Timestamp - it comes as an object with seconds/nanoseconds when serialized
      let startDate: Date | null = null
      if (existingSession.startDate) {
        try {
          const dateValue = existingSession.startDate
          
          // Check for serialized Firestore Timestamp (from Cloud Functions)
          // Backend now returns { seconds, nanoseconds } format
          if (typeof dateValue === 'object' && dateValue !== null) {
            // Try different property names that Firestore uses when serializing
            let seconds: number | undefined
            let nanoseconds: number | undefined
            
            // Check for 'seconds' property (standard serialized format from backend)
            if ('seconds' in dateValue) {
              seconds = Number((dateValue as any).seconds)
              nanoseconds = (dateValue as any).nanoseconds ? Number((dateValue as any).nanoseconds) : 0
            } 
            // Check for '_seconds' property (alternative format)
            else if ('_seconds' in dateValue) {
              seconds = Number((dateValue as any)._seconds)
              nanoseconds = (dateValue as any)._nanoseconds ? Number((dateValue as any)._nanoseconds) : 0
            } 
            // Check for toDate method (client-side SDK format)
            else if ('toDate' in dateValue && typeof (dateValue as any).toDate === 'function') {
              startDate = (dateValue as any).toDate()
            }
            
            if (seconds !== undefined && !isNaN(seconds)) {
              // Convert seconds to milliseconds and add nanoseconds
              const milliseconds = seconds * 1000
              const nanoMs = nanoseconds ? nanoseconds / 1000000 : 0
              startDate = new Date(milliseconds + nanoMs)
            }
          } else if (dateValue instanceof Date) {
            startDate = dateValue
          } else if (typeof dateValue === 'string') {
            // If it's already a string (ISO format), parse it
            startDate = new Date(dateValue)
          } else if (typeof dateValue === 'number') {
            // If it's a timestamp in milliseconds
            startDate = new Date(dateValue)
          }
          
          // Validate the date
          if (startDate && (isNaN(startDate.getTime()) || !isFinite(startDate.getTime()))) {
            console.warn('Invalid date parsed:', existingSession.startDate)
            startDate = null
          }
        } catch (error) {
          console.error('Error parsing startDate:', error, existingSession.startDate)
          startDate = null
        }
      }
      
      setValue('title', existingSession.title || '')
      setValue('purposeStatement', existingSession.purposeStatement || '')
      setValue('category', existingSession.category || 'dinner')
      setValue('skillLevel', existingSession.skillLevel || 'all')
      // Always set date/time if we have a valid date
      if (startDate && !isNaN(startDate.getTime())) {
        setValue('startDate', startDate.toISOString().split('T')[0])
        setValue('startTime', startDate.toTimeString().slice(0, 5))
      } else {
        // Clear if no valid date
        setValue('startDate', '')
        setValue('startTime', '')
      }
      setValue('duration', existingSession.duration || 120)
      setValue('locationType', existingSession.locationType || 'chef_provided')
      setValue('address', existingSession.address || {})
      setValue('maxGuests', existingSession.maxGuests || 10)
      setValue('minGuests', existingSession.minGuests || undefined)
      setValue('isInviteOnly', existingSession.isInviteOnly || false)
      setValue('price', existingSession.price || 0)
      setValue('currency', existingSession.currency || 'USD')
      setValue('description', existingSession.description || '')
      setValue('whatMakesItUnique', existingSession.whatMakesItUnique || '')
      setValue('whatGuestsWillLearn', existingSession.whatGuestsWillLearn || '')
      setValue('imageUrl', existingSession.imageUrl || '')
      
      if (existingSession.imageUrl) {
        setImagePreview(existingSession.imageUrl)
      }
    }
  }, [existingSession, setValue])

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return await sessionService.createSession(data)
    },
    onSuccess: (data) => {
      toast.success('Session created! You can now publish it.')
      // Update URL to edit mode
      navigate(`/chef/session/edit?id=${data.id}`, { replace: true })
      // Refetch the session
      window.location.reload()
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create session')
    },
  })

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ sessionId, data }: { sessionId: string; data: any }) => {
      return await sessionService.updateSession(sessionId, data)
    },
    onSuccess: async () => {
      toast.success('Session saved!')
      // Refetch to get latest data including date/time
      if (sessionId && isEditMode) {
        await refetchSession()
      }
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save session')
    },
  })

  // Publish mutation
  const publishMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return await sessionService.publishSession(sessionId)
    },
    onSuccess: async () => {
      toast.success('Session published! It\'s now visible to guests.')
      // Refetch session to update status and get latest data
      if (sessionId && isEditMode) {
        await refetchSession()
        // Navigate to profile to see all sessions
        setTimeout(() => {
          navigate('/profile')
        }, 1000)
      }
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to publish session')
    },
  })

  const sessionStatus = existingSession?.status || 'draft'
  const isPublished = sessionStatus === 'published'

  // Handle image upload
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('File must be an image')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Image size must be less than 10MB')
        return
      }
      setImageFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  // Save as draft
  const handleSaveDraft = async () => {
    const formData = watch()
    
    setIsSaving(true)
    try {
      // Upload image if new file selected
      let imageUrl = formData.imageUrl || null

      if (imageFile && currentUser) {
        try {
          // Upload to sessions folder
          const path = `sessions/${(currentUser as any).uid}/${Date.now()}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
          imageUrl = await storageService.uploadFile(path, imageFile)
          setImageFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload image: ${error.message}`)
        }
      }

      // Combine date and time - only include if both are provided
      let startDate = undefined // Use undefined so it's not included if not provided
      if (formData.startDate && formData.startTime) {
        const dateTime = new Date(`${formData.startDate}T${formData.startTime}`)
        // Send as ISO string, backend will convert to Timestamp
        startDate = dateTime.toISOString()
      }
      // If editing and date/time not provided, don't include startDate in update
      // This preserves the existing date

      const cleanedData: any = {
        title: (formData.title as string)?.trim() || null,
        purposeStatement: (formData.purposeStatement as string)?.trim() || null,
        category: formData.category || 'dinner',
        skillLevel: formData.skillLevel || 'all',
        duration: formData.duration || 120,
        locationType: formData.locationType || 'chef_provided',
        address: formData.address || null,
        maxGuests: formData.maxGuests || 10,
        minGuests: formData.minGuests || 0, // Default to 0 if not provided
        isInviteOnly: formData.isInviteOnly || false,
        price: formData.price || 0,
        currency: formData.currency || 'USD',
        isFree: (formData.price || 0) === 0,
        description: (formData.description as string)?.trim() || null,
        whatMakesItUnique: (formData.whatMakesItUnique as string)?.trim() || null,
        whatGuestsWillLearn: (formData.whatGuestsWillLearn as string)?.trim() || null,
        imageUrl,
      }

      // Only include startDate if it was provided
      if (startDate !== undefined) {
        cleanedData.startDate = startDate
      }

      if (isEditMode && sessionId) {
        await updateMutation.mutateAsync({ sessionId, data: cleanedData })
      } else {
        const created = await createMutation.mutateAsync(cleanedData)
        // Update URL to edit mode after creation
        if (created?.id) {
          navigate(`/chef/session/edit?id=${created.id}`, { replace: true })
        }
      }
    } catch (error: any) {
      console.error('Save draft error:', error)
      toast.error(error.message || 'Failed to save session')
    } finally {
      setIsSaving(false)
    }
  }

  // Publish session
  const handlePublish = async () => {
    const formData = watch()
    
    // Validate with publish schema
    const publishData = publishSessionSchema.safeParse(formData)
    
    if (!publishData.success) {
      const errors = publishData.error.errors
      const errorMessages = errors.map((e: any) => `${e.path.join('.')}: ${e.message}`)
      toast.error(`Please complete all required fields:\n${errorMessages.join('\n')}`, {
        duration: 5000,
      })
      return
    }

    setIsPublishing(true)
    try {
      // Upload image if new file selected
      let imageUrl = formData.imageUrl || null

      if (imageFile && currentUser) {
        try {
          const path = `sessions/${(currentUser as any).uid}/${Date.now()}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
          imageUrl = await storageService.uploadFile(path, imageFile)
          setImageFile(null)
        } catch (error: any) {
          toast.error(`Failed to upload image: ${error.message}`)
          throw error
        }
      }

      // Combine date and time
      if (!formData.startDate || !formData.startTime) {
        throw new Error('Start date and time are required')
      }
      const dateTime = new Date(`${formData.startDate}T${formData.startTime}`)
      // Send as ISO string, backend will convert to Timestamp
      const startDate = dateTime.toISOString()

      // Save profile first with draft status
      const cleanedData: any = {
        ...publishData.data,
        startDate,
        imageUrl,
        minGuests: publishData.data.minGuests || 0, // Default to 0 if not provided
      }

      if (isEditMode && sessionId) {
        // Update first, then publish/republish
        await updateMutation.mutateAsync({ sessionId, data: cleanedData })
        // Wait a moment for Firestore to update
        await new Promise(resolve => setTimeout(resolve, 500))
        // Then publish/republish (works for both draft and published)
        await publishMutation.mutateAsync(sessionId)
      } else {
        // Create and publish
        const created = await createMutation.mutateAsync(cleanedData)
        await new Promise(resolve => setTimeout(resolve, 500))
        await publishMutation.mutateAsync(created.id)
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to publish session')
    } finally {
      setIsPublishing(false)
    }
  }

  if (isLoadingSession) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading session...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container-custom max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm"
        >
          {/* Header */}
          <div className="border-b border-gray-200 px-8 py-6">
            <div className="flex items-center gap-4 mb-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(-1)}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-heading font-bold text-gray-900">
                  {isEditMode ? 'Edit Session' : 'Create Session'}
                </h1>
                <p className="text-gray-600 mt-1">
                  {isPublished ? 'Published' : 'Draft'} • Turn your expertise into hosted moments
                </p>
              </div>
              {isPublished && (
                <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                  Published
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit(handleSaveDraft)} className="p-8 space-y-8">
            {/* Image Upload */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Session Image
              </label>
              <div className="relative">
                {imagePreview ? (
                  <div className="relative w-full h-64 rounded-lg overflow-hidden border-2 border-gray-200">
                    <img
                      src={imagePreview}
                      alt="Session preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImagePreview(null)
                        setImageFile(null)
                        setValue('imageUrl', '')
                      }}
                      className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full hover:bg-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer hover:bg-gray-50">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <ImageIcon className="h-12 w-12 text-gray-400 mb-3" />
                      <p className="mb-2 text-sm text-gray-500">
                        <span className="font-semibold">Click to upload</span> or drag and drop
                      </p>
                      <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={handleImageChange}
                    />
                  </label>
                )}
              </div>
            </motion.div>

            {/* Identity Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">Identity</h2>
              </div>

              <Input
                label="Session Title"
                placeholder="e.g., Intimate Italian Pasta Making Workshop"
                {...register('title')}
                error={errors.title?.message}
                required
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Purpose Statement <span className="text-red-500">*</span>
                </label>
                <textarea
                  {...register('purposeStatement')}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="What is the core purpose of this session?"
                />
                {errors.purposeStatement && (
                  <p className="mt-1 text-sm text-red-600">{errors.purposeStatement.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...register('category')}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="dinner">Dinner</option>
                    <option value="workshop">Workshop</option>
                    <option value="tasting">Tasting</option>
                    <option value="pop-up">Pop-up</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Skill Level
                  </label>
                  <select
                    {...register('skillLevel')}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="all">All Levels</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>
            </motion.div>

            {/* Time & Space Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">Time & Space</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  type="date"
                  label="Start Date"
                  {...register('startDate')}
                  error={errors.startDate?.message}
                  required
                />
                <Input
                  type="time"
                  label="Start Time"
                  {...register('startTime')}
                  error={errors.startTime?.message}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Duration (minutes) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    {...register('duration', { valueAsNumber: true })}
                    min={15}
                    max={1440}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {errors.duration && (
                    <p className="mt-1 text-sm text-red-600">{errors.duration.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Location Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...register('locationType')}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="restaurant">Restaurant</option>
                    <option value="private_venue">Private Venue</option>
                    <option value="outdoor">Outdoor</option>
                    <option value="chef_provided">Chef Provided</option>
                  </select>
                </div>
              </div>

              {/* Address Fields */}
              <div className="space-y-4">
                <Input
                  label="Street Address"
                  placeholder="123 Main Street"
                  {...register('address.street')}
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="City"
                    placeholder="New York"
                    {...register('address.city')}
                    error={errors.address?.city?.message}
                  />
                  <Input
                    label="State/Province"
                    placeholder="NY"
                    {...register('address.state')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Country"
                    placeholder="United States"
                    {...register('address.country')}
                    error={errors.address?.country?.message}
                  />
                  <Input
                    label="ZIP/Postal Code"
                    placeholder="10001"
                    {...register('address.zipCode')}
                  />
                </div>
              </div>
            </motion.div>

            {/* Capacity Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 mb-4">
                <Users className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">Capacity</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Maximum Guests <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    {...register('maxGuests', { valueAsNumber: true })}
                    min={1}
                    max={100}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {errors.maxGuests && (
                    <p className="mt-1 text-sm text-red-600">{errors.maxGuests.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Minimum Guests <span className="text-gray-500 text-xs">(optional, defaults to 0)</span>
                  </label>
                  <input
                    type="number"
                    {...register('minGuests', { valueAsNumber: true })}
                    min={0}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  {...register('isInviteOnly')}
                  id="isInviteOnly"
                  className="h-4 w-4 text-primary-500 focus:ring-primary-500 border-gray-300 rounded"
                />
                <label htmlFor="isInviteOnly" className="ml-2 block text-sm text-gray-700">
                  Invite-only session
                </label>
              </div>
            </motion.div>

            {/* Pricing Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 mb-4">
                <DollarSign className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">Pricing</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('price', { valueAsNumber: true })}
                    min={0}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {errors.price && (
                    <p className="mt-1 text-sm text-red-600">{errors.price.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Currency <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...register('currency')}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
                </div>
              </div>
            </motion.div>

            {/* Narrative Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="h-5 w-5 text-primary-500" />
                <h2 className="text-xl font-heading font-bold text-gray-900">Narrative</h2>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description <span className="text-red-500">*</span>
                  <span className="text-gray-500 text-xs ml-2">(Minimum 50 characters)</span>
                </label>
                <textarea
                  {...register('description')}
                  rows={5}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Describe the session in detail. What will happen? What can guests expect?"
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.description && (
                    <p className="text-sm text-red-600">{errors.description.message}</p>
                  )}
                  <p className={`text-xs ml-auto ${
                    (watch('description')?.length || 0) < 50 ? 'text-gray-500' : 'text-green-600'
                  }`}>
                    {(watch('description')?.length || 0)} / 50 characters
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Lightbulb className="h-4 w-4 inline mr-1" />
                  What Makes It Unique <span className="text-red-500">*</span>
                  <span className="text-gray-500 text-xs ml-2">(Minimum 20 characters)</span>
                </label>
                <textarea
                  {...register('whatMakesItUnique')}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="What sets this session apart from others?"
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.whatMakesItUnique && (
                    <p className="text-sm text-red-600">{errors.whatMakesItUnique.message}</p>
                  )}
                  <p className={`text-xs ml-auto ${
                    (watch('whatMakesItUnique')?.length || 0) < 20 ? 'text-gray-500' : 'text-green-600'
                  }`}>
                    {(watch('whatMakesItUnique')?.length || 0)} / 20 characters
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  What Guests Will Learn <span className="text-red-500">*</span>
                  <span className="text-gray-500 text-xs ml-2">(Minimum 20 characters)</span>
                </label>
                <textarea
                  {...register('whatGuestsWillLearn')}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="What skills, knowledge, or insights will guests gain?"
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.whatGuestsWillLearn && (
                    <p className="text-sm text-red-600">{errors.whatGuestsWillLearn.message}</p>
                  )}
                  <p className={`text-xs ml-auto ${
                    (watch('whatGuestsWillLearn')?.length || 0) < 20 ? 'text-gray-500' : 'text-green-600'
                  }`}>
                    {(watch('whatGuestsWillLearn')?.length || 0)} / 20 characters
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="flex items-center justify-between pt-6 border-t border-gray-200"
            >
              <Button
                type="button"
                variant="ghost"
                onClick={async () => {
                  try {
                    await handleSaveDraft()
                    // Navigate to profile page to see all sessions
                    navigate('/profile')
                  } catch (error) {
                    // Error already handled in handleSaveDraft
                    // Don't navigate if save failed
                  }
                }}
                isLoading={isSaving}
                disabled={isSaving || isPublishing}
              >
                <Save className="h-4 w-4 mr-2" />
                Save & Close
              </Button>
              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      await handlePublish()
                    } catch (error) {
                      // Error already handled
                    }
                  }}
                  isLoading={isPublishing}
                  disabled={isSaving || isPublishing}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  {isPublished ? 'Republish Session' : 'Publish Session'}
                </Button>
              </div>
            </motion.div>
          </form>
        </motion.div>
      </div>
    </div>
  )
}

