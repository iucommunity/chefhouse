import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { Search, TrendingUp, Star } from 'lucide-react'
import Button from '../components/ui/Button'
import RestaurantCard from '../components/cards/RestaurantCard'
import ChefCard from '../components/cards/ChefCard'
import { api } from '../services/api'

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
          coverImage: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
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
          coverImage: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=800',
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
          coverImage: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=800',
          description: 'Traditional French pastries'
        },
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
          avatar: 'https://images.unsplash.com/photo-1581299894007-aaa50297cf16?w=200',
          specialties: ['Italian', 'Pasta'],
          location: 'New York, NY',
          verified: true,
          followerCount: 12500,
          restaurant: 'The Gourmet Kitchen'
        },
        {
          id: '2',
          name: 'Yuki Tanaka',
          avatar: 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=200',
          specialties: ['Sushi', 'Japanese'],
          location: 'Los Angeles, CA',
          verified: true,
          followerCount: 18900,
          restaurant: 'Sakura Sushi'
        },
        {
          id: '3',
          name: 'Sophie Laurent',
          avatar: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=200',
          specialties: ['French', 'Pastry'],
          location: 'Paris, France',
          verified: true,
          followerCount: 9800,
          restaurant: 'La Patisserie'
        },
      ]
    }
  })

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative h-[600px] overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1920"
            alt="Restaurant"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/60 to-black/40" />
        </div>
        
        <div className="relative container-custom h-full flex items-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-2xl text-white"
          >
            <h1 className="text-5xl md:text-6xl font-heading font-bold mb-4">
              Discover Culinary
              <span className="block text-secondary-400">Excellence</span>
            </h1>
            <p className="text-xl mb-8 text-gray-200">
              Connect with world-class chefs and explore extraordinary dining experiences
            </p>
            
            {/* Search Bar */}
            <div className="flex gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <input
                  type="text"
                  placeholder="Search restaurants, chefs, cuisines..."
                  className="w-full pl-12 pr-4 py-4 rounded-lg bg-white/10 backdrop-blur-sm border border-white/20 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-secondary-400"
                />
              </div>
              <Button size="lg" className="px-8">
                Search
              </Button>
            </div>
          </motion.div>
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

