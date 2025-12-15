import { Link } from 'react-router-dom'
import { MapPin, Star, Clock } from 'lucide-react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'
import { motion } from 'framer-motion'
import Card from '../ui/Card'

interface RestaurantCardProps {
  id: string
  name: string
  cuisine: string[]
  location: string
  rating: number
  reviewCount: number
  priceRange: string
  coverImage: string
  description?: string
}

export default function RestaurantCard({
  id,
  name,
  cuisine,
  location,
  rating,
  reviewCount,
  priceRange,
  coverImage,
  description,
}: RestaurantCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Link to={`/experience/${id}`}>
        <Card hover className="p-0 overflow-hidden">
          {/* Image */}
          <div className="relative h-48 w-full overflow-hidden">
            <LazyLoadImage
              src={coverImage}
              alt={name}
              effect="blur"
              className="w-full h-full object-cover transition-transform duration-300 hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
            
            {/* Rating Badge */}
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1.5 flex items-center gap-1">
              <Star className="h-4 w-4 fill-secondary-400 text-secondary-400" />
              <span className="text-sm font-semibold text-gray-900">{rating.toFixed(1)}</span>
            </div>

            {/* Price Range */}
            <div className="absolute top-4 left-4 bg-primary-500/90 backdrop-blur-sm text-white px-2 py-1 rounded-md text-sm font-medium">
              {priceRange}
            </div>
          </div>

          {/* Content */}
          <div className="p-4">
            <h3 className="text-xl font-heading font-semibold text-gray-900 mb-1 line-clamp-1">
              {name}
            </h3>
            
            <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
              <MapPin className="h-4 w-4" />
              <span className="line-clamp-1">{location}</span>
            </div>

            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-secondary-400 text-secondary-400" />
                <span className="text-sm font-medium text-gray-700">{rating.toFixed(1)}</span>
                <span className="text-sm text-gray-500">({reviewCount})</span>
              </div>
              <div className="flex items-center gap-1 text-gray-500">
                <Clock className="h-4 w-4" />
                <span className="text-sm">Open now</span>
              </div>
            </div>

            {/* Cuisine Tags */}
            <div className="flex flex-wrap gap-2">
              {cuisine.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-md"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </Link>
    </motion.div>
  )
}

