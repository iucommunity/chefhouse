import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  User, 
  Settings, 
  Calendar, 
  DollarSign, 
  ChefHat, 
  LogOut,
  ChevronDown,
  X,
  Shield
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { auth } from '../../config/firebase'
import { firestoreService, chefProfileService, fanProfileService } from '../../services/firebase'
import { signOut } from 'firebase/auth'

interface ProfileDropdownProps {
  onClose?: () => void
}

export default function ProfileDropdown({ onClose }: ProfileDropdownProps) {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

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

  const role = (userData as any)?.role
  const userId = (currentUser as any)?.uid
  const isChef = role === 'chef'
  const isFan = role === 'fan'
  const isAdmin = role === 'admin'

  // Get chef profile for name and avatar if chef
  const { data: chefProfile } = useQuery({
    queryKey: ['chefProfile', userId],
    queryFn: async () => {
      if (!userId || !isChef) return null
      try {
        return await chefProfileService.getProfile(userId)
      } catch {
        return null
      }
    },
    enabled: !!userId && !!userData && isChef,
  })

  // Get fan profile for name and avatar if fan (skip for admin and chef)
  const { data: fanProfile } = useQuery({
    queryKey: ['fanProfile', userId],
    queryFn: async () => {
      if (!userId || !isFan) return null
      try {
        // Backend will use auth.uid if fanId matches current user
        return await fanProfileService.getProfile(userId)
      } catch (error) {
        // Profile might not exist yet, that's okay
        console.log('Fan profile not found, user can create one later')
        return null
      }
    },
    enabled: !!userId && !!userData && isFan,
  })

  // Get user name and avatar based on role
  const userName = 
    chefProfile?.fullName || 
    fanProfile?.displayName || 
    (currentUser as any)?.displayName || 
    (currentUser as any)?.email?.split('@')[0] || 
    'User'
  const userEmail = (currentUser as any)?.email || ''
  const userAvatar = 
    chefProfile?.avatarUrl || 
    fanProfile?.photoURL || 
    (currentUser as any)?.photoURL || 
    null
  const displayName = 
    chefProfile?.fullName || 
    fanProfile?.displayName || 
    userEmail

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        onClose?.()
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen, onClose])

  const handleLogout = async () => {
    try {
      await signOut(auth)
      navigate('/login')
      setIsOpen(false)
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const menuItems = [
    ...(isAdmin ? [{
      label: 'Admin Dashboard',
      icon: Shield,
      onClick: () => {
        navigate('/admin/dashboard')
        setIsOpen(false)
        onClose?.()
      },
    }] : []),
    {
      label: 'Settings',
      icon: Settings,
      onClick: () => {
        if (isChef) {
          navigate('/chef/profile/create')
        } else if (isFan) {
          navigate('/fan/profile/setup')
        } else if (isAdmin) {
          // Admin - redirect to admin dashboard
          navigate('/admin/dashboard')
        }
        setIsOpen(false)
        onClose?.()
      },
    },
    {
      label: 'Sessions',
      icon: Calendar,
      onClick: () => {
        navigate('/profile')
        setIsOpen(false)
        onClose?.()
      },
    },
    ...(isChef ? [{
      label: 'Earnings',
      icon: DollarSign,
      onClick: () => {
        navigate('/chef/earnings')
        setIsOpen(false)
        onClose?.()
      },
    }] : []),
  ]

  if (!currentUser) {
    return null
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100 transition-colors"
      >
        {userAvatar ? (
          <img
            src={userAvatar}
            alt={displayName}
            className="w-8 h-8 rounded-full object-cover"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
            {isChef ? (
              <ChefHat className="h-4 w-4 text-primary-600" />
            ) : (
              <User className="h-4 w-4 text-primary-600" />
            )}
          </div>
        )}
        <ChevronDown className={`h-4 w-4 text-gray-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => {
                setIsOpen(false)
                onClose?.()
              }}
            />
            
            {/* Dropdown Menu */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden"
            >
              {/* Header */}
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center gap-3">
                  {userAvatar ? (
                    <img
                      src={userAvatar}
                      alt={displayName}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                      {isChef ? (
                        <ChefHat className="h-6 w-6 text-primary-600" />
                      ) : (
                        <User className="h-6 w-6 text-primary-600" />
                      )}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate break-words break-all">
                      {displayName}
                    </p>
                    {role && role !== 'admin' && (
                      <p className="text-sm text-gray-500 capitalize">
                        {role}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Menu Items */}
              <div className="py-2">
                {menuItems.map((item, index) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={index}
                      onClick={item.onClick}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                    >
                      <Icon className="h-5 w-5 text-gray-600" />
                      <span className="text-gray-900 font-medium">{item.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Logout */}
              <div className="border-t border-gray-200 py-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-red-50 transition-colors text-red-600"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="font-medium">Sign Out</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

