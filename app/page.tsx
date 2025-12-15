import Link from 'next/link'
import Button from '@/components/ui/Button'
import ChefCard from '@/components/cards/ChefCard'
import { dummyChefs } from '@/lib/data'

export default function HomePage() {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-base-charcoal to-base-slate text-white py-20 md:py-32 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="font-serif text-4xl md:text-6xl font-bold mb-6 text-balance">
            Built for Chefs,<br />Not Influencers
          </h1>
          <p className="text-xl md:text-2xl text-white/90 mb-8 max-w-2xl mx-auto text-balance">
            A chef-first social & monetization platform where chefs build identity, 
            community, and income through live experiences and storytelling.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/chef/signup">
              <Button variant="primary" size="lg" className="w-full sm:w-auto">
                Join as Chef
              </Button>
            </Link>
            <Link href="/fan/signup">
              <Button variant="outline" size="lg" className="w-full sm:w-auto bg-transparent border-white text-white hover:bg-white hover:text-base-charcoal">
                Join as Fan
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="py-16 md:py-24 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-4 text-base-charcoal">
              Why ChefHouse Exists
            </h2>
            <p className="text-lg text-base-slate max-w-2xl mx-auto">
              Chefs create real-world value. They monetize experiences, not likes. 
              They need professional tools, not vanity metrics.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            <div className="text-center">
              <div className="text-4xl mb-4">👨‍🍳</div>
              <h3 className="font-serif text-xl font-semibold mb-2">Chef-First Identity</h3>
              <p className="text-base-slate">
                Professional portfolios that showcase craft, story, and expertise—not social feeds.
              </p>
            </div>
            <div className="text-center">
              <div className="text-4xl mb-4">🎯</div>
              <h3 className="font-serif text-xl font-semibold mb-2">Experience-Driven</h3>
              <p className="text-base-slate">
                Live sessions, tastings, pop-ups. Monetize through real experiences, not ads.
              </p>
            </div>
            <div className="text-center">
              <div className="text-4xl mb-4">🤝</div>
              <h3 className="font-serif text-xl font-semibold mb-2">Intimate Community</h3>
              <p className="text-base-slate">
                Small groups, respectful interactions. No infinite scroll, no noise.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Chefs */}
      <section className="py-16 md:py-24 px-4 bg-base-offwhite">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-4 text-base-charcoal">
              Featured Chefs
            </h2>
            <p className="text-lg text-base-slate max-w-2xl mx-auto">
              Discover chefs building their culinary brand on ChefHouse
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6">
            {dummyChefs.map((chef) => (
              <ChefCard key={chef.id} chef={chef} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 md:py-24 px-4 bg-base-charcoal text-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-serif text-3xl md:text-4xl font-bold mb-6">
            Ready to Build Your Culinary Brand?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            Join chefs who are creating meaningful connections and sustainable income through their craft.
          </p>
          <Link href="/chef/signup">
            <Button variant="primary" size="lg">
              Get Started as a Chef
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}

