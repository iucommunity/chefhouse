import express from 'express'
import { body, validationResult } from 'express-validator'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import User from '../models/User.js'
import emailService from '../services/emailService.js'

const router = express.Router()

// Register (Magic Link Flow - No Password Required)
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('name').notEmpty().trim(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, name, role = 'user', cookingLocation, yearsExperience, purpose } = req.body

      // Check if user exists
      const existingUser = await User.findOne({ email })

      if (existingUser) {
        return res.status(400).json({ message: 'User already exists. Please sign in instead.' })
      }

      // Generate username from email
      const username = email.split('@')[0] + Math.floor(Math.random() * 1000)

      // Generate verification token
      const verificationToken = crypto.randomBytes(32).toString('hex')

      // Create user (no password for magic link flow)
      const user = await User.create({
        email,
        username,
        name,
        role: role === 'chef' ? 'chef' : 'user',
        emailVerificationToken: verificationToken,
        emailVerified: false,
      })

      // Send verification email
      await emailService.sendVerificationEmail(email, verificationToken)

      res.status(201).json({
        message: 'Verification email sent',
        email: user.email,
      })
    } catch (error: any) {
      if (error.code === 11000) {
        return res.status(400).json({ message: 'User already exists' })
      }
      res.status(500).json({ message: error.message || 'Registration failed' })
    }
  }
)

// Magic Link Login (Send Link)
router.post(
  '/magic-link',
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req, res) => {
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

      res.json({ 
        message: 'Login link sent to your email',
        email 
      })
    } catch (error: any) {
      res.status(500).json({ message: error.message || 'Failed to send magic link' })
    }
  }
)

// Verify Magic Link Token
router.post(
  '/verify-magic-link',
  [
    body('token').notEmpty(),
  ],
  async (req, res) => {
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

      // Generate JWT token
      const jwtToken = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      )

      res.json({
        token: jwtToken,
        user: {
          id: user._id,
          email: user.email,
          username: user.username,
          name: user.name,
          role: user.role,
          emailVerified: user.emailVerified,
        },
      })
    } catch (error: any) {
      res.status(500).json({ message: error.message || 'Verification failed' })
    }
  }
)

// Verify Email Token
router.post(
  '/verify-email',
  [
    body('token').notEmpty(),
  ],
  async (req, res) => {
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
      await user.save()

      // Generate JWT token
      const jwtToken = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      )

      res.json({
        token: jwtToken,
        user: {
          id: user._id,
          email: user.email,
          username: user.username,
          name: user.name,
          role: user.role,
          emailVerified: user.emailVerified,
        },
      })
    } catch (error: any) {
      res.status(500).json({ message: error.message || 'Verification failed' })
    }
  }
)

// Resend Verification Email
router.post(
  '/resend-verification',
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req, res) => {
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

      res.json({ message: 'Verification email sent' })
    } catch (error: any) {
      res.status(500).json({ message: error.message || 'Failed to resend verification' })
    }
  }
)

// Legacy password login (for backward compatibility)
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, password } = req.body

      const user = await User.findOne({ email }).select('+password')

      if (!user || !user.password || !(await user.comparePassword(password))) {
        return res.status(401).json({ message: 'Invalid credentials' })
      }

      const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      )

      res.json({
        token,
        user: {
          id: user._id,
          email: user.email,
          username: user.username,
          name: user.name,
          role: user.role,
        },
      })
    } catch (error: any) {
      res.status(500).json({ message: error.message || 'Login failed' })
    }
  }
)

export default router

