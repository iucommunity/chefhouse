'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'

interface CommentFormProps {
  onSubmit: (content: string) => void
  placeholder?: string
}

export default function CommentForm({ onSubmit, placeholder = 'Add a comment...' }: CommentFormProps) {
  const [content, setContent] = useState('')
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (content.trim()) {
      onSubmit(content)
      setContent('')
    }
  }
  
  return (
    <form onSubmit={handleSubmit} className="flex gap-3">
      <input
        type="text"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        className="flex-1 px-4 py-2 border border-base-lightgray rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-olive focus:border-transparent"
      />
      <Button type="submit" size="sm" disabled={!content.trim()}>
        Post
      </Button>
    </form>
  )
}

