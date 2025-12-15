import express from 'express'
import { authenticate } from '../middleware/auth.js'

const router = express.Router()

// Get all posts (feed)
router.get('/', authenticate, async (req, res) => {
  // Implementation
  res.json({ message: 'Get posts' })
})

// Get post by ID
router.get('/:id', authenticate, async (req, res) => {
  // Implementation
  res.json({ message: 'Get post by ID' })
})

export default router

