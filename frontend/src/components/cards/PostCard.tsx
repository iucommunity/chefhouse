import { useState } from 'react'
import { Heart, MessageCircle, Share2, Bookmark, Verified } from 'lucide-react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'
import { motion } from 'framer-motion'
import Card from '../ui/Card'

interface PostCardProps {
  id: string
  author: {
    name: string
    avatar: string
    verified?: boolean
  }
  content: string
  images: string[]
  likes: number
  comments: number
  createdAt: string
  restaurant?: {
    name: string
    id: string
  }
}

export default function PostCard({
  id,
  author,
  content,
  images,
  likes,
  comments,
  createdAt,
  restaurant,
}: PostCardProps) {
  const [isLiked, setIsLiked] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-0">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 pb-3">
          <div className="relative w-10 h-10 rounded-full overflow-hidden ring-2 ring-white">
            <LazyLoadImage
              src={author.avatar}
              alt={author.name}
              effect="blur"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1">
              <h4 className="font-semibold text-gray-900">{author.name}</h4>
              {author.verified && (
                <Verified className="h-4 w-4 text-primary-500" />
              )}
            </div>
            {restaurant && (
              <p className="text-sm text-gray-500">at {restaurant.name}</p>
            )}
          </div>
          <span className="text-xs text-gray-400">{createdAt}</span>
        </div>

        {/* Content */}
        <p className="px-4 pb-3 text-gray-700">{content}</p>

        {/* Images */}
        {images.length > 0 && (
          <div className="w-full">
            {images.length === 1 ? (
              <LazyLoadImage
                src={images[0]}
                alt="Post"
                effect="blur"
                className="w-full h-96 object-cover"
              />
            ) : (
              <div className="grid grid-cols-2 gap-1">
                {images.slice(0, 4).map((image, index) => (
                  <LazyLoadImage
                    key={index}
                    src={image}
                    alt={`Post ${index + 1}`}
                    effect="blur"
                    className={`w-full object-cover ${
                      index === 0 ? 'row-span-2 h-96' : 'h-48'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between p-4 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-4">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsLiked(!isLiked)}
              className="flex items-center gap-2 text-gray-600 hover:text-primary-500 transition-colors"
            >
              <Heart className={`h-5 w-5 ${isLiked ? 'fill-primary-500 text-primary-500' : ''}`} />
              <span className="text-sm font-medium">{likes}</span>
            </motion.button>
            <button className="flex items-center gap-2 text-gray-600 hover:text-primary-500 transition-colors">
              <MessageCircle className="h-5 w-5" />
              <span className="text-sm font-medium">{comments}</span>
            </button>
            <button className="flex items-center gap-2 text-gray-600 hover:text-primary-500 transition-colors">
              <Share2 className="h-5 w-5" />
            </button>
          </div>
          <button className="text-gray-600 hover:text-primary-500 transition-colors">
            <Bookmark className="h-5 w-5" />
          </button>
        </div>
      </Card>
    </motion.div>
  )
}

