import ChefCard from '@/components/cards/ChefCard'
import ExperienceCard from '@/components/cards/ExperienceCard'
import { dummyChefs, dummyExperiences } from '@/lib/data'

export default function ExplorePage() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl md:text-4xl font-bold text-base-charcoal mb-2">
          Explore
        </h1>
        <p className="text-base-slate">
          Discover chefs and experiences
        </p>
      </div>

      {/* Chefs */}
      <section className="mb-16">
        <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
          Featured Chefs
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {dummyChefs.map((chef) => (
            <ChefCard key={chef.id} chef={chef} />
          ))}
        </div>
      </section>

      {/* Experiences */}
      <section>
        <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
          All Experiences
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {dummyExperiences.map((experience) => (
            <ExperienceCard key={experience.id} experience={experience} />
          ))}
        </div>
      </section>
    </div>
  )
}

