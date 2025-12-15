export interface Chef {
  id: string
  name: string
  username: string
  bio: string
  culinaryPhilosophy: string
  story: string
  avatar: string
  coverImage?: string
  location: string
  specialties: string[]
  verified: boolean
}

export interface Experience {
  id: string
  chefId: string
  title: string
  description: string
  type: 'live-session' | 'tasting' | 'pop-up' | 'workshop'
  price: number
  currency: string
  startTime: string
  endTime: string
  maxAttendees: number
  currentAttendees: number
  image: string
  status: 'upcoming' | 'live' | 'completed'
}

export interface Post {
  id: string
  chefId: string
  chef: Chef
  content: string
  images?: string[]
  createdAt: string
  likes: number
  comments: Comment[]
}

export interface Comment {
  id: string
  userId: string
  userName: string
  content: string
  createdAt: string
}

export interface Attendee {
  id: string
  name: string
  avatar: string
}

