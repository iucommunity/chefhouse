import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, User, MapPin, Utensils, Heart, Sparkles, Check, Upload, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { fanProfileService, storageService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import toast from 'react-hot-toast'

// Predefined options (structured, select-based)
const CUISINE_OPTIONS = [
  'Italian', 'Japanese', 'Mexican', 'French', 'Chinese', 'Indian', 
  'Thai', 'Mediterranean', 'Korean', 'Vietnamese', 'American', 'Spanish',
  'Middle Eastern', 'Caribbean', 'African', 'Fusion'
]

const DIETARY_OPTIONS = [
  'Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-Free', 'Dairy-Free',
  'Nut-Free', 'Halal', 'Kosher', 'Keto', 'Paleo', 'No Restrictions'
]

const EXPERIENCE_TYPE_OPTIONS = [
  'Tasting', 'Learning', 'Social', 'Fine Dining', 'Casual', 'Interactive'
]

interface FanProfileData {
  displayName: string
  location: { city: string; country: string }
  cuisineInterests: string[]
  dietaryPreferences: string[]
  experienceTypeInterests: string[]
  bio: string
}

export default function FanProfileSetupPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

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

  const userId = (currentUser as any)?.uid

  // Check if profile exists
  const { data: profileCheck, isLoading: checkingProfile } = useQuery({
    queryKey: ['fanProfileCheck'],
    queryFn: async () => {
      return await fanProfileService.checkComplete()
    },
    enabled: !!userId,
  })

  // Load existing profile if it exists
  const { data: existingProfile } = useQuery({
    queryKey: ['currentUserProfile', userId],
    queryFn: async () => {
      if (!userId) return null
      return await fanProfileService.getProfile(userId)
    },
    enabled: !!userId && !!profileCheck?.exists,
  })

  const [formData, setFormData] = useState<FanProfileData>({
    displayName: '',
    location: { city: '', country: '' },
    cuisineInterests: [],
    dietaryPreferences: [],
    experienceTypeInterests: [],
    bio: '',
  })

  // Avatar upload state
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)

  // Update form when existing profile loads
  React.useEffect(() => {
    if (existingProfile) {
      setFormData({
        displayName: existingProfile.displayName || '',
        location: existingProfile.location || { city: '', country: '' },
        cuisineInterests: existingProfile.cuisineInterests || [],
        dietaryPreferences: existingProfile.dietaryPreferences || [],
        experienceTypeInterests: existingProfile.experienceTypeInterests || [],
        bio: existingProfile.bio || '',
      })
      // Set avatar preview if exists
      if (existingProfile.photoURL) {
        setAvatarPreview(existingProfile.photoURL)
      }
    }
  }, [existingProfile])

  // Handle avatar file selection
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file')
        return
      }
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB')
        return
      }
      setAvatarFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  // Remove avatar
  const handleRemoveAvatar = () => {
    setAvatarFile(null)
    setAvatarPreview(null)
  }

  // Create/Update profile mutation
  const saveProfileMutation = useMutation({
    mutationFn: async (data: FanProfileData) => {
      // Handle avatar upload/removal
      let photoURL = existingProfile?.photoURL || null
      
      if (avatarFile && userId) {
        // New file selected - upload it
        try {
          photoURL = await storageService.uploadAvatar(userId, avatarFile)
          setAvatarFile(null) // Clear file after upload
        } catch (error: any) {
          throw new Error(`Failed to upload avatar: ${error.message}`)
        }
      } else if (!avatarPreview && existingProfile?.photoURL) {
        // Avatar was removed (preview cleared but no new file)
        photoURL = null
      }
      // If avatarPreview exists but no new file, keep existing photoURL

      const profileData = {
        ...data,
        photoURL,
      }

      if (profileCheck?.exists) {
        return await fanProfileService.updateProfile(profileData)
      } else {
        return await fanProfileService.createProfile(profileData)
      }
    },
    onSuccess: async (data) => {
      toast.success(data.message || 'Profile saved successfully!')
      await queryClient.refetchQueries({ queryKey: ['fanProfileCheck'] })
      await queryClient.refetchQueries({ queryKey: ['currentUserProfile', userId] })
      await queryClient.refetchQueries({ queryKey: ['fanProfile', userId] })
      navigate('/discover')
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save profile')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.displayName.trim()) {
      toast.error('Display name is required')
      return
    }
    if (!formData.location.city.trim()) {
      toast.error('City is required')
      return
    }
    if (formData.cuisineInterests.length === 0) {
      toast.error('Please select at least one cuisine interest')
      return
    }
    if (formData.experienceTypeInterests.length === 0) {
      toast.error('Please select at least one experience type')
      return
    }

    saveProfileMutation.mutate(formData)
  }

  const toggleSelection = (field: 'cuisineInterests' | 'dietaryPreferences' | 'experienceTypeInterests', value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(item => item !== value)
        : [...prev[field], value]
    }))
  }

  if (checkingProfile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading profile...</p>
        </div>
      </div>
    )
  }

  const isEditing = profileCheck?.exists

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {isEditing ? 'Edit Your Profile' : 'Complete Your Profile'}
          </h1>
          <p className="text-gray-600">
            {isEditing 
              ? 'Update your preferences to get better session recommendations'
              : 'Tell us about yourself to personalize your ChefHouse experience'}
          </p>
        </div>

        {/* Form */}
        <motion.form
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="bg-white rounded-lg shadow-md p-6 space-y-8"
        >
          {/* Identity */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <User className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-semibold text-gray-900">Identity</h2>
            </div>
            
            <div className="space-y-4">
              {/* Avatar Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Profile Photo (optional)
                </label>
                <div className="flex items-center gap-4">
                  {/* Avatar Preview */}
                  <div className="relative">
                    {avatarPreview ? (
                      <>
                        <img
                          src={avatarPreview}
                          alt="Avatar preview"
                          className="w-20 h-20 rounded-full object-cover border-2 border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center">
                        <User className="w-8 h-8 text-gray-400" />
                      </div>
                    )}
                  </div>
                  
                  {/* Upload Button */}
                  <div>
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                      <div className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition-colors inline-flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        {avatarPreview ? 'Change Photo' : 'Upload Photo'}
                      </div>
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      JPG, PNG or GIF. Max 5MB.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  value={formData.displayName}
                  onChange={(e) => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="How should we call you?"
                  maxLength={50}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={formData.location.city}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      location: { ...prev.location, city: e.target.value }
                    }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="e.g., New York"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Country (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.location.country}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      location: { ...prev.location, country: e.target.value }
                    }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="e.g., USA"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Cuisine Interests */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Utensils className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-semibold text-gray-900">Cuisine Interests *</h2>
            </div>
            <p className="text-sm text-gray-600 mb-3">Select cuisines you're interested in exploring</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {CUISINE_OPTIONS.map(cuisine => (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => toggleSelection('cuisineInterests', cuisine)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    formData.cuisineInterests.includes(cuisine)
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {formData.cuisineInterests.includes(cuisine) && (
                    <Check className="w-3 h-3 inline mr-1" />
                  )}
                  {cuisine}
                </button>
              ))}
            </div>
          </section>

          {/* Dietary Preferences */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Heart className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-semibold text-gray-900">Dietary Preferences</h2>
            </div>
            <p className="text-sm text-gray-600 mb-3">Let chefs know about your dietary needs</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {DIETARY_OPTIONS.map(dietary => (
                <button
                  key={dietary}
                  type="button"
                  onClick={() => toggleSelection('dietaryPreferences', dietary)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    formData.dietaryPreferences.includes(dietary)
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {formData.dietaryPreferences.includes(dietary) && (
                    <Check className="w-3 h-3 inline mr-1" />
                  )}
                  {dietary}
                </button>
              ))}
            </div>
          </section>

          {/* Experience Type Interests */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-semibold text-gray-900">Experience Types *</h2>
            </div>
            <p className="text-sm text-gray-600 mb-3">What kind of culinary experiences do you enjoy?</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {EXPERIENCE_TYPE_OPTIONS.map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleSelection('experienceTypeInterests', type)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    formData.experienceTypeInterests.includes(type)
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {formData.experienceTypeInterests.includes(type) && (
                    <Check className="w-3 h-3 inline mr-1" />
                  )}
                  {type}
                </button>
              ))}
            </div>
          </section>

          {/* Bio */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-semibold text-gray-900">About You (optional)</h2>
            </div>
            <textarea
              value={formData.bio}
              onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              placeholder="Tell us a bit about your food interests... (max 200 characters)"
              rows={3}
              maxLength={200}
            />
            <p className="text-xs text-gray-500 mt-1">
              {formData.bio.length}/200 characters
            </p>
          </section>

          {/* Submit Button */}
          <div className="flex items-center justify-between pt-4 border-t">
            <p className="text-sm text-gray-600">
              * Required fields
            </p>
            <Button
              type="submit"
              disabled={saveProfileMutation.isPending}
              variant="primary"
              className="px-8"
            >
              {saveProfileMutation.isPending ? 'Saving...' : isEditing ? 'Update Profile' : 'Complete Setup'}
            </Button>
          </div>
        </motion.form>

        {/* Skip Option (only if not editing) */}
        {!isEditing && (
          <div className="text-center mt-4">
            <button
              onClick={() => navigate('/discover')}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Skip for now
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

