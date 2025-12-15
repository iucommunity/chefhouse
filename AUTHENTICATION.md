# Authentication Flow Documentation

## Overview

ChefHouse uses a **magic link authentication system** - no passwords required! This creates a calm, professional experience that aligns with the chef-first philosophy.

## User Flow

### 1. Role Selection (`/auth/role`)
- **Entry point** for new users
- Two options: "I am a Chef" or "I am a Food Lover"
- Clean, professional design with large touch targets
- No pressure, no gamification

### 2. Authentication Choice (`/auth/chef` or `/auth/fan`)
- Simple email-based authentication
- Future: Google/Apple sign-in (commented out)
- Emphasizes trust: "We never sell your data"

### 3. Signup Forms

#### Chef Signup (`/auth/chef/signup`)
- **Required**: Full name, Email
- **Optional**: Cooking location, Years of experience
- Message: "You can complete your profile later"

#### Fan Signup (`/auth/fan/signup`)
- **Required**: Full name, Email
- **Optional**: Purpose (Learn/Support/Discover)
- Minimal friction

### 4. Email Verification (`/auth/verify`)
- Shows email address
- "Check your inbox" message
- Resend link with cooldown (60 seconds)
- Calm, non-intimidating copy

### 5. Welcome Screens (`/auth/welcome`)
- **Chef**: "Welcome to your kitchen" with option to add first story
- **Fan**: "You're at the table" with explore button
- Both have "Do this later" option

### 6. Login (`/login`)
- Magic link only (no password field)
- "Send me a secure link" button
- Link to signup for new users

## Backend API Endpoints

### POST `/api/auth/register`
Register a new user (magic link flow)
```json
{
  "email": "chef@example.com",
  "name": "John Doe",
  "role": "chef", // or "user" for fans
  "cookingLocation": "restaurant", // optional
  "yearsExperience": "5-10" // optional
}
```
**Response**: Sends verification email, returns success message

### POST `/api/auth/magic-link`
Request a magic link for login
```json
{
  "email": "chef@example.com"
}
```
**Response**: Sends magic link email

### POST `/api/auth/verify-magic-link`
Verify magic link token and login
```json
{
  "token": "abc123..."
}
```
**Response**: Returns JWT token and user data

### POST `/api/auth/verify-email`
Verify email verification token
```json
{
  "token": "xyz789..."
}
```
**Response**: Returns JWT token and user data

### POST `/api/auth/resend-verification`
Resend verification email
```json
{
  "email": "chef@example.com"
}
```

## Frontend Routes

- `/auth/role` - Role selection
- `/auth/chef` - Chef auth choice
- `/auth/fan` - Fan auth choice
- `/auth/chef/signup` - Chef signup form
- `/auth/fan/signup` - Fan signup form
- `/auth/verify` - Email verification screen
- `/auth/verify-email?token=...` - Email verification callback
- `/auth/magic-link?token=...` - Magic link callback
- `/auth/welcome` - Welcome screen
- `/login` - Login page

## Email Service (MVP)

Currently, emails are **logged to console** for development. The email service is set up in `backend/src/services/emailService.ts`.

**To integrate real email sending:**
1. Install Nodemailer or configure SendGrid
2. Update `emailService.sendEmail()` method
3. Add email service credentials to `.env`

**Example with Nodemailer:**
```typescript
import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

await transporter.sendMail(options)
```

## Testing the Flow

### 1. Start Development Servers
```bash
npm run dev
```

### 2. Test Signup Flow
1. Navigate to `http://localhost:5173/auth/role`
2. Click "I am a Chef" or "I am a Food Lover"
3. Click "Continue with Email"
4. Fill out signup form
5. Check console for verification email URL
6. Click the verification link
7. Should redirect to welcome screen

### 3. Test Login Flow
1. Navigate to `http://localhost:5173/login`
2. Enter email
3. Click "Send me a secure link"
4. Check console for magic link URL
5. Click the magic link
6. Should be logged in and redirected

### 4. Check Console Logs
All email links are logged to the backend console:
```
📧 Verification Email: { to: '...', url: '...' }
📧 Magic Link Email: { to: '...', url: '...' }
```

## Security Features

- ✅ Magic links expire in 15 minutes
- ✅ Verification tokens are cryptographically secure
- ✅ Email verification required before full access
- ✅ No password storage (passwordless)
- ✅ JWT tokens for session management
- ✅ Token refresh mechanism

## Design Principles Applied

- ✅ **Calm & Professional**: No bright colors, no gamification
- ✅ **Chef-First**: Professional space, not social media
- ✅ **Minimal Friction**: Only required fields
- ✅ **Respectful Pacing**: "You can do this later"
- ✅ **Large Touch Targets**: Mobile-first design
- ✅ **Trust Forward**: Clear privacy messaging

## Next Steps

1. **Integrate Real Email Service**: Replace console logging with actual email sending
2. **Add Social Auth**: Implement Google/Apple sign-in (optional)
3. **Profile Completion**: Soft reminders for incomplete profiles
4. **Password Option**: Add optional password for users who prefer it
5. **Two-Factor Auth**: For enhanced security (future)

## Notes

- Magic links are stored in database with expiration
- Verification tokens are one-time use
- User model supports both password and passwordless flows
- All authentication is JWT-based
- Frontend stores token in localStorage (consider httpOnly cookies for production)

