# Migration Guide: Old Schema → New Schema

## Overview

This guide helps migrate from the old ChefHouse schema to the new production-grade schema.

## Key Changes

### 1. User Model
**Old**: Combined auth + profile data
**New**: Auth + identity root only

**Migration Steps**:
```javascript
// Old User document
{
  email: "chef@example.com",
  username: "chef123",
  name: "John Doe",
  avatar: "url",
  bio: "Bio text",
  role: "chef",
  // ... profile data
}

// New: Split into User + Profile
// User (auth only)
{
  email: "chef@example.com",
  role: "chef",
  emailVerified: true,
  status: "active"
}

// ChefProfile (profile data)
{
  userId: ObjectId,
  fullName: "John Doe",
  avatarUrl: "url",
  bio: "Bio text",
  // ... chef-specific data
}
```

### 2. Restaurant Model
**Old**: Included owner, chefs arrays
**New**: Organization entity only, members via RestaurantMember

**Migration Steps**:
```javascript
// Old
{
  owner: ObjectId,
  chefs: [ObjectId]
}

// New
// Restaurant (no owner/chefs)
{
  name: "...",
  // ... restaurant data
}

// RestaurantMember (separate collection)
{
  restaurantId: ObjectId,
  userId: ObjectId,
  role: "owner" | "manager" | "staff"
}
```

### 3. Post Model
**Old**: Multiple types, restaurant/chef references
**New**: Chef content only, simplified types

**Migration Steps**:
```javascript
// Old
{
  type: "review" | "story" | "recipe" | "experience",
  restaurant: ObjectId,
  chef: ObjectId
}

// New
{
  authorId: ObjectId, // chef userId
  type: "story" | "announcement",
  visibility: "public" | "followers"
}
```

## Migration Script Template

```javascript
// migration.js
const mongoose = require('mongoose')
const { User, ChefProfile, FanProfile, Restaurant, RestaurantMember } = require('./models')

async function migrate() {
  // 1. Migrate Users
  const oldUsers = await OldUser.find({})
  
  for (const oldUser of oldUsers) {
    // Create new User
    const newUser = await User.create({
      email: oldUser.email,
      role: oldUser.role === 'user' ? 'fan' : oldUser.role,
      emailVerified: oldUser.emailVerified || false,
      status: 'active',
      authProvider: 'email',
      onboardingCompleted: !!oldUser.bio,
    })
    
    // Create profile
    if (oldUser.role === 'chef') {
      await ChefProfile.create({
        userId: newUser._id,
        fullName: oldUser.name,
        bio: oldUser.bio,
        avatarUrl: oldUser.avatar,
        // ... map other fields
      })
    } else {
      await FanProfile.create({
        userId: newUser._id,
        fullName: oldUser.name,
        avatarUrl: oldUser.avatar,
        preferences: oldUser.preferences?.favoriteCuisines || [],
      })
    }
  }
  
  // 2. Migrate Restaurants
  const oldRestaurants = await OldRestaurant.find({})
  
  for (const oldRestaurant of oldRestaurants) {
    const newRestaurant = await Restaurant.create({
      name: oldRestaurant.name,
      description: oldRestaurant.description,
      address: {
        street: oldRestaurant.location.address,
        city: oldRestaurant.location.city,
        country: oldRestaurant.location.country,
      },
      location: {
        type: 'Point',
        coordinates: oldRestaurant.location.coordinates || [],
      },
      capacity: 50, // Default or calculate
      photos: oldRestaurant.images,
      verified: oldRestaurant.verified,
    })
    
    // Create restaurant members
    if (oldRestaurant.owner) {
      await RestaurantMember.create({
        restaurantId: newRestaurant._id,
        userId: oldRestaurant.owner,
        role: 'owner',
      })
    }
    
    // Migrate chefs
    for (const chefId of oldRestaurant.chefs || []) {
      await RestaurantMember.create({
        restaurantId: newRestaurant._id,
        userId: chefId,
        role: 'staff',
      })
    }
  }
  
  // 3. Migrate Posts
  // ... similar pattern
}

migrate().then(() => console.log('Migration complete'))
```

## Breaking Changes

1. **User.username** - Removed (use email or profile name)
2. **User.password** - Removed (magic link only)
3. **User.name** - Moved to ChefProfile/FanProfile.fullName
4. **User.avatar** - Moved to ChefProfile/FanProfile.avatarUrl
5. **Restaurant.owner** - Use RestaurantMember with role='owner'
6. **Restaurant.chefs** - Use RestaurantMember
7. **Post.restaurant** - Removed (experiences link to restaurants)
8. **Post.chef** - Use authorId (must be chef)

## API Changes Required

Update all API endpoints that reference:
- `user.name` → `chefProfile.fullName` or `fanProfile.fullName`
- `user.avatar` → `chefProfile.avatarUrl` or `fanProfile.avatarUrl`
- `restaurant.owner` → Query RestaurantMember
- `restaurant.chefs` → Query RestaurantMember

## Testing After Migration

1. Test user registration (creates User + Profile)
2. Test user login (magic link)
3. Test profile retrieval (populate profile)
4. Test restaurant creation (creates Restaurant + Members)
5. Test experience creation (links chef + restaurant)
6. Test all CRUD operations

