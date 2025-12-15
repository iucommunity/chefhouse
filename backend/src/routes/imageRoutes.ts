import express from 'express'
import { authenticate } from '../middleware/auth.js'
import imageService from '../services/imageService.js'

const router = express.Router()

// Search Unsplash images
router.get('/unsplash/search', authenticate, async (req, res) => {
  try {
    const { query, count } = req.query
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ message: 'Query parameter is required' })
    }

    const images = await imageService.searchUnsplash(query, parseInt(count as string) || 10)
    res.json({ images })
  } catch (error: any) {
    res.status(500).json({ message: error.message || 'Failed to fetch images' })
  }
})

// Get restaurant images by cuisine
router.get('/restaurant/:cuisine', authenticate, async (req, res) => {
  try {
    const { cuisine } = req.params
    const { type } = req.query

    const images = await imageService.getRestaurantImages(
      cuisine,
      (type as 'food' | 'ambiance') || 'food'
    )
    res.json({ images })
  } catch (error: any) {
    res.status(500).json({ message: error.message || 'Failed to fetch restaurant images' })
  }
})

// Get chef portraits
router.get('/chef/portrait', authenticate, async (req, res) => {
  try {
    const images = await imageService.getChefPortrait()
    res.json({ images })
  } catch (error: any) {
    res.status(500).json({ message: error.message || 'Failed to fetch chef portraits' })
  }
})

export default router

