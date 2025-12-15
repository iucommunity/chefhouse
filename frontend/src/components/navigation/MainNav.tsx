import { Link, useLocation } from 'react-router-dom'
import { Search, User, Menu } from 'lucide-react'
import { motion } from 'framer-motion'

export default function MainNav() {
  const location = useLocation()
  const isActive = (path: string) => location.pathname === path

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-soft">
      <div className="container-custom">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="text-2xl font-heading font-bold text-primary-500"
            >
              ChefHouse
            </motion.div>
          </Link>

          {/* Search Bar - Desktop */}
          <div className="hidden md:flex flex-1 max-w-md mx-8">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Search restaurants, chefs..."
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Navigation Links - Desktop */}
          <div className="hidden md:flex items-center gap-6">
            <Link
              to="/explore"
              className={`text-sm font-medium transition-colors ${
                isActive('/explore') ? 'text-primary-500' : 'text-gray-700 hover:text-primary-500'
              }`}
            >
              Explore
            </Link>
            <Link
              to="/feed"
              className={`text-sm font-medium transition-colors ${
                isActive('/feed') ? 'text-primary-500' : 'text-gray-700 hover:text-primary-500'
              }`}
            >
              Feed
            </Link>
            <Link
              to="/profile"
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <User className="h-5 w-5 text-gray-700" />
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button className="md:hidden p-2 rounded-lg hover:bg-gray-100">
            <Menu className="h-6 w-6 text-gray-700" />
          </button>
        </div>
      </div>
    </nav>
  )
}

