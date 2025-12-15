import { notFound } from 'next/navigation'
import { dummyChefs, dummyExperiences } from '@/lib/data'
import ExperienceCard from '@/components/cards/ExperienceCard'
import PostCard from '@/components/cards/PostCard'
import { dummyPosts } from '@/lib/data'
import { Chef } from '@/types'

interface ChefPageProps {
  params: {
    id: string
  }
}

export default function ChefPage({ params }: ChefPageProps) {
  const chef = dummyChefs.find((c) => c.id === params.id)
  
  if (!chef) {
    notFound()
  }
  
  const chefExperiences = dummyExperiences.filter((e) => e.chefId === chef.id)
  const chefPosts = dummyPosts.filter((p) => p.chefId === chef.id)
  
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative">
        <div className="h-64 md:h-96 bg-gradient-to-br from-accent-olive/30 to-accent-copper/30 relative overflow-hidden">
          <div className="absolute inset-0 bg-base-lightgray" />
        </div>
        <div className="max-w-4xl mx-auto px-4 -mt-16 md:-mt-24 relative z-10">
          <div className="bg-white rounded-lg shadow-lg p-6 md:p-8">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-base-lightgray flex-shrink-0 mx-auto md:mx-0" />
              <div className="flex-1 text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
                  <h1 className="font-serif text-3xl md:text-4xl font-bold text-base-charcoal">
                    {chef.name}
                  </h1>
                  {chef.verified && (
                    <span className="text-accent-olive text-2xl">✓</span>
                  )}
                </div>
                <p className="text-lg text-base-slate mb-2">{chef.bio}</p>
                <p className="text-base-slate mb-4">{chef.location}</p>
                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                  {chef.specialties.map((specialty) => (
                    <span
                      key={specialty}
                      className="px-3 py-1 text-sm bg-base-lightgray text-base-slate rounded-full"
                    >
                      {specialty}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Culinary Philosophy */}
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
            Culinary Philosophy
          </h2>
          <p className="text-lg text-base-slate leading-relaxed max-w-3xl">
            {chef.culinaryPhilosophy}
          </p>
        </section>

        {/* Story */}
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
            My Story
          </h2>
          <p className="text-lg text-base-slate leading-relaxed max-w-3xl whitespace-pre-wrap">
            {chef.story}
          </p>
        </section>

        {/* Upcoming Experiences */}
        {chefExperiences.length > 0 && (
          <section className="mb-12">
            <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
              Upcoming Experiences
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              {chefExperiences.map((experience) => (
                <ExperienceCard key={experience.id} experience={experience} />
              ))}
            </div>
          </section>
        )}

        {/* Recent Posts */}
        {chefPosts.length > 0 && (
          <section>
            <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
              Recent Updates
            </h2>
            <div className="space-y-6">
              {chefPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

