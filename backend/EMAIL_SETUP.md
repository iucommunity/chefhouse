# Email Setup Guide

ChefHouse can send real emails to user inboxes, even in development mode!

## Quick Setup (Gmail)

### Step 1: Enable 2-Step Verification
1. Go to your Google Account: https://myaccount.google.com/
2. Navigate to **Security** → **2-Step Verification**
3. Enable 2-Step Verification if not already enabled

### Step 2: Create App Password
1. Go to: https://myaccount.google.com/apppasswords
2. Select **Mail** as the app
3. Select **Other (Custom name)** as the device
4. Enter "ChefHouse Development" as the name
5. Click **Generate**
6. Copy the 16-character password (you'll use this in `.env`)

### Step 3: Configure `.env` File

Add these to your `backend/.env` file:

```env
# Email Configuration (Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-character-app-password
FRONTEND_URL=http://localhost:5173
```

**Important:** 
- Use your full Gmail address for `SMTP_USER`
- Use the 16-character App Password (not your regular password) for `SMTP_PASS`
- Remove spaces from the App Password if any

### Step 4: Restart Backend

Restart your backend server for changes to take effect:

```bash
npm run dev:backend
```

You should see:
```
✅ Email service configured - emails will be sent to inbox
```

## Testing

1. Try signing up with your email
2. Check your inbox (and spam folder) for the verification email
3. Click the link to verify your account

## Other Email Providers

### Outlook/Hotmail
```env
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@outlook.com
SMTP_PASS=your-password
```

### Yahoo
```env
SMTP_HOST=smtp.mail.yahoo.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@yahoo.com
SMTP_PASS=your-app-password
```

### Custom SMTP Server
```env
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@domain.com
SMTP_PASS=your-password
```

## Fallback Mode

If email is **not configured**, the system will:
- Log verification links to the console
- Show a helpful message with the link
- Still work perfectly for development

## Production Recommendations

For production, consider using:
- **SendGrid** - Reliable, good free tier
- **AWS SES** - Cost-effective, scalable
- **Mailgun** - Developer-friendly
- **Postmark** - Great deliverability

These services provide better deliverability and analytics than SMTP.

## Troubleshooting

### "Invalid login" error
- Make sure you're using an App Password (not your regular password) for Gmail
- Verify 2-Step Verification is enabled
- Check that the App Password doesn't have spaces

### Emails not arriving
- Check spam/junk folder
- Verify SMTP credentials are correct
- Check backend console for error messages
- Some email providers block automated emails - try a different provider

### Still seeing console logs
- Make sure `.env` file is in the `backend/` directory
- Restart the backend server after changing `.env`
- Check that all SMTP variables are set correctly

