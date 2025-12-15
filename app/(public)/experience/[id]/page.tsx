import { notFound } from 'next/navigation'
import { dummyExperiences, dummyChefs } from '@/lib/data'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Link from 'next/link'
import { Experience } from '@/types'

interface ExperiencePageProps {
  params: {
    id: string
  }
}

export default function ExperiencePage({ params }: ExperiencePageProps) {
  const experience = dummyExperiences.find((e) => e.id === params.id)
  
  if (!experience) {
    notFound()
  }
  
  const chef = dummyChefs.find((c) => c.id === experience.chefId)
  
  const startDate = new Date(experience.startTime)
  const endDate = new Date(experience.endTime)
  const formattedDate = startDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const formattedTime = `${startDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })} - ${endDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })}`
  
  const spotsRemaining = experience.maxAttendees - experience.currentAttendees
  const isFull = spotsRemaining === 0
  
  // Mock attendees
  const attendees = Array.from({ length: experience.currentAttendees }, (_, i) => ({
    id: `attendee-${i}`,
    name: `Attendee ${i + 1}`,
    avatar: '/api/placeholder/40/40',
  }))
  
  return (
    <div className="min-h-screen">
      {/* Hero Image */}
      <section className="relative h-64 md:h-96 bg-gradient-to-br from-accent-olive/30 to-accent-copper/30">
        <div className="absolute inset-0 bg-base-lightgray" />
        {experience.status === 'live' && (
          <div className="absolute top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-full text-sm font-medium animate-pulse">
            LIVE NOW
          </div>
        )}
      </section>

      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="md:col-span-2 space-y-8">
            {/* Title & Chef */}
            <div>
              <h1 className="font-serif text-3xl md:text-4xl font-bold text-base-charcoal mb-4">
                {experience.title}
              </h1>
              {chef && (
                <Link href={`/chef/${chef.id}`} className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-full bg-base-lightgray" />
                  <div>
                    <div className="font-semibold text-base-charcoal hover:text-accent-olive transition-colors">
                      {chef.name}
                    </div>
                    <div className="text-sm text-base-slate">{chef.location}</div>
                  </div>
                </Link>
              )}
            </div>

            {/* Description */}
            <section>
              <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
                About This Experience
              </h2>
              <p className="text-lg text-base-slate leading-relaxed whitespace-pre-wrap">
                {experience.description}
              </p>
            </section>

            {/* What to Expect */}
            <section>
              <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
                What to Expect
              </h2>
              <ul className="space-y-3 text-base-slate">
                <li className="flex items-start gap-3">
                  <span className="text-accent-olive mt-1">•</span>
                  <span>Interactive live cooking session with real-time Q&A</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-accent-olive mt-1">•</span>
                  <span>Recipe cards and ingredient lists provided in advance</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-accent-olive mt-1">•</span>
                  <span>Small group setting for personalized attention</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-accent-olive mt-1">•</span>
                  <span>Recording available for 7 days after the session</span>
                </li>
              </ul>
            </section>

            {/* Attendees (Small Groups Emphasized) */}
            <section>
              <h2 className="font-serif text-2xl font-semibold text-base-charcoal mb-4">
                Attendees ({experience.currentAttendees}/{experience.maxAttendees})
              </h2>
              <Card className="p-6">
                <p className="text-base-slate mb-4">
                  This is an intimate experience with limited spots. Join a small group of passionate food enthusiasts.
                </p>
                <div className="flex flex-wrap gap-3">
                  {attendees.map((attendee) => (
                    <div
                      key={attendee.id}
                      className="flex items-center gap-2 bg-base-lightgray px-3 py-2 rounded-full"
                    >
                      <div className="w-8 h-8 rounded-full bg-white" />
                      <span className="text-sm text-base-slate">{attendee.name}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </section>
          </div>

          {/* Sidebar */}
          <div className="md:col-span-1">
            <Card className="sticky top-24 p-6">
              <div className="space-y-6">
                {/* Price */}
                <div>
                  <div className="text-3xl font-bold text-accent-olive mb-2">
                    ${experience.price}
                  </div>
                  <div className="text-sm text-base-slate">per person</div>
                </div>

                {/* Date & Time */}
                <div className="space-y-2">
                  <div>
                    <div className="text-sm text-base-slate mb-1">Date</div>
                    <div className="font-semibold text-base-charcoal">{formattedDate}</div>
                  </div>
                  <div>
                    <div className="text-sm text-base-slate mb-1">Time</div>
                    <div className="font-semibold text-base-charcoal">{formattedTime}</div>
                  </div>
                </div>

                {/* Spots */}
                <div>
                  <div className="text-sm text-base-slate mb-2">
                    {spotsRemaining} {spotsRemaining === 1 ? 'spot' : 'spots'} remaining
                  </div>
                  <div className="w-full bg-base-lightgray rounded-full h-2">
                    <div
                      className="bg-accent-olive h-2 rounded-full transition-all"
                      style={{
                        width: `${(experience.currentAttendees / experience.maxAttendees) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                {/* CTA Button */}
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={isFull || experience.status !== 'upcoming'}
                >
                  {isFull
                    ? 'Fully Booked'
                    : experience.status === 'live'
                    ? 'Join Live Session'
                    : 'Reserve Your Spot'}
                </Button>

                {experience.status === 'upcoming' && !isFull && (
                  <p className="text-xs text-base-slate text-center">
                    Secure your spot with a reservation. Cancel anytime up to 24 hours before.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

