import Link from 'next/link'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-8">
        <h1 className="font-serif text-3xl font-bold text-base-charcoal mb-2">
          Welcome Back
        </h1>
        <p className="text-base-slate mb-8">
          Sign in to your ChefHouse account
        </p>
        
        <form className="space-y-4">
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
            Sign In
          </Button>
        </form>
        
        <div className="mt-6 text-center text-sm text-base-slate">
          Don't have an account?{' '}
          <Link href="/chef/signup" className="text-accent-olive hover:underline">
            Join as Chef
          </Link>
          {' or '}
          <Link href="/fan/signup" className="text-accent-olive hover:underline">
            Join as Fan
          </Link>
        </div>
      </Card>
    </div>
  )
}

