import type { Metadata } from 'next'
import './globals.css'
import MainNav from '@/components/navigation/MainNav'
import BottomNav from '@/components/navigation/BottomNav'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'ChefHouse - Built for Chefs, Not Influencers',
  description: 'A chef-first social & monetization platform where chefs build identity, community, and income through live experiences.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen pb-16 md:pb-0">
          <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-base-lightgray">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-16">
                <Link href="/" className="flex items-center gap-2">
                  <span className="font-serif text-2xl font-bold text-base-charcoal">
                    ChefHouse
                  </span>
                </Link>
                <MainNav />
                <div className="hidden md:flex items-center gap-4">
                  <Link href="/login">
                    <button className="text-base-slate hover:text-base-charcoal transition-colors">
                      Sign In
                    </button>
                  </Link>
                  <Link href="/chef/signup">
                    <button className="px-4 py-2 bg-accent-olive text-white rounded hover:bg-accent-olive/90 transition-colors">
                      Join as Chef
                    </button>
                  </Link>
                </div>
              </div>
            </div>
          </header>
          <main>{children}</main>
          <BottomNav />
        </div>
      </body>
    </html>
  )
}

