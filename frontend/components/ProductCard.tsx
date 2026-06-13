// STATUS: COMPLETE
import { Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import MarginBadge from '@/components/MarginBadge'
import { cn, formatCurrency } from '@/lib/utils'

export interface ProductData {
  id: string
  canonical_name: string
  avg_price?: number | null
  avg_rating?: number | null
  total_reviews?: number | null
  categories?: { name?: string } | null
  profitability?: {
    margin_pct?: number | null
  } | null | Array<{ margin_pct?: number | null }>
}

interface ProductCardProps {
  product: ProductData
  onClick?: () => void
}

function getMargin(product: ProductData) {
  if (!product.profitability) return 0
  const p = Array.isArray(product.profitability) ? product.profitability[0] : product.profitability
  return p?.margin_pct ?? 0
}

export default function ProductCard({ product, onClick }: ProductCardProps) {
  const rating = product.avg_rating ?? 0
  const margin = getMargin(product)

  return (
    <Card
      className={cn('transition-colors hover:border-blue-200', onClick && 'cursor-pointer')}
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base md:text-lg">{product.canonical_name}</CardTitle>
        {product.categories?.name && (
          <Badge variant="outline" className="w-fit text-sm">
            {product.categories.name}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-2 text-sm md:text-base">
        {product.avg_price != null && (
          <p className="font-medium">{formatCurrency(product.avg_price)}</p>
        )}
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={cn(
                'h-4 w-4',
                i < Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
              )}
            />
          ))}
          <span className="ml-1 text-slate-600">
            {rating.toFixed(1)} ({product.total_reviews ?? 0} reviews)
          </span>
        </div>
        <MarginBadge margin={margin} size="sm" />
      </CardContent>
    </Card>
  )
}
