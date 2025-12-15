# Setup Guide

## Prerequisites

- Node.js 20+ (LTS)
- MongoDB (local installation or MongoDB Atlas account)
- Git

## Installation Steps

### 1. Install Dependencies

From the root directory:

```bash
npm run install:all
```

This will install dependencies for both frontend and backend.

### 2. Set Up Environment Variables

#### Backend (`backend/.env`)

Create a `.env` file in the `backend` directory:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/chefhouse
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d
FRONTEND_URL=http://localhost:5173

# Email Configuration (Optional - for sending real emails)
# If not configured, emails will be logged to console
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Optional: Image APIs
UNSPLASH_ACCESS_KEY=your-unsplash-access-key
PEXELS_API_KEY=your-pexels-api-key
CLOUDINARY_CLOUD_NAME=your-cloudinary-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
REDIS_URL=redis://localhost:6379
```

**To get API keys:**
- **Unsplash**: Sign up at https://unsplash.com/developers (free tier: 50 requests/hour)
- **Pexels**: Sign up at https://www.pexels.com/api/ (free tier: 200 requests/hour)
- **Cloudinary**: Sign up at https://cloudinary.com/ (free tier available)

**To configure email (Gmail example):**
1. Enable 2-Step Verification on your Google Account
2. Go to https://myaccount.google.com/apppasswords
3. Create an App Password for "Mail"
4. Use your Gmail address for `SMTP_USER` and the App Password for `SMTP_PASS`
5. If using a different email provider, update `SMTP_HOST` and `SMTP_PORT` accordingly

**Note:** If email is not configured, verification links will be logged to the console (development mode).

#### Frontend (`frontend/.env`)

Create a `.env` file in the `frontend` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Start MongoDB

**Option A: Local MongoDB**
```bash
# macOS (with Homebrew)
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Windows
# Start MongoDB service from Services
```

**Option B: MongoDB Atlas (Cloud)**
- Create a free cluster at https://www.mongodb.com/cloud/atlas
- Get your connection string and update `MONGODB_URI` in `.env`

### 4. Start Development Servers

From the root directory:

```bash
npm run dev
```

This will start both:
- Frontend: http://localhost:5173
- Backend: http://localhost:5000

Or start them separately:

```bash
# Frontend only
npm run dev:frontend

# Backend only
npm run dev:backend
```

## Project Structure

```
chefhouse/
├── frontend/          # React frontend (Vite + TypeScript)
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API services
│   │   └── ...
│   └── package.json
│
├── backend/           # Node.js backend (Express + TypeScript)
│   ├── src/
│   │   ├── models/        # Mongoose models
│   │   ├── routes/        # API routes
│   │   ├── services/      # Business logic
│   │   └── ...
│   └── package.json
│
└── package.json       # Root package.json
```

## Features Implemented

✅ Project structure (MERN stack)
✅ React frontend with Vite + TypeScript
✅ Node.js backend with Express + TypeScript
✅ MongoDB models (User, Restaurant, Post)
✅ Design system (Tailwind CSS with custom colors)
✅ UI components (Button, Card, Input)
✅ Navigation (MainNav, BottomNav)
✅ Card components (RestaurantCard, ChefCard, PostCard)
✅ Pages (Home, Explore, Feed, Login)
✅ Authentication routes (register, login)
✅ Image service (Unsplash/Pexels integration)
✅ Real image integration for MVP

## Next Steps

1. Complete authentication flow (connect frontend to backend)
2. Implement restaurant CRUD operations
3. Build feed with real data
4. Add booking system
5. Implement follow system
6. Add notifications
7. Deploy to production

## Troubleshooting

### MongoDB Connection Error
- Make sure MongoDB is running
- Check `MONGODB_URI` in `.env`
- For Atlas, ensure your IP is whitelisted

### Port Already in Use
- Change `PORT` in backend `.env`
- Update `VITE_API_URL` in frontend `.env` accordingly

### API Key Errors
- Verify API keys are correct in `.env`
- Check API rate limits (Unsplash: 50/hour, Pexels: 200/hour)

## Development Tips

- Use React DevTools for debugging
- Check browser console for frontend errors
- Check terminal for backend errors
- MongoDB Compass for database inspection
- Postman/Thunder Client for API testing

