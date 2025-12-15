# Setup Guide

## ⚠️ Migration Notice

**ChefHouse now uses Firebase instead of a traditional Node.js/Express backend.**

This project has been migrated to use:
- **Firebase Authentication** for user authentication
- **Firestore** for database
- **Cloud Functions** for server-side logic

For detailed Firebase setup instructions, see **[FIREBASE_SETUP.md](./FIREBASE_SETUP.md)**

## Quick Start

### 1. Install Dependencies

From the root directory:

```bash
npm run install:all
```

This will install dependencies for frontend and Firebase Functions.

### 2. Set Up Firebase

Follow the instructions in **[FIREBASE_SETUP.md](./FIREBASE_SETUP.md)** to:
- Create a Firebase project
- Configure Firebase services
- Set up environment variables
- Deploy Cloud Functions

### 3. Set Up Environment Variables

#### Frontend (`frontend/.env`)

Create a `.env` file in the `frontend` directory:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

#### Functions (`functions/.env`)

Create a `.env` file in the `functions` directory for email configuration:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**To configure email (Gmail example):**
1. Enable 2-Step Verification on your Google Account
2. Go to https://myaccount.google.com/apppasswords
3. Create an App Password for "Mail"
4. Use your Gmail address for `SMTP_USER` and the App Password for `SMTP_PASS`
5. If using a different email provider, update `SMTP_HOST` and `SMTP_PORT` accordingly

**Note:** If email is not configured, verification links will be logged to the console (development mode).

### 4. Initialize and Deploy Firebase

See **[FIREBASE_SETUP.md](./FIREBASE_SETUP.md)** for detailed instructions.

Quick steps:
```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Initialize (if not already done)
firebase init

# Deploy functions
firebase deploy --only functions

# Deploy Firestore rules
firebase deploy --only firestore:rules
```

### 5. Start Development Server

From the root directory:

```bash
npm run dev
```

This starts the frontend on http://localhost:5173

For local development with Firebase emulators:

```bash
# Start Firebase emulators
firebase emulators:start

# In another terminal, start frontend
npm run dev:frontend
```

## Project Structure

```
chefhouse/
├── frontend/          # React frontend (Vite + TypeScript)
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # Firebase services
│   │   ├── config/        # Firebase config
│   │   └── ...
│   └── package.json
│
├── functions/        # Firebase Cloud Functions
│   ├── src/
│   │   ├── index.ts      # Function definitions
│   │   └── services/     # Email service
│   └── package.json
│
├── firebase.json      # Firebase configuration
├── firestore.rules    # Firestore security rules
└── package.json       # Root package.json
```

## Features Implemented

✅ Firebase Authentication (magic link, email verification)
✅ Firestore database integration
✅ Cloud Functions for server-side logic
✅ React frontend with Vite + TypeScript
✅ Design system (Tailwind CSS with custom colors)
✅ UI components (Button, Card, Input)
✅ Navigation (MainNav, BottomNav)
✅ Card components (RestaurantCard, ChefCard, PostCard)
✅ Pages (Home, Explore, Feed, Login, Auth flows)
✅ Role-based authentication (Chef/Fan)
✅ Email verification and magic link login

## Next Steps

1. Complete Firestore data models and collections
2. Implement restaurant CRUD operations
3. Build feed with real Firestore data
4. Add experience booking system
5. Implement follow system
6. Add notifications
7. Deploy to Firebase Hosting

## Troubleshooting

### Firebase Connection Error
- Verify Firebase config in `frontend/.env`
- Check that Firebase project is properly initialized
- Ensure Authentication is enabled in Firebase Console

### Functions Not Working
- Check Functions logs: `firebase functions:log`
- Verify functions are deployed: `firebase deploy --only functions`
- Check `functions/.env` for email configuration

### Authentication Errors
- Verify Authentication is enabled in Firebase Console
- Check browser console for detailed error messages
- Ensure Firestore rules are deployed

### Email Not Sending
- Verify SMTP configuration in `functions/.env`
- For Gmail, ensure you're using an App Password
- Check Functions logs for email errors

## Development Tips

- Use React DevTools for debugging
- Check browser console for frontend errors
- Use Firebase Console for database inspection
- Use Firebase Emulator Suite for local development
- Check Functions logs: `firebase functions:log`

