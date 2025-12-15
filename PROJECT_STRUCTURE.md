# ChefHouse Project Structure

## Overview
Production-grade Next.js application built with TypeScript, TailwindCSS, and App Router.

## Directory Structure

```
/app
  /(public)          # Public routes with shared layout
    /feed            # Curated fan feed
    /explore         # Discover chefs and experiences
    /chef/[id]       # Chef profile pages
    /experience/[id] # Live experience detail pages
    /profile         # User profile
    /login           # Authentication
    /chef/signup     # Chef registration
    /fan/signup      # Fan registration
  layout.tsx         # Root layout with navigation
  page.tsx           # Landing page
  globals.css        # Global styles
  not-found.tsx      # 404 page

/components
  /ui                # Reusable UI primitives
    Button.tsx
    Card.tsx
  /navigation        # Navigation components
    MainNav.tsx      # Desktop navigation
    BottomNav.tsx    # Mobile bottom navigation
  /cards             # Content cards
    ChefCard.tsx
    ExperienceCard.tsx
    PostCard.tsx
  /forms             # Form components
    CommentForm.tsx
  /media             # Media components
    ImagePlaceholder.tsx

/lib
  data.ts            # Dummy data for development
  utils.ts           # Utility functions

/types
  index.ts           # TypeScript type definitions

/styles              # (Future: additional styles if needed)
/hooks               # (Future: custom React hooks)
```

## Design System

### Colors
- **Base**: Off-white (#FAF9F6), Charcoal (#2C2C2C), Slate (#4A4A4A)
- **Accent**: Olive (#6B7A47), Copper (#B87333), Wine (#8B3A3A)

### Typography
- **Headlines**: Georgia serif font
- **Body**: System sans-serif stack

### Principles
- Editorial, calm, premium aesthetic
- Mobile-first responsive design
- No Instagram/Airbnb/TikTok clones
- Timeless, professional design

## Key Features

1. **Landing Page**: Strong brand statement, clear CTAs
2. **Chef Profiles**: Professional portfolios with story, philosophy, experiences
3. **Fan Feed**: Curated, intentional (not infinite scroll)
4. **Live Experiences**: Detailed pages with booking, attendee lists
5. **Mobile Navigation**: Bottom nav for mobile, top nav for desktop

## Next Steps

1. Run `npm install` to install dependencies
2. Run `npm run dev` to start development server
3. Build out authentication system
4. Add payment integration
5. Implement real-time features for live sessions
6. Add AI features (concierge, recommendations)

## Architecture Notes

- Server Components by default
- Client Components only where needed ('use client')
- Feature-based organization
- Scalable for future AI and realtime features
- Clean separation of concerns

