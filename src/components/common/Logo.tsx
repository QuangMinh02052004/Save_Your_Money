import { useId } from 'react'
import { cn } from '@/lib/utils'

/** Logo app: đồng xu vàng nảy mầm trên nền xanh ngọc (giống public/favicon.svg). */
export function Logo({ className, title }: { className?: string; title?: string }) {
  const id = useId()
  const bg = `${id}-bg`
  const coin = `${id}-coin`
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn('size-8 shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id={coin} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${bg})`} />
      <path d="M32 33V20" stroke="#f0fdfa" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M32 22C32 13 38.5 7.5 49 7.5C49 16.5 42.5 22 32 22Z" fill="#f0fdfa" />
      <path d="M32 26C32 19 26.5 14.5 17.5 14.5C17.5 21.5 23 26 32 26Z" fill="#99f6e4" />
      <circle cx="32" cy="44.5" r="12.5" fill={`url(#${coin})`} />
      <circle cx="32" cy="44.5" r="8.6" fill="none" stroke="#b45309" strokeWidth="2" strokeOpacity=".45" />
      <path d="M26.2 41.2a7 7 0 0 1 5-3.6" stroke="#fffbeb" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  )
}
