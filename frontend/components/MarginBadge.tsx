// STATUS: COMPLETE
import { cn, getMarginColor, formatPct } from '@/lib/utils'

interface MarginBadgeProps {
  margin: number
  size?: 'sm' | 'md'
}

export default function MarginBadge({ margin, size = 'md' }: MarginBadgeProps) {
  const tier = margin >= 35 ? 'High' : margin >= 20 ? 'OK' : 'Low'

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-current/20 bg-white font-medium shadow-sm',
        getMarginColor(margin),
        size === 'sm' ? 'px-2 py-0.5 text-sm' : 'px-3 py-1 text-sm md:text-base'
      )}
    >
      {formatPct(margin)} {tier}
    </span>
  )
}
