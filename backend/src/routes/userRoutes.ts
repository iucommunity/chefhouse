import express from 'express'
import { authenticate, AuthRequest } from '../middleware/auth.js'

const router = express.Router()

// Get current user
router.get('/me', authenticate, async (req: AuthRequest, res) => {
  res.json({ user: req.user })
})

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  // Implementation
  res.json({ message: 'Get user by ID' })
})

export default router

