import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, User, Menu, X, ChefHat, Compass, Heart, Bell, Building2, MessageSquare } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { auth } from '../../config/firebase'
import { collection, query, where, onSnapshot, orderBy, limit as firestoreLimit } from 'firebase/firestore'
import { db } from '../../config/firebase'
import Button from '../ui/Button'
import ProfileDropdown from './ProfileDropdown'
import NotificationsDropdown from './NotificationsDropdown'

export default function MainNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const isActive = (path: string) => location.pathname === path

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

  // Get unread notifications count
  const [unreadCount, setUnreadCount] = useState(0)
  const [realtimeWorking, setRealtimeWorking] = useState(false)
  const lastBackendCountRef = useRef<number | null>(null)

  useEffect(() => {
    if (!currentUser?.uid) {
      setUnreadCount(0)
      return
    }

    let unsubscribe: (() => void) | null = null
    let fallbackTimeout: NodeJS.Timeout | null = null

    // Function to get unread count via backend (fallback)
    const getUnreadCountViaBackend = async () => {
      try {
        const { notificationService } = await import('../../services/firebase')
        const notifications = await notificationService.getNotifications({ limit: 100 })
        const unread = notifications.filter((n: any) => n.read === false || n.read === undefined).length
        lastBackendCountRef.current = unread
        setUnreadCount(unread)
        console.log('[MainNav] Backend unread count:', unread, 'Total notifications:', notifications.length)
        return unread
      } catch (error) {
        console.error('[MainNav] Backend query error:', error)
        return null
      }
    }

    // Try real-time listener first
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', currentUser.uid),
      where('read', '==', false),
      orderBy('createdAt', 'desc'),
      firestoreLimit(100)
    )

    unsubscribe = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const count = snapshot.size
        console.log('[MainNav] Real-time unread count:', count, 'User ID:', currentUser.uid, 'Backend count:', lastBackendCountRef.current)
        
        // If real-time returns 0 but backend found unread notifications, don't trust real-time
        // UNLESS real-time has been working (meaning it's reliable)
        if (count === 0 && lastBackendCountRef.current !== null && lastBackendCountRef.current > 0 && !realtimeWorking) {
          console.warn('[MainNav] Real-time returned 0 but backend shows', lastBackendCountRef.current, 'unread. Ignoring real-time result.')
          // Keep using backend count, don't update
          return
        }
        
        // Real-time is working correctly - always trust it when it's been working
        setRealtimeWorking(true)
        setUnreadCount(count)
        lastBackendCountRef.current = count // Update ref to match real-time
        console.log('[MainNav] Using real-time count:', count)
        
        // Log first few notification IDs for debugging
        if (count > 0) {
          console.log('[MainNav] Unread notification IDs:', snapshot.docs.slice(0, 3).map(doc => doc.id))
        }
        
        // Clear fallback if real-time listener is working
        if (fallbackTimeout) {
          clearInterval(fallbackTimeout)
          fallbackTimeout = null
        }
      },
      async (error) => {
        console.error('[MainNav] Real-time listener error:', error.code, error.message)
        // If index error, use fallback to query via backend
        if (error.code === 'failed-precondition' || error.code === 'unavailable') {
          console.warn('[MainNav] Firestore index not ready, using fallback query')
          await getUnreadCountViaBackend()
          
          // Set up periodic fallback check every 30 seconds until real-time works
          fallbackTimeout = setInterval(async () => {
            await getUnreadCountViaBackend()
          }, 30000)
        } else {
          // For other errors, still try backend as fallback
          console.warn('[MainNav] Using backend fallback due to error')
          await getUnreadCountViaBackend()
          // Don't set count to 0 on error - keep using backend fallback
        }
      }
    )

    // Also do an initial backend check to ensure we have a count
    getUnreadCountViaBackend().then((count) => {
      if (count !== null && count > 0) {
        console.log('[MainNav] Initial backend check found', count, 'unread notifications')
        // If backend found unread, we'll use it until real-time proves it's working
        setRealtimeWorking(false)
      }
    })

    // Listen for custom event when notifications are updated
    const handleNotificationsUpdated = () => {
      console.log('[MainNav] Notifications updated event received, refreshing count')
      // Wait a bit for Firestore to update, then refresh
      setTimeout(() => {
        getUnreadCountViaBackend().then((count) => {
          // Also update the ref so real-time listener knows the new state
          if (count !== null) {
            lastBackendCountRef.current = count
            // If count is 0, we should trust real-time from now on
            if (count === 0) {
              setRealtimeWorking(true)
            }
          }
        })
      }, 500)
    }
    window.addEventListener('notificationsUpdated', handleNotificationsUpdated)

    return () => {
      if (unsubscribe) unsubscribe()
      if (fallbackTimeout) clearInterval(fallbackTimeout)
      window.removeEventListener('notificationsUpdated', handleNotificationsUpdated)
    }
  }, [currentUser?.uid])

  const navItems = [
    { path: '/discover', label: 'Discover', icon: Compass },
    { path: '/messages', label: 'Messages', icon: MessageSquare },
    { path: '/feed', label: 'Feed', icon: Heart },
  ]

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-lg border-b border-gray-100 shadow-soft">
      <div className="container-custom">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <motion.div
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.95 }}
              className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center shadow-medium"
            >
              <ChefHat className="h-6 w-6 text-white" />
            </motion.div>
            <motion.div
              whileHover={{ x: 2 }}
              className="text-2xl font-heading font-bold bg-gradient-to-r from-primary-500 to-primary-700 bg-clip-text text-transparent"
            >
              ChefHouse
            </motion.div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-8 flex-1 justify-center">
            {navItems.map((item) => {
              const Icon = item.icon
              // Only show Messages if user is logged in
              if (item.path === '/messages' && !currentUser) {
                return null
              }
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
                    isActive(item.path)
                      ? 'text-primary-500 bg-primary-50'
                      : 'text-gray-700 hover:text-primary-500 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                  {isActive(item.path) && (
                    <motion.div
                      layoutId="activeNav"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500 rounded-full"
                      initial={false}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  )}
                </Link>
              )
            })}
          </div>

          {/* Right Side Actions */}
          <div className="hidden lg:flex items-center gap-4">
            {/* Search Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2.5 rounded-lg hover:bg-gray-100 transition-colors relative"
            >
              <Search className="h-5 w-5 text-gray-700" />
            </motion.button>

            {/* Notifications */}
            {currentUser && (
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="p-2.5 rounded-lg hover:bg-gray-100 transition-colors relative"
                >
                <Bell className="h-5 w-5 text-gray-700" />
                {unreadCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"
                  ></motion.span>
                )}
                </motion.button>
                <NotificationsDropdown
                  isOpen={notificationsOpen}
                  onClose={() => setNotificationsOpen(false)}
                />
              </div>
            )}

            {/* Profile Dropdown */}
            {currentUser ? (
              <ProfileDropdown />
            ) : (
              <>
                <Link
                  to="/profile"
                  className="p-2.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <User className="h-5 w-5 text-gray-700" />
                </Link>
                {/* CTA Button - Only show when not logged in */}
                <Button
                  onClick={() => navigate('/auth/role')}
                  size="sm"
                  className="ml-2"
                >
                  Join
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6 text-gray-700" />
            ) : (
              <Menu className="h-6 w-6 text-gray-700" />
            )}
          </button>
        </div>

        {/* Mobile Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden pb-4"
            >
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <input
                  type="text"
                  placeholder="Search restaurants, chefs..."
                  className="w-full pl-12 pr-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  autoFocus
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden border-t border-gray-100"
            >
              <div className="py-4 space-y-2">
                {navItems.map((item) => {
                  const Icon = item.icon
                  // Only show Messages if user is logged in
                  if (item.path === '/messages' && !currentUser) {
                    return null
                  }
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-all ${
                        isActive(item.path)
                          ? 'text-primary-500 bg-primary-50'
                          : 'text-gray-700 hover:text-primary-500 hover:bg-gray-50'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
                {currentUser && (
                  <Link
                    to="/notifications"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-all text-gray-700 hover:text-primary-500 hover:bg-gray-50 relative"
                  >
                    <Bell className="h-5 w-5" />
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <span className="ml-auto w-2 h-2 bg-red-500 rounded-full"></span>
                    )}
                  </Link>
                )}
                {currentUser ? (
                  <div className="pt-4 border-t border-gray-100">
                    <ProfileDropdown onClose={() => setMobileMenuOpen(false)} />
                  </div>
                ) : (
                  <div className="pt-4 border-t border-gray-100">
                    <Button
                      onClick={() => {
                        navigate('/auth/role')
                        setMobileMenuOpen(false)
                      }}
                      className="w-full"
                    >
                      Join ChefHouse
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  )
}
