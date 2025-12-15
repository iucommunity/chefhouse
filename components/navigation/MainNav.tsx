'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { href: '/', label: 'Home' },
  { href: '/feed', label: 'Feed' },
  { href: '/explore', label: 'Explore' },
]

export default function MainNav() {
  const pathname = usePathname()
  
  return (
    <nav className="hidden md:flex items-center gap-8">
      {navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`
            text-base transition-colors duration-200
            ${pathname === item.href 
              ? 'text-accent-olive font-medium' 
              : 'text-base-slate hover:text-base-charcoal'
            }
          `}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

