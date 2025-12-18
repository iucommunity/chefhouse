import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users,
  Calendar,
  DollarSign,
  MessageSquare,
  Building2,
  Bell,
  Shield,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
} from 'lucide-react'
import firebaseServices from '../../services/firebase'
import Button from '../../components/ui/Button'
import toast from 'react-hot-toast'
import { Image as ImageIcon, X } from 'lucide-react'

const adminService = firebaseServices.admin
const storageService = firebaseServices.storage

type AdminTab = 'users' | 'sessions' | 'payments' | 'reviews' | 'venues' | 'notifications'

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('users')

  const tabs = [
    { id: 'users' as AdminTab, label: 'Users', icon: Users },
    { id: 'sessions' as AdminTab, label: 'Sessions', icon: Calendar },
    { id: 'payments' as AdminTab, label: 'Payments', icon: DollarSign },
    { id: 'reviews' as AdminTab, label: 'Reviews', icon: MessageSquare },
    { id: 'venues' as AdminTab, label: 'Venues', icon: Building2 },
    { id: 'notifications' as AdminTab, label: 'System Health', icon: Bell },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-7xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-6 mb-6"
        >
          <div className="flex items-center gap-3 mb-2">
            <Shield className="h-8 w-8 text-primary-500" />
            <h1 className="text-3xl font-heading font-bold text-gray-900">Admin Dashboard</h1>
          </div>
          <p className="text-gray-600">Platform control and moderation</p>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-6 mb-6"
        >
          <div className="flex items-center gap-2 border-b border-gray-200">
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
        </motion.div>

        {/* Tab Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-xl shadow-sm p-6"
        >
          {activeTab === 'users' && <UsersTab />}
          {activeTab === 'sessions' && <SessionsTab />}
          {activeTab === 'payments' && <PaymentsTab />}
          {activeTab === 'reviews' && <ReviewsTab />}
          {activeTab === 'venues' && <VenuesTab />}
          {activeTab === 'notifications' && <NotificationsTab />}
        </motion.div>
      </div>
    </div>
  )
}

// Users Tab Component
function UsersTab() {
  const [roleFilter, setRoleFilter] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')

  const { data: users, isLoading } = useQuery({
    queryKey: ['adminUsers', roleFilter, statusFilter],
    queryFn: async () => {
      return await adminService.getUsers({
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        limit: 100,
      })
    },
  })

  const updateStatusMutation = useMutation({
    mutationFn: async ({ userId, status, reason }: { userId: string; status: 'active' | 'suspended'; reason?: string }) => {
      return await adminService.updateUserStatus({ userId, status, reason })
    },
    onSuccess: () => {
      toast.success('User status updated')
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update user status')
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading users...</div>
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <div className="flex-1 flex items-center gap-2">
          <Search className="h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search users..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Roles</option>
          <option value="chef">Chef</option>
          <option value="fan">Fan</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Email</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Role</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Verified</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {users?.map((user: any) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm text-gray-900">{user.email}</td>
                <td className="px-4 py-3 text-sm text-gray-600 capitalize">{user.role}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      user.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {user.emailVerified ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-gray-400" />
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {user.status === 'active' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Suspend user ${user.email}?`)) {
                            updateStatusMutation.mutate({ userId: user.id, status: 'suspended' })
                          }
                        }}
                      >
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Activate user ${user.email}?`)) {
                            updateStatusMutation.mutate({ userId: user.id, status: 'active' })
                          }
                        }}
                      >
                        Activate
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Sessions Tab Component
function SessionsTab() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<string>('')

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['adminSessions', statusFilter],
    queryFn: async () => {
      return await adminService.getSessions({
        status: statusFilter || undefined,
        limit: 100,
      })
    },
  })

  const cancelSessionMutation = useMutation({
    mutationFn: async ({ sessionId, reason }: { sessionId: string; reason?: string }) => {
      return await adminService.cancelSession({ sessionId, reason })
    },
    onSuccess: () => {
      toast.success('Session canceled')
      queryClient.invalidateQueries({ queryKey: ['adminSessions'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to cancel session')
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading sessions...</div>
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="completed">Completed</option>
          <option value="canceled">Canceled</option>
        </select>
      </div>

      <div className="space-y-4">
        {sessions?.map((session: any) => (
          <div key={session.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-1">{session.title}</h3>
                <p className="text-sm text-gray-600 mb-2">{session.purposeStatement}</p>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>Chef ID: {session.chefId}</span>
                  <span>Status: {session.status}</span>
                  {session.venueSnapshot && <span>Venue: {session.venueSnapshot.name}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {session.status !== 'canceled' && session.status !== 'completed' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const reason = prompt('Reason for cancellation:')
                      if (reason) {
                        cancelSessionMutation.mutate({ sessionId: session.id, reason })
                      }
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Payments Tab Component
function PaymentsTab() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<string>('')

  const { data: payments, isLoading } = useQuery({
    queryKey: ['adminPayments', statusFilter],
    queryFn: async () => {
      return await adminService.getPayments({
        status: statusFilter || undefined,
        limit: 100,
      })
    },
  })

  const refundMutation = useMutation({
    mutationFn: async ({ paymentId, reason }: { paymentId: string; reason?: string }) => {
      return await adminService.refundPayment({ paymentId, reason })
    },
    onSuccess: () => {
      toast.success('Payment refunded')
      queryClient.invalidateQueries({ queryKey: ['adminPayments'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to refund payment')
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading payments...</div>
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Status</option>
          <option value="paid">Paid</option>
          <option value="refunded">Refunded</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Payment ID</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Payer</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Chef</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Amount</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {payments?.map((payment: any) => (
              <tr key={payment.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm text-gray-900 font-mono">{payment.id.substring(0, 8)}...</td>
                <td className="px-4 py-3 text-sm text-gray-600 font-mono">{payment.payerId.substring(0, 8)}...</td>
                <td className="px-4 py-3 text-sm text-gray-600 font-mono">{payment.chefId.substring(0, 8)}...</td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {payment.amount?.currency} {payment.amount?.totalAmount}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      payment.status === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : payment.status === 'refunded'
                        ? 'bg-gray-100 text-gray-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {payment.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {payment.status === 'paid' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const reason = prompt('Reason for refund:')
                        if (reason) {
                          refundMutation.mutate({ paymentId: payment.id, reason })
                        }
                      }}
                    >
                      Refund
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Reviews Tab Component
function ReviewsTab() {
  const queryClient = useQueryClient()
  const { data: reviews, isLoading } = useQuery({
    queryKey: ['adminReviews'],
    queryFn: async () => {
      return await adminService.getReviews({ limit: 100 })
    },
  })

  const removeReviewMutation = useMutation({
    mutationFn: async ({ reviewId, reason }: { reviewId: string; reason?: string }) => {
      return await adminService.removeReview({ reviewId, reason })
    },
    onSuccess: () => {
      toast.success('Review removed')
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to remove review')
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading reviews...</div>
  }

  return (
    <div className="space-y-4">
      {reviews?.map((review: any) => (
        <div key={review.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg font-semibold">Rating: {review.rating}/5</span>
                {review.status === 'removed' && (
                  <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs">Removed</span>
                )}
              </div>
              {review.whatStoodOut && (
                <p className="text-sm text-gray-700 mb-2">
                  <strong>What stood out:</strong> {review.whatStoodOut}
                </p>
              )}
              <div className="text-xs text-gray-500">
                Session: {review.sessionId} | Chef: {review.chefId} | Reviewer: {review.reviewerId}
              </div>
            </div>
            {review.status !== 'removed' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const reason = prompt('Reason for removal:')
                  if (reason) {
                    removeReviewMutation.mutate({ reviewId: review.id, reason })
                  }
                }}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// Venues Tab Component
function VenuesTab() {
  const queryClient = useQueryClient()
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingVenue, setEditingVenue] = useState<any>(null)

  const { data: venues, isLoading } = useQuery({
    queryKey: ['adminVenues'],
    queryFn: async () => {
      return await adminService.getVenues({ limit: 100 })
    },
  })

  const createVenueMutation = useMutation({
    mutationFn: async (venueData: any) => {
      return await adminService.createVenue(venueData)
    },
    onSuccess: () => {
      toast.success('Venue created successfully')
      queryClient.invalidateQueries({ queryKey: ['adminVenues'] })
      setShowCreateForm(false)
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create venue')
    },
  })

  const updateVenueMutation = useMutation({
    mutationFn: async ({ venueId, ...updateData }: any) => {
      return await adminService.updateVenue({ venueId, ...updateData })
    },
    onSuccess: () => {
      toast.success('Venue updated successfully')
      queryClient.invalidateQueries({ queryKey: ['adminVenues'] })
      setEditingVenue(null)
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update venue')
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading venues...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Venues</h2>
        <Button
          onClick={() => {
            setShowCreateForm(true)
            setEditingVenue(null)
          }}
        >
          + Create Venue
        </Button>
      </div>

      {showCreateForm && (
        <CreateVenueForm
          onCancel={() => setShowCreateForm(false)}
          onSubmit={(data) => createVenueMutation.mutate(data)}
          isLoading={createVenueMutation.isPending}
        />
      )}

      {editingVenue && (
        <EditVenueForm
          venue={editingVenue}
          onCancel={() => setEditingVenue(null)}
          onSubmit={(data) => updateVenueMutation.mutate({ venueId: editingVenue.id, ...data })}
          isLoading={updateVenueMutation.isPending}
        />
      )}

      <div className="space-y-4">
        {venues?.map((venue: any) => (
          <div key={venue.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-1">{venue.name}</h3>
                <p className="text-sm text-gray-600 mb-2">{venue.description || 'No description'}</p>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span className="capitalize">{venue.type}</span>
                  <span>{venue.address.city}, {venue.address.country}</span>
                  <span>Capacity: {venue.capacity}</span>
                  {venue.defaultVenueShare && <span>Share: {venue.defaultVenueShare}%</span>}
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      venue.status === 'approved'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {venue.status}
                  </span>
                </div>
                {venue.amenities && venue.amenities.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {venue.amenities.map((amenity: string, idx: number) => (
                      <span key={idx} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                        {amenity}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="ml-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingVenue(venue)
                    setShowCreateForm(false)
                  }}
                >
                  Edit
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Create Venue Form Component
function CreateVenueForm({ onCancel, onSubmit, isLoading }: { onCancel: () => void; onSubmit: (data: any) => void; isLoading: boolean }) {
  const [formData, setFormData] = useState({
    name: '',
    type: 'restaurant' as 'restaurant' | 'private_venue' | 'event_space' | 'cooking_studio' | 'other',
    address: {
      street: '',
      city: '',
      state: '',
      country: '',
      zipCode: '',
    },
    capacity: 20,
    amenities: [] as string[],
    description: '',
    defaultVenueShare: 15,
  })
  const [amenityInput, setAmenityInput] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [uploadingImages, setUploadingImages] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploadingImages(true)
    try {
      const uploadPromises = Array.from(files).map(async (file) => {
        // Use a temporary ID for new venues
        const tempId = `temp_${Date.now()}`
        return await storageService.uploadVenueImage(tempId, file)
      })
      const uploadedUrls = await Promise.all(uploadPromises)
      setImages([...images, ...uploadedUrls])
      toast.success('Images uploaded successfully')
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload images')
    } finally {
      setUploadingImages(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.address.city || !formData.address.country) {
      toast.error('Name, city, and country are required')
      return
    }
    // Clean up the data - remove empty strings and undefined values
    const cleanData: any = {
      name: formData.name,
      type: formData.type,
      address: {
        city: formData.address.city,
        country: formData.address.country,
      },
      capacity: formData.capacity,
      amenities: formData.amenities,
      defaultVenueShare: formData.defaultVenueShare,
    }
    // Only include optional fields if they have values
    if (formData.address.street) cleanData.address.street = formData.address.street
    if (formData.address.state) cleanData.address.state = formData.address.state
    if (formData.address.zipCode) cleanData.address.zipCode = formData.address.zipCode
    if (formData.description && formData.description.trim()) cleanData.description = formData.description.trim()
    if (images && images.length > 0) cleanData.images = images
    // Do NOT include location - it's not in the form
    onSubmit(cleanData)
  }

  const addAmenity = () => {
    if (amenityInput.trim() && !formData.amenities.includes(amenityInput.trim())) {
      setFormData({ ...formData, amenities: [...formData.amenities, amenityInput.trim()] })
      setAmenityInput('')
    }
  }

  const removeAmenity = (amenity: string) => {
    setFormData({ ...formData, amenities: formData.amenities.filter(a => a !== amenity) })
  }

  return (
    <div className="border rounded-lg p-6 bg-gray-50">
      <h3 className="text-lg font-semibold mb-4">Create New Venue</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="restaurant">Restaurant</option>
            <option value="private_venue">Private Venue</option>
            <option value="event_space">Event Space</option>
            <option value="cooking_studio">Cooking Studio</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
            <input
              type="text"
              required
              value={formData.address.city}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, city: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Country *</label>
            <input
              type="text"
              required
              value={formData.address.country}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, country: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Street</label>
          <input
            type="text"
            value={formData.address.street}
            onChange={(e) => setFormData({ ...formData, address: { ...formData.address, street: e.target.value } })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
            <input
              type="text"
              value={formData.address.state}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, state: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ZIP Code</label>
            <input
              type="text"
              value={formData.address.zipCode}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, zipCode: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
          <input
            type="number"
            min="1"
            value={formData.capacity}
            onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 20 })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Default Venue Share (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            value={formData.defaultVenueShare}
            onChange={(e) => setFormData({ ...formData, defaultVenueShare: parseFloat(e.target.value) || 15 })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
          <p className="text-xs text-gray-500 mt-1">Percentage of revenue (after platform fee) that goes to venue</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Venue Images</label>
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              disabled={uploadingImages}
              className="hidden"
              id="venue-image-upload"
            />
            <label
              htmlFor="venue-image-upload"
              className={`flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-primary-500 transition-colors ${
                uploadingImages ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <ImageIcon className="h-5 w-5 text-gray-400" />
              <span className="text-sm text-gray-600">
                {uploadingImages ? 'Uploading...' : 'Click to upload images'}
              </span>
            </label>
            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-2">
                {images.map((url, idx) => (
                  <div key={idx} className="relative group">
                    <img
                      src={url}
                      alt={`Venue ${idx + 1}`}
                      className="w-full h-32 object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Amenities</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={amenityInput}
              onChange={(e) => setAmenityInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addAmenity())}
              placeholder="Add amenity (e.g., kitchen, parking)"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
            <Button type="button" variant="secondary" onClick={addAmenity}>Add</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.amenities.map((amenity, idx) => (
              <span key={idx} className="px-2 py-1 bg-primary-100 text-primary-800 rounded text-sm flex items-center gap-1">
                {amenity}
                <button
                  type="button"
                  onClick={() => removeAmenity(amenity)}
                  className="text-primary-600 hover:text-primary-800"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create Venue'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}

// Edit Venue Form Component
function EditVenueForm({ venue, onCancel, onSubmit, isLoading }: { venue: any; onCancel: () => void; onSubmit: (data: any) => void; isLoading: boolean }) {
  const [formData, setFormData] = useState({
    name: venue.name || '',
    type: venue.type || 'restaurant',
    address: {
      street: venue.address?.street || '',
      city: venue.address?.city || '',
      state: venue.address?.state || '',
      country: venue.address?.country || '',
      zipCode: venue.address?.zipCode || '',
    },
    capacity: venue.capacity || 20,
    amenities: venue.amenities || [],
    description: venue.description || '',
    defaultVenueShare: venue.defaultVenueShare || 15,
  })
  const [amenityInput, setAmenityInput] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  const addAmenity = () => {
    if (amenityInput.trim() && !formData.amenities.includes(amenityInput.trim())) {
      setFormData({ ...formData, amenities: [...formData.amenities, amenityInput.trim()] })
      setAmenityInput('')
    }
  }

  const removeAmenity = (amenity: string) => {
    setFormData({ ...formData, amenities: formData.amenities.filter(a => a !== amenity) })
  }

  return (
    <div className="border rounded-lg p-6 bg-gray-50">
      <h3 className="text-lg font-semibold mb-4">Edit Venue: {venue.name}</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="restaurant">Restaurant</option>
            <option value="private_venue">Private Venue</option>
            <option value="event_space">Event Space</option>
            <option value="cooking_studio">Cooking Studio</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
            <input
              type="text"
              required
              value={formData.address.city}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, city: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Country *</label>
            <input
              type="text"
              required
              value={formData.address.country}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, country: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Street</label>
          <input
            type="text"
            value={formData.address.street}
            onChange={(e) => setFormData({ ...formData, address: { ...formData.address, street: e.target.value } })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
            <input
              type="text"
              value={formData.address.state}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, state: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ZIP Code</label>
            <input
              type="text"
              value={formData.address.zipCode}
              onChange={(e) => setFormData({ ...formData, address: { ...formData.address, zipCode: e.target.value } })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
          <input
            type="number"
            min="1"
            value={formData.capacity}
            onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 20 })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Default Venue Share (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            value={formData.defaultVenueShare}
            onChange={(e) => setFormData({ ...formData, defaultVenueShare: parseFloat(e.target.value) || 15 })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
          <p className="text-xs text-gray-500 mt-1">Percentage of revenue (after platform fee) that goes to venue</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Amenities</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={amenityInput}
              onChange={(e) => setAmenityInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addAmenity())}
              placeholder="Add amenity (e.g., kitchen, parking)"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
            <Button type="button" variant="secondary" onClick={addAmenity}>Add</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.amenities.map((amenity, idx) => (
              <span key={idx} className="px-2 py-1 bg-primary-100 text-primary-800 rounded text-sm flex items-center gap-1">
                {amenity}
                <button
                  type="button"
                  onClick={() => removeAmenity(amenity)}
                  className="text-primary-600 hover:text-primary-800"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Updating...' : 'Update Venue'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}

// Notifications Tab Component
function NotificationsTab() {
  const { data: notifications, isLoading } = useQuery({
    queryKey: ['adminFailedNotifications'],
    queryFn: async () => {
      return await adminService.getFailedNotifications({ limit: 100 })
    },
  })

  if (isLoading) {
    return <div className="text-center py-12">Loading failed notifications...</div>
  }

  return (
    <div>
      <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <div className="flex items-center gap-2 text-yellow-800">
          <AlertTriangle className="h-5 w-5" />
          <span className="font-medium">System Health Monitor</span>
        </div>
        <p className="text-sm text-yellow-700 mt-1">
          Failed notifications indicate system issues that need attention.
        </p>
      </div>

      <div className="space-y-4">
        {notifications?.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <p>No failed notifications. System is healthy.</p>
          </div>
        ) : (
          notifications?.map((notification: any) => (
            <div key={notification.id} className="border border-red-200 bg-red-50 rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <XCircle className="h-5 w-5 text-red-500" />
                    <span className="font-semibold text-red-900">Failed Notification</span>
                  </div>
                  <p className="text-sm text-red-800 mb-1">
                    <strong>Type:</strong> {notification.type}
                  </p>
                  <p className="text-sm text-red-800 mb-1">
                    <strong>User ID:</strong> {notification.userId}
                  </p>
                  {notification.error && (
                    <p className="text-sm text-red-700 mt-2 font-mono text-xs bg-red-100 p-2 rounded">
                      {notification.error}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

