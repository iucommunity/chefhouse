import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'

export interface AuthRequest extends Request {
  user?: any
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      res.status(401).json({ message: 'Authentication required' })
      return
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as { id: string }
    const user = await User.findById(decoded.id)

    if (!user) {
      res.status(401).json({ message: 'User not found' })
      return
    }

    if (user.status !== 'active') {
      res.status(403).json({ message: 'Account is not active' })
      return
    }

    req.user = user
    next()
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' })
  }
}

