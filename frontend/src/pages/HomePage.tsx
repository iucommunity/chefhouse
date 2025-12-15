import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { Search, TrendingUp, Star, ChefHat, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button'
import RestaurantCard from '../components/cards/RestaurantCard'
import ChefCard from '../components/cards/ChefCard'
// API calls now use Firebase services directly

// Import local images
import hero1 from '../assets/hero1.jpg'
import hero2 from '../assets/hero2.jpg'
import hero3 from '../assets/hero3.jpg'
import hero4 from '../assets/hero4.jpg'
import restaurant1 from '../assets/restaurant1.jpg'
import restaurant2 from '../assets/restaurant2.jpg'
import restaurant3 from '../assets/restaurant3.jpg'
import chef1 from '../assets/chef1.jpg'
import chef2 from '../assets/chef2.jpg'
import chef3 from '../assets/chef3.jpg'

export default function HomePage() {
  // Fetch featured restaurants with real images
  const { data: restaurants, isLoading: restaurantsLoading } = useQuery({
    queryKey: ['featured-restaurants'],
    queryFn: async () => {
      // This will be replaced with actual API call
      return [
        {
          id: '1',
          name: 'The Gourmet Kitchen',
          cuisine: ['Italian', 'Fine Dining'],
          location: 'New York, NY',
          rating: 4.8,
          reviewCount: 234,
          priceRange: '$$$',
          coverImage: restaurant1,
          description: 'Authentic Italian cuisine with a modern twist'
        },
        {
          id: '2',
          name: 'Sakura Sushi',
          cuisine: ['Japanese', 'Sushi'],
          location: 'Los Angeles, CA',
          rating: 4.9,
          reviewCount: 456,
          priceRange: '$$$$',
          coverImage: restaurant2,
          description: 'Premium sushi experience'
        },
        {
          id: '3',
          name: 'La Patisserie',
          cuisine: ['French', 'Bakery'],
          location: 'Paris, France',
          rating: 4.7,
          reviewCount: 189,
          priceRange: '$$',
          coverImage: restaurant3,
          description: 'Traditional French pastries'
        }
      ]
    }
  })

  // Fetch featured chefs
  const { data: chefs, isLoading: chefsLoading } = useQuery({
    queryKey: ['featured-chefs'],
    queryFn: async () => {
      return [
        {
          id: '1',
          name: 'Marco Rossi',
          avatar: chef1,
          specialties: ['Italian', 'Pasta'],
          location: 'New York, NY',
          verified: true,
          followerCount: 12500,
          restaurant: 'The Gourmet Kitchen'
        },
        {
          id: '2',
          name: 'Yuki Tanaka',
          avatar: chef2,
          specialties: ['Sushi', 'Japanese'],
          location: 'Los Angeles, CA',
          verified: true,
          followerCount: 18900,
          restaurant: 'Sakura Sushi'
        },
        {
          id: '3',
          name: 'Sophie Laurent',
          avatar: chef3,
          specialties: ['French', 'Pastry'],
          location: 'Paris, France',
          verified: true,
          followerCount: 9800,
          restaurant: 'La Patisserie'
        }
      ]
    }
  })

  const [currentHero, setCurrentHero] = useState(0)
  const heroImages = [hero1, hero2, hero3, hero4]

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHero((prev) => (prev + 1) % heroImages.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="min-h-screen">
      {/* Hero Section - Fantastic Design */}
      <section className="relative h-[700px] md:h-[800px] overflow-hidden">
        {/* Background Images with Fade Transition */}
        <div className="absolute inset-0">
          {heroImages.map((img, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0 }}
              animate={{ opacity: currentHero === index ? 1 : 0 }}
              transition={{ duration: 1.5 }}
              className="absolute inset-0"
            >
              <img
                src={img}
                alt={`Hero ${index + 1}`}
                className="w-full h-full object-cover"
              />
            </motion.div>
          ))}
          {/* Multi-layer Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-black/70 via-black/50 to-primary-900/60" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        </div>

        {/* Floating Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            animate={{
              y: [0, -20, 0],
              rotate: [0, 5, 0],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="absolute top-20 right-20 w-32 h-32 opacity-20"
          >
            <ChefHat className="w-full h-full text-secondary-400" />
          </motion.div>
          <motion.div
            animate={{
              y: [0, 20, 0],
              rotate: [0, -5, 0],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 1
            }}
            className="absolute bottom-20 left-20 w-24 h-24 opacity-20"
          >
            <Sparkles className="w-full h-full text-secondary-400" />
          </motion.div>
        </div>
        
        <div className="relative container-custom h-full flex items-center">
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="max-w-3xl text-white"
          >
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 mb-6"
            >
              <Sparkles className="h-4 w-4 text-secondary-400" />
              <span className="text-sm font-medium">Where Culinary Art Meets Community</span>
            </motion.div>

            <h1 className="text-6xl md:text-7xl lg:text-8xl font-heading font-bold mb-6 leading-tight">
              <motion.span
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
                className="block"
              >
                Discover
              </motion.span>
              <motion.span
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, delay: 0.5 }}
                className="block text-secondary-400"
              >
                Culinary
              </motion.span>
              <motion.span
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, delay: 0.7 }}
                className="block"
              >
                Excellence
              </motion.span>
            </h1>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9 }}
              className="text-xl md:text-2xl mb-10 text-gray-200 leading-relaxed max-w-2xl"
            >
              Connect with world-class chefs, explore extraordinary dining experiences, 
              and join a community that celebrates the art of food.
            </motion.p>
            
            {/* Enhanced Search Bar */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.1 }}
              className="flex flex-col sm:flex-row gap-4"
            >
              <div className="flex-1 relative group">
                <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 text-gray-300 h-6 w-6 group-focus-within:text-secondary-400 transition-colors" />
                <input
                  type="text"
                  placeholder="Search restaurants, chefs, cuisines..."
                  className="w-full pl-14 pr-6 py-5 rounded-xl bg-white/15 backdrop-blur-md border-2 border-white/30 text-white placeholder-gray-300 focus:outline-none focus:border-secondary-400 focus:bg-white/20 transition-all text-lg"
                />
              </div>
              <Button 
                size="lg" 
                className="px-10 py-5 text-lg font-semibold shadow-large hover:shadow-xl transition-all"
              >
                <Search className="h-5 w-5 mr-2" />
                Search
              </Button>
            </motion.div>

            {/* Quick Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.3 }}
              className="flex gap-8 mt-12"
            >
              <div>
                <div className="text-3xl font-bold text-secondary-400">500+</div>
                <div className="text-sm text-gray-300">Chefs</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-secondary-400">1.2K+</div>
                <div className="text-sm text-gray-300">Restaurants</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-secondary-400">50K+</div>
                <div className="text-sm text-gray-300">Food Lovers</div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Hero Image Indicators */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-2">
          {heroImages.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentHero(index)}
              className={`h-2 rounded-full transition-all ${
                currentHero === index 
                  ? 'w-8 bg-secondary-400' 
                  : 'w-2 bg-white/40 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Featured Chefs */}
      <section className="py-16 bg-white">
        <div className="container-custom">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-heading font-bold text-gray-900 mb-2">
                Featured Chefs
              </h2>
              <p className="text-gray-600">Meet the culinary masters</p>
            </div>
            <Button variant="ghost">View All</Button>
          </div>

          {chefsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 bg-gray-200 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {chefs?.map((chef) => (
                <ChefCard key={chef.id} {...chef} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Trending Restaurants */}
      <section className="py-16 bg-gray-50">
        <div className="container-custom">
          <div className="flex items-center gap-3 mb-8">
            <TrendingUp className="h-6 w-6 text-primary-500" />
            <h2 className="text-3xl font-heading font-bold text-gray-900">
              Trending Restaurants
            </h2>
          </div>

          {restaurantsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-96 bg-gray-200 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants?.map((restaurant) => (
                <RestaurantCard key={restaurant.id} {...restaurant} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary-500 text-white">
        <div className="container-custom text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-4xl font-heading font-bold mb-4">
              Ready to Explore?
            </h2>
            <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
              Join thousands of food lovers discovering amazing restaurants and connecting with talented chefs
            </p>
            <div className="flex gap-4 justify-center">
              <Button 
                variant="secondary" 
                size="lg" 
                className="bg-white text-primary-500 hover:bg-gray-100"
                onClick={() => window.location.href = '/auth/role'}
              >
                Get Started
              </Button>
              <Button variant="ghost" size="lg" className="text-white border-white hover:bg-white/10">
                Learn More
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

