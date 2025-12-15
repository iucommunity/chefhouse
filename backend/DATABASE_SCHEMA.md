# ChefHouse Production-Grade MongoDB Schema

## ✅ Implementation Complete

All 15 collections have been implemented with Mongoose following production best practices.

## Collections Implemented

### Core Identity & Auth
1. ✅ **users** - Auth + identity root (no profile data)
2. ✅ **auth_sessions** - Professional session management with TTL
3. ✅ **chef_profiles** - Chef identity (1:1 with User)
4. ✅ **fan_profiles** - Fan identity (1:1 with User)

### Organizations
5. ✅ **restaurants** - Organization entity (geospatial indexing)
6. ✅ **restaurant_members** - RBAC for restaurants

### Revenue & Experiences
7. ✅ **experiences** - MOST IMPORTANT collection (drives revenue)
8. ✅ **experience_attendees** - Bookings and check-ins

### Content & Social
9. ✅ **posts** - Chef content (story, announcement)
10. ✅ **comments** - Engagement on posts/experiences
11. ✅ **follows** - Chef-follower relationships

### Payments
12. ✅ **payments** - User transactions
13. ✅ **payouts** - Chef earnings

### System
14. ✅ **notifications** - User alerts
15. ✅ **audit_logs** - Action tracking (TTL: 1 year)

## Key Features

### ✅ Professional Design
- Clear separation: Auth ≠ Profile
- People first, organizations second
- Chef-first identity model
- Soft onboarding (nullable fields)

### ✅ Production-Ready
- Proper indexes on all critical fields
- TTL indexes for automatic cleanup
- Unique constraints where needed
- Geospatial indexing for location search
- Validation at model level

### ✅ Scalability
- Avoids deep nesting
- Explicit references
- Clear ownership patterns
- Optimized for millions of users

### ✅ Relationships
- User → ChefProfile (1:1)
- User → FanProfile (1:1)
- User → RestaurantMember (N)
- Chef → Experiences (N)
- Restaurant → Experiences (N)
- Experience → Attendees (N)

## Indexes Created

All critical indexes are defined:

```typescript
// Users
users.email (unique)
users.status
users.role

// Profiles
chef_profiles.userId (unique)
fan_profiles.userId (unique)

// Restaurants
restaurants.location (2dsphere)
restaurants.verified

// Experiences
experiences.chefId + startTime
experiences.restaurantId + startTime
experiences.startTime
experiences.status + startTime

// Social
follows.followerId + followingChefId (unique compound)

// Sessions & Logs
auth_sessions.expiresAt (TTL)
audit_logs.createdAt (TTL - 1 year)
```

## Usage Example

```typescript
import { User, ChefProfile, Experience, Restaurant } from './models/index.js'

// Create user and profile
const user = await User.create({
  email: 'chef@example.com',
  role: 'chef',
  emailVerified: true,
  status: 'active',
})

const chefProfile = await ChefProfile.create({
  userId: user._id,
  fullName: 'Marco Rossi',
  cookingStyles: ['Italian', 'French'],
  verified: true,
})

// Create restaurant
const restaurant = await Restaurant.create({
  name: 'The Gourmet Kitchen',
  description: 'Fine dining experience',
  address: {
    street: '123 Main St',
    city: 'New York',
    country: 'USA',
  },
  location: {
    type: 'Point',
    coordinates: [-73.935242, 40.730610],
  },
  capacity: 50,
  photos: [],
  verified: true,
})

// Create experience
const experience = await Experience.create({
  chefId: user._id,
  restaurantId: restaurant._id,
  title: 'Italian Cooking Masterclass',
  description: 'Learn authentic Italian techniques',
  type: 'live_class',
  price: 75,
  currency: 'USD',
  capacity: 20,
  startTime: new Date('2024-12-25T18:00:00Z'),
  endTime: new Date('2024-12-25T20:00:00Z'),
  status: 'published',
})
```

## Migration Notes

See `backend/src/models/MIGRATION.md` for detailed migration guide from old schema.

## Next Steps

1. Update API routes to use new models
2. Create profile retrieval helpers (populate ChefProfile/FanProfile)
3. Implement experience booking logic
4. Add payment processing
5. Set up notification system
6. Implement audit logging

## Files Created

- `backend/src/models/User.ts`
- `backend/src/models/AuthSession.ts`
- `backend/src/models/ChefProfile.ts`
- `backend/src/models/FanProfile.ts`
- `backend/src/models/Restaurant.ts`
- `backend/src/models/RestaurantMember.ts`
- `backend/src/models/Experience.ts`
- `backend/src/models/ExperienceAttendee.ts`
- `backend/src/models/Post.ts`
- `backend/src/models/Comment.ts`
- `backend/src/models/Follow.ts`
- `backend/src/models/Payment.ts`
- `backend/src/models/Payout.ts`
- `backend/src/models/Notification.ts`
- `backend/src/models/AuditLog.ts`
- `backend/src/models/index.ts` (central export)

All models are production-ready with proper TypeScript types, validation, and indexes.

