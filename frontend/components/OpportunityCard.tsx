// STATUS: COMPLETE
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import ScoreBadge from '@/components/ScoreBadge'
import MarginBadge from '@/components/MarginBadge'
import { formatCurrency } from '@/lib/utils'

export interface OpportunityData {
  id: string
  final_score: number | null
  products?: {
    canonical_name?: string
    avg_price?: number | null
    category_id?: string
    categories?: { name?: string } | null
    profitability?: {
      margin_pct?: number | null
      roi_pct?: number | null
      marketplace?: string | null
    } | null | Array<{
      margin_pct?: number | null
      roi_pct?: number | null
      marketplace?: string | null
    }>
  } | null
  sourcing_recommendations?: {
    product_summary?: string | null
  } | null | Array<{ product_summary?: string | null }>
}

interface OpportunityCardProps {
  opportunity: OpportunityData
  onSelect?: (opportunity: OpportunityData) => void
}

function getProfitability(products: OpportunityData['products']) {
  if (!products?.profitability) return null
  return Array.isArray(products.profitability) ? products.profitability[0] : products.profitability
}

function getRecommendation(opp: OpportunityData) {
  if (!opp.sourcing_recommendations) return null
  return Array.isArray(opp.sourcing_recommendations)
    ? opp.sourcing_recommendations[0]
    : opp.sourcing_recommendations
}

export default function OpportunityCard({ opportunity, onSelect }: OpportunityCardProps) {
  const product = opportunity.products
  const profit = getProfitability(product)
  const rec = getRecommendation(opportunity)
  const margin = profit?.margin_pct ?? 0
  const marketplace = profit?.marketplace ?? 'amazon'

  return (
    <Card>
      <CardHeader className="space-y-2 pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-snug md:text-lg">
            {product?.canonical_name ?? 'Unknown Product'}
          </CardTitle>
          <ScoreBadge score={opportunity.final_score ?? 0} />
        </div>
        {product?.categories?.name && (
          <Badge variant="outline" className="w-fit text-sm">
            {product.categories.name}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-2 text-sm md:text-base">
        <div className="flex flex-wrap items-center gap-2">
          <MarginBadge margin={margin} size="sm" />
          <Badge className="bg-slate-100 text-slate-700 capitalize">{marketplace}</Badge>
          {product?.avg_price != null && (
            <span className="text-slate-600">{formatCurrency(product.avg_price)}</span>
          )}
        </div>
        {rec?.product_summary && (
          <p className="line-clamp-2 text-slate-600">{rec.product_summary}</p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          onClick={() => onSelect?.(opportunity)}
          className="h-11 w-full bg-blue-600 hover:bg-blue-700"
        >
          View
        </Button>
      </CardFooter>
    </Card>
  )
}
