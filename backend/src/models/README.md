# ChefHouse MongoDB Schema Documentation

## Overview

This is a **production-grade, professional MongoDB schema** designed for ChefHouse, following SaaS/creator platform best practices.

## Core Design Principles

- **People first, organizations second**
- **Chefs are creators**
- **Restaurants support experiences**
- **Experiences drive revenue**
- **Auth ≠ Profile** (clear separation)
- **Soft onboarding** (nullable fields allowed)

## Collections

### 1. `users` - Auth + Identity Root
- One document per person
- Never store profile info here
- Handles authentication and basic identity

### 2. `auth_sessions` - Session Management
- Professional session tracking
- TTL index for automatic cleanup
- Security-focused

### 3. `chef_profiles` - Chef Identity
- Chef = human creator
- 1:1 relationship with User
- Contains all chef-specific information

### 4. `fan_profiles` - Fan Identity
- Food lover profiles
- 1:1 relationship with User
- Minimal required fields

### 5. `restaurants` - Organization Entity
- No login credentials
- Geospatial indexing for location search
- Supports multiple members via `restaurant_members`

### 6. `restaurant_members` - RBAC
- Role-based access control
- Links users to restaurants
- Roles: owner, manager, staff

### 7. `experiences` - MOST IMPORTANT
- Drives revenue
- Links chefs to restaurants
- Supports multiple types: live_class, tasting, private_event

### 8. `experience_attendees` - Bookings
- Tracks who attends experiences
- Supports both attendees and hosts
- Check-in functionality

### 9. `posts` - Chef Content
- Chef-generated content
- Types: story, announcement
- Visibility controls: public, followers

### 10. `comments` - Engagement
- Comments on posts or experiences
- Flexible entity association

### 11. `follows` - Social Graph
- Chef-follower relationships
- Unique constraint on follower + following

### 12. `payments` - Transactions
- Payment tracking
- Links users to experiences
- Status tracking: pending, completed, failed

### 13. `payouts` - Chef Earnings
- Chef revenue distribution
- Period-based tracking
- Status: pending, paid

### 14. `notifications` - User Alerts
- Flexible notification system
- Read/unread tracking
- Type-based categorization

### 15. `audit_logs` - Professional Touch
- Action tracking
- Entity-based logging
- TTL index for automatic cleanup (1 year)

## Relationships

```
User
 ├── ChefProfile (1:1)
 ├── FanProfile (1:1)
 ├── RestaurantMember (N)
 ├── Posts (N)
 ├── Payments (N)
 ├── Follows (N as follower)
 └── Follows (N as following)

Chef (User with role='chef')
 ├── Experiences (N)
 ├── Payouts (N)
 └── Posts (N)

Restaurant
 ├── Experiences (N)
 └── Members (N via RestaurantMember)

Experience
 ├── Attendees (N)
 └── Payments (N)
```

## Indexes

All critical indexes are defined in the models:

- `users.email` (unique)
- `chef_profiles.userId` (unique)
- `fan_profiles.userId` (unique)
- `restaurants.location` (2dsphere)
- `experiences.startTime`
- `experience_attendees.experienceId`
- `follows.followerId + followingChefId` (unique compound)
- `auth_sessions.expiresAt` (TTL)
- `audit_logs.createdAt` (TTL - 1 year)

## Usage

```typescript
import { User, ChefProfile, Experience } from './models/index.js'

// Create user
const user = await User.create({
  email: 'chef@example.com',
  role: 'chef',
  emailVerified: false,
})

// Create chef profile
const chefProfile = await ChefProfile.create({
  userId: user._id,
  fullName: 'John Doe',
  cookingStyles: ['Italian', 'French'],
})

// Create experience
const experience = await Experience.create({
  chefId: user._id,
  title: 'Italian Cooking Class',
  type: 'live_class',
  price: 50,
  currency: 'USD',
  capacity: 20,
  startTime: new Date('2024-12-25T18:00:00Z'),
  endTime: new Date('2024-12-25T20:00:00Z'),
  status: 'published',
})
```

## Migration Notes

When migrating from the old schema:

1. **User model**: Remove profile fields, keep only auth fields
2. **Create profiles**: Migrate existing user data to ChefProfile or FanProfile
3. **Update references**: Update all code that references old User fields
4. **Restaurant model**: Simplify to organization entity
5. **Add new collections**: Create all new collections as needed

## Best Practices

1. **Always use transactions** for multi-document operations
2. **Use populate()** for relationships when needed
3. **Validate data** at the model level
4. **Use indexes** for all frequently queried fields
5. **Soft delete** using status field instead of hard delete
6. **Audit log** important actions
7. **TTL indexes** for automatic cleanup of temporary data

