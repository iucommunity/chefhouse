import { useState } from 'react'
import { Filter, MapPin } from 'lucide-react'
import RestaurantCard from '../components/cards/RestaurantCard'
import Button from '../components/ui/Button'

export default function ExplorePage() {
  const [selectedCuisine, setSelectedCuisine] = useState<string>('all')
  
  const cuisines = ['All', 'Italian', 'Japanese', 'French', 'Mexican', 'Thai', 'Indian']
  
  // Mock data - will be replaced with API call
  const restaurants = [
    {
      id: '1',
      name: 'The Gourmet Kitchen',
      cuisine: ['Italian', 'Fine Dining'],
      location: 'New York, NY',
      rating: 4.8,
      reviewCount: 234,
      priceRange: '$$$',
      coverImage: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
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
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
            Explore Restaurants
          </h1>
          <p className="text-gray-600">Discover amazing dining experiences</p>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-soft p-6 mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Filter className="h-5 w-5 text-gray-600" />
            <h3 className="font-semibold text-gray-900">Filters</h3>
          </div>
          
          <div className="flex flex-wrap gap-3">
            {cuisines.map((cuisine) => (
              <button
                key={cuisine}
                onClick={() => setSelectedCuisine(cuisine.toLowerCase())}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  selectedCuisine === cuisine.toLowerCase()
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cuisine}
              </button>
            ))}
          </div>
        </div>

        {/* Restaurant Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((restaurant) => (
            <RestaurantCard key={restaurant.id} {...restaurant} />
          ))}
        </div>
      </div>
    </div>
  )
}

