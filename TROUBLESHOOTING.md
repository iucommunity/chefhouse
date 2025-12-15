# Troubleshooting "Internal" Error

## Common Causes

### 1. Functions Not Running (Most Common)

**Symptom**: "internal" error when calling any function

**Solution**: Make sure Firebase Emulators are running:

```bash
firebase emulators:start
```

You should see output like:
```
✔  functions[us-central1-register]: http function initialized
✔  functions[us-central1-sendMagicLinkEmail]: http function initialized
...
✔  All emulators ready!
```

### 2. Frontend Not Connected to Emulators

**Check**: Open browser console and look for:
- "✅ Connected to Firebase Emulators" message
- Any connection errors

**Solution**: Make sure `frontend/src/config/firebase.ts` has emulator connection code and `import.meta.env.DEV` is true.

### 3. Function Code Errors

**Check**: Look at the emulator terminal output for error messages

**Common Issues**:
- Missing environment variables
- Firestore connection issues
- Email service errors

**Solution**: Check the function logs in the emulator terminal

### 4. Firestore Rules (Not Usually the Issue)

**Note**: Cloud Functions use Admin SDK and **bypass Firestore rules**. However, if you're accessing Firestore from the client, rules matter.

**Current Rules**: The rules allow all access until 2026-01-14 for development.

**To Check**: Try accessing Firestore directly from the client to see if rules are blocking.

## Debugging Steps

### Step 1: Verify Emulators Are Running

```bash
# Terminal 1
firebase emulators:start

# Should see:
# ✔  All emulators ready!
# View Emulator UI at http://localhost:4000
```

### Step 2: Check Browser Console

Open browser DevTools (F12) and check:
1. Console tab for errors
2. Network tab for failed requests
3. Look for "internal" error details

### Step 3: Check Function Logs

In the emulator terminal, look for:
- Function invocation logs
- Error messages
- Stack traces

### Step 4: Test Function Directly

You can test functions using the Emulator UI:
1. Go to http://localhost:4000
2. Click "Functions" tab
3. Try calling a function manually

### Step 5: Check Environment Variables

Make sure `func/.env` exists (for email service):
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FRONTEND_URL=http://localhost:5173
```

## Quick Fix Checklist

- [ ] Emulators are running (`firebase emulators:start`)
- [ ] Frontend is running (`npm run dev:frontend`)
- [ ] Browser console shows "✅ Connected to Firebase Emulators"
- [ ] Functions are built (`cd func && npm run build`)
- [ ] No errors in emulator terminal
- [ ] Firestore rules allow access (for client-side operations)

## Still Getting Errors?

1. **Check the exact error message** in browser console
2. **Check emulator logs** for detailed error information
3. **Try calling function directly** from Emulator UI
4. **Verify function code** doesn't have syntax errors
5. **Check that all dependencies are installed** (`cd func && npm install`)

## Common Error Messages

### "Functions not found"
- Functions aren't deployed or emulators aren't running
- Solution: Start emulators

### "Permission denied"
- Firestore rules blocking access (client-side only)
- Solution: Check firestore.rules

### "Internal error"
- Unhandled exception in function code
- Solution: Check emulator logs for details

### "Network error"
- Frontend not connected to emulators
- Solution: Check firebase.ts emulator connection

