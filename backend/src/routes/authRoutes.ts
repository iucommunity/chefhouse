import express, { Request, Response } from 'express'
import { body, validationResult } from 'express-validator'
import jwt, { SignOptions } from 'jsonwebtoken'
import crypto from 'crypto'
import { User, ChefProfile, FanProfile } from '../models/index.js'
import emailService from '../services/emailService.js'

const router = express.Router()

// Register (Magic Link Flow - No Password Required)
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('name').notEmpty().trim(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, name, role = 'fan', cookingLocation, yearsExperience, purpose } = req.body

      // Check if user exists
      const existingUser = await User.findOne({ email })

      if (existingUser) {
        return res.status(400).json({ message: 'User already exists. Please sign in instead.' })
      }

      // Generate verification token
      const verificationToken = crypto.randomBytes(32).toString('hex')

      // Create user (auth + identity root only)
      const user = await User.create({
        email,
        role: role === 'chef' ? 'chef' : 'fan',
        emailVerificationToken: verificationToken,
        emailVerified: false,
        status: 'active',
        authProvider: 'email',
        onboardingCompleted: false,
      })

      // Create profile based on role
      if (role === 'chef') {
        await ChefProfile.create({
          userId: user._id,
          fullName: name,
          experienceLevel: yearsExperience,
          primaryLocation: cookingLocation ? {
            city: cookingLocation,
            country: '', // Can be updated later
          } : undefined,
          cookingStyles: [],
          verified: false,
        })
      } else {
        await FanProfile.create({
          userId: user._id,
          fullName: name,
          preferences: purpose ? [purpose] : [],
        })
      }

      // Send verification email
      await emailService.sendVerificationEmail(email, verificationToken)

      return res.status(201).json({
        message: 'Verification email sent',
        email: user.email,
        role: user.role,
      })
    } catch (error: any) {
      if (error.code === 11000) {
        return res.status(400).json({ message: 'User already exists' })
      }
      return res.status(500).json({ message: error.message || 'Registration failed' })
    }
  }
)

// Magic Link Login (Send Link)
router.post(
  '/magic-link',
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email } = req.body

      const user = await User.findOne({ email })

      if (!user) {
        // Don't reveal if user exists for security
        return res.json({ 
          message: 'If an account exists, a login link has been sent',
          email 
        })
      }

      // Generate magic link token
      const magicLinkToken = crypto.randomBytes(32).toString('hex')
      const magicLinkExpires = new Date(Date.now() + 15 * 60 * 1000) // 15 minutes

      user.magicLinkToken = magicLinkToken
      user.magicLinkExpires = magicLinkExpires
      await user.save()

      // Send magic link email
      await emailService.sendMagicLink(email, magicLinkToken)

      return res.json({ 
        message: 'Login link sent to your email',
        email 
      })
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to send magic link' })
    }
  }
)

// Verify Magic Link Token
router.post(
  '/verify-magic-link',
  [
    body('token').notEmpty(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { token } = req.body

      const user = await User.findOne({
        magicLinkToken: token,
        magicLinkExpires: { $gt: new Date() },
      })

      if (!user) {
        return res.status(401).json({ message: 'Invalid or expired link' })
      }

      // Clear magic link token
      user.magicLinkToken = undefined
      user.magicLinkExpires = undefined
      await user.save()

      // Update last login
      user.lastLoginAt = new Date()
      await user.save()

      // Generate JWT token
      const jwtSecret = process.env.JWT_SECRET || 'secret'
      const jwtToken = jwt.sign(
        { id: user._id.toString() },
        jwtSecret,
        { expiresIn: process.env.JWT_EXPIRE || '7d' } as SignOptions
      )

      return res.json({
        token: jwtToken,
        user: {
          id: user._id,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          status: user.status,
        },
      })
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Verification failed' })
    }
  }
)

// Verify Email Token
router.post(
  '/verify-email',
  [
    body('token').notEmpty(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { token } = req.body

      const user = await User.findOne({
        emailVerificationToken: token,
      })

      if (!user) {
        return res.status(401).json({ message: 'Invalid verification token' })
      }

      // Mark email as verified
      user.emailVerified = true
      user.emailVerificationToken = undefined
      user.lastLoginAt = new Date()
      await user.save()

      // Generate JWT token
      const jwtSecret = process.env.JWT_SECRET || 'secret'
      const jwtToken = jwt.sign(
        { id: user._id.toString() },
        jwtSecret,
        { expiresIn: process.env.JWT_EXPIRE || '7d' } as SignOptions
      )

      return res.json({
        token: jwtToken,
        user: {
          id: user._id,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          status: user.status,
        },
      })
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Verification failed' })
    }
  }
)

// Resend Verification Email
router.post(
  '/resend-verification',
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email } = req.body

      const user = await User.findOne({ email })

      if (!user) {
        return res.status(404).json({ message: 'User not found' })
      }

      if (user.emailVerified) {
        return res.json({ message: 'Email already verified' })
      }

      // Generate new verification token
      const verificationToken = crypto.randomBytes(32).toString('hex')
      user.emailVerificationToken = verificationToken
      await user.save()

      // Send verification email
      await emailService.sendVerificationEmail(email, verificationToken)

      return res.json({ message: 'Verification email sent' })
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to resend verification' })
    }
  }
)

// Legacy password login - DEPRECATED (use magic link instead)
// Kept for backward compatibility but password auth is no longer supported
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      // Redirect to magic link flow
      return res.status(400).json({ 
        message: 'Password login is no longer supported. Please use magic link authentication.',
        useMagicLink: true
      })
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Login failed' })
    }
  }
)

export default router

