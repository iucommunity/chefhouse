# ChefHouse - Professional Restaurant Social App

A premium, visually stunning social platform for restaurants and chefs built with the MERN stack.

## Tech Stack

- **Frontend**: React 18+ with TypeScript, Vite, Tailwind CSS
- **Backend**: Node.js 20+ with Express, TypeScript
- **Database**: MongoDB with Mongoose
- **Real Images**: Unsplash API, Pexels API
- **Caching**: Redis

## Features

- Chef-centric social network
- Visual storytelling with real food photography
- Moment-based restaurant discovery
- Social dining experiences
- Professional, beautiful UI/UX
- AI-powered personalization
- Integrated booking system

## Getting Started

### Prerequisites

- Node.js 20+ (LTS)
- MongoDB (local or Atlas)
- Redis (optional, for caching)

### Installation

1. Install all dependencies:
```bash
npm run install:all
```

2. Set up environment variables:

**Backend** (`backend/.env`):
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/chefhouse
JWT_SECRET=your-secret-key-here
JWT_EXPIRE=7d
UNSPLASH_ACCESS_KEY=your-unsplash-key
PEXELS_API_KEY=your-pexels-key
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
REDIS_URL=redis://localhost:6379
```

**Frontend** (`frontend/.env`):
```
VITE_API_URL=http://localhost:5000/api
```

3. Start development servers:
```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Project Structure

```
chefhouse/
├── frontend/          # React frontend
├── backend/           # Node.js backend
└── shared/            # Shared types/utilities
```

## Development

See `.cursor/plans/restaurant_social_app_2026_professional.md` for the complete development plan.

