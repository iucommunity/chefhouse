# Firebase Setup Guide for ChefHouse

This guide will help you set up Firebase for ChefHouse, which now uses Firebase Authentication, Firestore, and Cloud Functions instead of a traditional backend.

## Prerequisites

- Node.js 20+ (LTS)
- Firebase account (free tier is sufficient)
- Git

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add project"
3. Enter project name: `chefhouse` (or your preferred name)
4. Disable Google Analytics (optional)
5. Click "Create project"

## Step 2: Enable Firebase Services

### Authentication

1. In Firebase Console, go to **Authentication** > **Sign-in method**
2. Enable **Email/Password** provider
3. Click "Save"

### Firestore Database

1. Go to **Firestore Database**
2. Click "Create database"
3. Start in **production mode** (we'll set up security rules later)
4. Choose your preferred location
5. Click "Enable"

### Cloud Functions

1. Go to **Functions**
2. Click "Get started" if prompted
3. Follow the setup instructions (requires Firebase CLI)

### Storage (Optional, for images)

1. Go to **Storage**
2. Click "Get started"
3. Start in **production mode**
4. Choose your preferred location

## Step 3: Install Firebase CLI

```bash
npm install -g firebase-tools
```

Login to Firebase:

```bash
firebase login
```

## Step 4: Initialize Firebase in Your Project

From the project root:

```bash
firebase init
```

Select:
- ✅ Firestore
- ✅ Functions
- ✅ Storage (optional)
- ✅ Hosting (optional)

When prompted:
- Use existing project: Select your Firebase project
- Firestore rules: Use default `firestore.rules`
- Firestore indexes: Use default `firestore.indexes.json`
- Functions language: TypeScript
- ESLint: Yes
- Install dependencies: Yes

## Step 5: Get Firebase Configuration

1. In Firebase Console, go to **Project Settings** (gear icon)
2. Scroll down to "Your apps"
3. Click the web icon (`</>`) to add a web app
4. Register app with nickname: `chefhouse-web`
5. Copy the Firebase configuration object

## Step 6: Set Up Environment Variables

### Frontend (`.env` in `frontend/` directory)

Create `frontend/.env`:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

Replace the values with your actual Firebase config values.

### Functions (for email sending)

Create `functions/.env` (or use Firebase Functions config):

```bash
firebase functions:config:set smtp.host="smtp.gmail.com"
firebase functions:config:set smtp.port="587"
firebase functions:config:set smtp.secure="false"
firebase functions:config:set smtp.user="your-email@gmail.com"
firebase functions:config:set smtp.pass="your-app-password"
```

Or create `functions/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Note:** For Gmail, you need to create an [App Password](https://support.google.com/accounts/answer/185833).

## Step 7: Install Dependencies

From the project root:

```bash
npm run install:all
```

This installs dependencies for:
- Frontend
- Functions

## Step 8: Set Up Firestore Security Rules

Edit `firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Chef Profiles
    match /chefProfiles/{profileId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == profileId;
    }
    
    // Fan Profiles
    match /fanProfiles/{profileId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == profileId;
    }
    
    // Posts
    match /posts/{postId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && 
        resource.data.authorId == request.auth.uid;
    }
    
    // Experiences
    match /experiences/{experienceId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && 
        resource.data.chefId == request.auth.uid;
    }
    
    // Add more rules as needed
  }
}
```

Deploy rules:

```bash
firebase deploy --only firestore:rules
```

## Step 9: Deploy Cloud Functions

Build and deploy functions:

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

## Step 10: Run Development Server

### Frontend Only

```bash
npm run dev
```

This starts the frontend on `http://localhost:5173`

### With Firebase Emulators (Recommended for Development)

```bash
firebase emulators:start
```

This starts:
- Firestore Emulator
- Functions Emulator
- Auth Emulator (if configured)

Then run the frontend:

```bash
npm run dev:frontend
```

## Step 11: Test Authentication

1. Navigate to `http://localhost:5173`
2. Click "Get started"
3. Select your role (Chef or Food Lover)
4. Sign up with your email
5. Check your email for verification link (or check console if using emulators)

## Troubleshooting

### Functions not deploying

- Make sure you're logged in: `firebase login`
- Check that functions are built: `cd functions && npm run build`
- Check Firebase Console for deployment errors

### Authentication not working

- Verify Firebase config in `frontend/.env`
- Check browser console for errors
- Verify Authentication is enabled in Firebase Console

### Email not sending

- Check SMTP configuration in `functions/.env`
- For Gmail, ensure you're using an App Password, not your regular password
- Check Functions logs: `firebase functions:log`

### Firestore permission errors

- Review and deploy security rules: `firebase deploy --only firestore:rules`
- Check that user is authenticated before accessing Firestore

## Production Deployment

### Deploy Frontend

```bash
cd frontend
npm run build
firebase deploy --only hosting
```

### Deploy Functions

```bash
firebase deploy --only functions
```

### Deploy Firestore Rules

```bash
firebase deploy --only firestore:rules
```

## Additional Resources

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Cloud Functions Documentation](https://firebase.google.com/docs/functions)
- [Firebase Authentication](https://firebase.google.com/docs/auth)

