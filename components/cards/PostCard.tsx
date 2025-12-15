import Card from '@/components/ui/Card'
import { Post } from '@/types'
import Link from 'next/link'
import { getTimeAgo } from '@/lib/utils'

interface PostCardProps {
  post: Post
}

export default function PostCard({ post }: PostCardProps) {
  const createdAt = new Date(post.createdAt)
  const timeAgo = getTimeAgo(createdAt)
  
  return (
    <Card className="p-6">
      <div className="flex items-start gap-4 mb-4">
        <Link href={`/chef/${post.chef.id}`}>
          <div className="w-12 h-12 rounded-full bg-base-lightgray flex-shrink-0" />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link href={`/chef/${post.chef.id}`}>
              <span className="font-semibold text-base-charcoal hover:text-accent-olive transition-colors">
                {post.chef.name}
              </span>
            </Link>
            {post.chef.verified && (
              <span className="text-accent-olive">✓</span>
            )}
            <span className="text-base-slate text-sm">·</span>
            <span className="text-base-slate text-sm">{timeAgo}</span>
          </div>
        </div>
      </div>
      
      <p className="text-base text-base-charcoal mb-4 leading-relaxed whitespace-pre-wrap">
        {post.content}
      </p>
      
      {post.images && post.images.length > 0 && (
        <div className="mb-4 rounded-lg overflow-hidden">
          <div className="aspect-video bg-base-lightgray" />
        </div>
      )}
      
      <div className="flex items-center gap-6 text-sm text-base-slate">
        <button className="hover:text-accent-olive transition-colors">
          ♡ {post.likes}
        </button>
        <button className="hover:text-accent-olive transition-colors">
          💬 {post.comments.length}
        </button>
      </div>
    </Card>
  )
}

