import Link from 'next/link'
import Button from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="font-serif text-6xl font-bold text-base-charcoal mb-4">404</h1>
        <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
          Page Not Found
        </h2>
        <p className="text-base-slate mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link href="/">
          <Button variant="primary">Go Home</Button>
        </Link>
      </div>
    </div>
  )
}

