import { HTMLAttributes, ReactNode } from 'react'
import { motion } from 'framer-motion'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  hover?: boolean
  glass?: boolean
}

export default function Card({ children, hover = false, glass = false, className = '', ...props }: CardProps) {
  const baseClasses = 'rounded-xl p-6 transition-all duration-200'
  const bgClass = glass ? 'glass' : 'bg-white'
  const shadowClass = glass ? 'shadow-medium' : 'shadow-soft'
  const hoverClass = hover ? 'hover:shadow-medium hover:scale-[1.02] cursor-pointer' : ''
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`${baseClasses} ${bgClass} ${shadowClass} ${hoverClass} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  )
}

