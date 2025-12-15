import { Chef, Experience, Post } from '@/types'

export const dummyChefs: Chef[] = [
  {
    id: '1',
    name: 'Elena Martinez',
    username: 'elenamartinez',
    bio: 'Award-winning chef specializing in modern Mediterranean cuisine',
    culinaryPhilosophy: 'Food is memory, culture, and connection. Every dish tells a story.',
    story: 'Born in Barcelona, raised in kitchens across Europe. I believe cooking is an act of love and preservation of tradition.',
    avatar: '/api/placeholder/200/200',
    coverImage: '/api/placeholder/1200/400',
    location: 'Barcelona, Spain',
    specialties: ['Mediterranean', 'Seafood', 'Farm-to-Table'],
    verified: true,
  },
  {
    id: '2',
    name: 'James Chen',
    username: 'jameschen',
    bio: 'Innovative chef blending traditional Asian techniques with contemporary flavors',
    culinaryPhilosophy: 'Respect tradition, embrace innovation. Balance is everything.',
    story: 'Third-generation chef from Shanghai. I explore the intersection of ancient techniques and modern creativity.',
    avatar: '/api/placeholder/200/200',
    location: 'San Francisco, USA',
    specialties: ['Asian Fusion', 'Noodles', 'Fermentation'],
    verified: true,
  },
]

export const dummyExperiences: Experience[] = [
  {
    id: '1',
    chefId: '1',
    title: 'Mediterranean Seafood Masterclass',
    description: 'Learn to prepare authentic Spanish seafood dishes. We\'ll cover paella, grilled octopus, and traditional tapas.',
    type: 'live-session',
    price: 45,
    currency: 'USD',
    startTime: '2024-03-15T18:00:00Z',
    endTime: '2024-03-15T20:00:00Z',
    maxAttendees: 12,
    currentAttendees: 8,
    image: '/api/placeholder/800/600',
    status: 'upcoming',
  },
  {
    id: '2',
    chefId: '2',
    title: 'Noodle Making Workshop',
    description: 'Hands-on workshop on making fresh noodles from scratch. Traditional techniques, modern applications.',
    type: 'workshop',
    price: 60,
    currency: 'USD',
    startTime: '2024-03-20T14:00:00Z',
    endTime: '2024-03-20T17:00:00Z',
    maxAttendees: 10,
    currentAttendees: 6,
    image: '/api/placeholder/800/600',
    status: 'upcoming',
  },
]

export const dummyPosts: Post[] = [
  {
    id: '1',
    chefId: '1',
    chef: dummyChefs[0],
    content: 'Just returned from sourcing ingredients in the Pyrenees. The quality of local produce never ceases to amaze me. This week\'s live session will feature some of these incredible finds.',
    images: ['/api/placeholder/600/400'],
    createdAt: '2024-03-10T10:00:00Z',
    likes: 24,
    comments: [],
  },
  {
    id: '2',
    chefId: '2',
    chef: dummyChefs[1],
    content: 'The art of fermentation is patience. Three months of waiting, and this batch of soy sauce is finally ready. The depth of flavor is indescribable.',
    images: ['/api/placeholder/600/400'],
    createdAt: '2024-03-09T15:30:00Z',
    likes: 31,
    comments: [],
  },
]

