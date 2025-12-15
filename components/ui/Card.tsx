import { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
  hover?: boolean
}

export default function Card({ children, className = '', hover = false }: CardProps) {
  return (
    <div
      className={`
        bg-white rounded-lg border border-base-lightgray
        ${hover ? 'transition-all duration-300 hover:shadow-lg hover:border-accent-olive/20' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  )
}

