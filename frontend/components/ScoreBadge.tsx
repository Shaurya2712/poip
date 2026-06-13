// STATUS: COMPLETE
import { cn, getScoreColor } from '@/lib/utils'

interface ScoreBadgeProps {
  score: number
  label?: string
}

export default function ScoreBadge({ score, label }: ScoreBadgeProps) {
  const tier =
    score >= 250 ? 'Strong' : score >= 150 ? 'Good' : 'Weak'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-medium',
        getScoreColor(score)
      )}
    >
      <span>{Math.round(score)}</span>
      <span className="opacity-80">{label ?? tier}</span>
    </span>
  )
}
