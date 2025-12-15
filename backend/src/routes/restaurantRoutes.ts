import express from 'express'
import { authenticate } from '../middleware/auth.js'

const router = express.Router()

// Get all restaurants
router.get('/', authenticate, async (req, res) => {
  // Implementation
  res.json({ message: 'Get restaurants' })
})

// Get restaurant by ID
router.get('/:id', authenticate, async (req, res) => {
  // Implementation
  res.json({ message: 'Get restaurant by ID' })
})

export default router

