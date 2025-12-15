import Link from 'next/link'
import Card from '@/components/ui/Card'
import { Experience } from '@/types'

interface ExperienceCardProps {
  experience: Experience
}

export default function ExperienceCard({ experience }: ExperienceCardProps) {
  const startDate = new Date(experience.startTime)
  const formattedDate = startDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  
  return (
    <Link href={`/experience/${experience.id}`}>
      <Card hover className="overflow-hidden">
        <div className="aspect-[16/9] bg-base-lightgray relative">
          <div className="absolute inset-0 bg-gradient-to-br from-accent-olive/30 to-accent-copper/30" />
          {experience.status === 'live' && (
            <div className="absolute top-4 right-4 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
              LIVE
            </div>
          )}
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-4 mb-2">
            <h3 className="font-serif text-xl text-base-charcoal font-semibold flex-1">
              {experience.title}
            </h3>
            <div className="text-right">
              <div className="text-lg font-semibold text-accent-olive">
                ${experience.price}
              </div>
            </div>
          </div>
          <p className="text-sm text-base-slate line-clamp-2 mb-4">
            {experience.description}
          </p>
          <div className="flex items-center justify-between text-sm">
            <span className="text-base-slate">{formattedDate}</span>
            <span className="text-base-slate">
              {experience.currentAttendees}/{experience.maxAttendees} spots
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}

