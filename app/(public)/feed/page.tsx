import PostCard from '@/components/cards/PostCard'
import ExperienceCard from '@/components/cards/ExperienceCard'
import { dummyPosts, dummyExperiences } from '@/lib/data'

export default function FeedPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl md:text-4xl font-bold text-base-charcoal mb-2">
          Your Feed
        </h1>
        <p className="text-base-slate">
          Curated updates from chefs you follow
        </p>
      </div>

      {/* Upcoming Experiences */}
      <section className="mb-12">
        <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
          Upcoming Experiences
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {dummyExperiences.map((experience) => (
            <ExperienceCard key={experience.id} experience={experience} />
          ))}
        </div>
      </section>

      {/* Posts */}
      <section>
        <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-6">
          Recent Updates
        </h2>
        <div className="space-y-6">
          {dummyPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      </section>
    </div>
  )
}

