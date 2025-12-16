import { Link, useLocation } from 'react-router-dom'
import { Home, Compass, Heart, User, BookmarkCheck } from 'lucide-react'
import { motion } from 'framer-motion'

export default function BottomNav() {
  const location = useLocation()
  const isActive = (path: string) => location.pathname === path

  const navItems = [
    { path: '/', icon: Home, label: 'Home' },
    { path: '/explore', icon: Compass, label: 'Explore' },
    { path: '/saved', icon: BookmarkCheck, label: 'Saved' },
    { path: '/profile', icon: User, label: 'Profile' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-t border-gray-200 md:hidden">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = isActive(item.path)
          
          return (
            <Link
              key={item.path}
              to={item.path}
              className="flex flex-col items-center justify-center flex-1 h-full relative"
            >
              {active && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute top-0 left-0 right-0 h-1 bg-primary-500 rounded-b-full"
                  initial={false}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              <Icon
                className={`h-6 w-6 transition-colors ${
                  active ? 'text-primary-500' : 'text-gray-400'
                }`}
              />
              <span
                className={`text-xs mt-1 transition-colors ${
                  active ? 'text-primary-500 font-medium' : 'text-gray-400'
                }`}
              >
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

