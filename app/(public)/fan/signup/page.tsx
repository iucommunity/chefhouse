import Link from 'next/link'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'

export default function FanSignupPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-8">
        <h1 className="font-serif text-3xl font-bold text-base-charcoal mb-2">
          Join as a Fan
        </h1>
        <p className="text-base-slate mb-8">
          Connect with chefs, learn new techniques, and join exclusive experiences
        </p>
        
        <form className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-base-charcoal mb-2">
              Full Name
            </label>
            <input
              type="text"
              id="name"
              className="w-full px-4 py-2 border border-base-lightgray rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-olive focus:border-transparent"
              placeholder="Your name"
            />
          </div>
          
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-base-charcoal mb-2">
              Email
            </label>
            <input
              type="email"
              id="email"
              className="w-full px-4 py-2 border border-base-lightgray rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-olive focus:border-transparent"
              placeholder="you@example.com"
            />
          </div>
          
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-base-charcoal mb-2">
              Password
            </label>
            <input
              type="password"
              id="password"
              className="w-full px-4 py-2 border border-base-lightgray rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-olive focus:border-transparent"
              placeholder="••••••••"
            />
          </div>
          
          <Button variant="primary" size="lg" className="w-full">
            Create Fan Account
          </Button>
        </form>
        
        <div className="mt-6 text-center text-sm text-base-slate">
          Already have an account?{' '}
          <Link href="/login" className="text-accent-olive hover:underline">
            Sign In
          </Link>
        </div>
      </Card>
    </div>
  )
}

