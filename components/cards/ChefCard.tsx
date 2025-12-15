import Link from 'next/link'
import Card from '@/components/ui/Card'
import { Chef } from '@/types'

interface ChefCardProps {
  chef: Chef
}

export default function ChefCard({ chef }: ChefCardProps) {
  return (
    <Link href={`/chef/${chef.id}`}>
      <Card hover className="overflow-hidden">
        <div className="aspect-[4/3] bg-base-lightgray relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-accent-olive/20 to-accent-copper/20" />
          <div className="absolute bottom-4 left-4 right-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-full bg-white border-2 border-white overflow-hidden">
                <div className="w-full h-full bg-base-lightgray" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg text-white font-semibold">
                    {chef.name}
                  </h3>
                  {chef.verified && (
                    <span className="text-white">✓</span>
                  )}
                </div>
                <p className="text-sm text-white/90 line-clamp-1">
                  {chef.bio}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="p-4">
          <p className="text-sm text-base-slate line-clamp-2 mb-3">
            {chef.culinaryPhilosophy}
          </p>
          <div className="flex flex-wrap gap-2">
            {chef.specialties.slice(0, 3).map((specialty) => (
              <span
                key={specialty}
                className="px-2 py-1 text-xs bg-base-lightgray text-base-slate rounded"
              >
                {specialty}
              </span>
            ))}
          </div>
        </div>
      </Card>
    </Link>
  )
}

