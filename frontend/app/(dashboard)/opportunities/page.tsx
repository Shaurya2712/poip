// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { formatCurrency, formatPct } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import ScoreBadge from '@/components/ScoreBadge'
import MarginBadge from '@/components/MarginBadge'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import type { OpportunityData } from '@/components/OpportunityCard'

interface Category {
  id: string
  name: string
}

interface FullRecommendation {
  product_summary?: string | null
  target_customer?: string | null
  suggested_price?: number | null
  estimated_margin_pct?: number | null
  recommended_marketplace?: string | null
  suggested_suppliers?: Array<{ name?: string; location?: string; estimated_cost?: number; moq?: number }> | null
  risk_assessment?: string | null
  launch_recommendation?: string | null
  branding_tip?: string | null
  full_recommendation?: string | null
}

function getProfitability(products: OpportunityData['products']) {
  if (!products?.profitability) return null
  return Array.isArray(products.profitability) ? products.profitability[0] : products.profitability
}

function getRecommendation(opp: OpportunityData): FullRecommendation | null {
  if (!opp.sourcing_recommendations) return null
  return Array.isArray(opp.sourcing_recommendations)
    ? opp.sourcing_recommendations[0]
    : opp.sourcing_recommendations
}

export default function OpportunitiesPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [opportunities, setOpportunities] = useState<OpportunityData[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('all')
  const [minScore, setMinScore] = useState('')
  const [minMargin, setMinMargin] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<OpportunityData | null>(null)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    setIsMobile(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    async function loadCategories() {
      const { data } = await supabase.from('categories').select('id, name').order('name')
      setCategories(data ?? [])
    }
    loadCategories()
  }, [supabase])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let query = supabase
        .from('opportunities')
        .select(
          '*, products(canonical_name, avg_price, category_id, categories(name), profitability(margin_pct, roi_pct, marketplace)), sourcing_recommendations(*)'
        )
        .order('final_score', { ascending: false })
        .limit(100)

      if (minScore) query = query.gte('final_score', parseFloat(minScore))

      const { data } = await query
      setOpportunities((data ?? []) as OpportunityData[])
      setLoading(false)
    }
    load()
  }, [supabase, minScore])

  const filtered = useMemo(() => {
    return opportunities.filter((opp) => {
      const product = opp.products
      const profit = getProfitability(product)
      if (categoryId !== 'all' && product?.category_id !== categoryId) return false
      if (minMargin && (profit?.margin_pct ?? 0) < parseFloat(minMargin)) return false
      if (search && !product?.canonical_name?.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [opportunities, categoryId, minMargin, search])

  const rec = selected ? getRecommendation(selected) : null
  const selectedProfit = selected ? getProfitability(selected.products) : null

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Opportunities</h1>
        <p className="text-sm text-slate-600 md:text-base">Ranked product opportunities with AI sourcing recommendations</p>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? 'all')}>
            <SelectTrigger className="h-11"><SelectValue placeholder="All categories" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="minScore">Min Score</Label>
          <Input id="minScore" type="number" value={minScore} onChange={(e) => setMinScore(e.target.value)} className="h-11" placeholder="150" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="minMargin">Min Margin %</Label>
          <Input id="minMargin" type="number" value={minMargin} onChange={(e) => setMinMargin(e.target.value)} className="h-11" placeholder="20" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="search">Search</Label>
          <Input id="search" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11" placeholder="Product name" />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No opportunities match your filters.</p>
          <Link href="/categories">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">Add Categories & Seeds</Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rank</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>ROI</TableHead>
                  <TableHead>Marketplace</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((opp, idx) => {
                  const profit = getProfitability(opp.products)
                  return (
                    <TableRow key={opp.id}>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell className="font-medium">{opp.products?.canonical_name}</TableCell>
                      <TableCell>{opp.products?.categories?.name}</TableCell>
                      <TableCell><ScoreBadge score={opp.final_score ?? 0} /></TableCell>
                      <TableCell><MarginBadge margin={profit?.margin_pct ?? 0} size="sm" /></TableCell>
                      <TableCell>{formatPct(profit?.roi_pct ?? 0)}</TableCell>
                      <TableCell className="capitalize">{profit?.marketplace ?? '—'}</TableCell>
                      <TableCell>
                        <Button size="sm" className="h-11 bg-blue-600 hover:bg-blue-700" onClick={() => setSelected(opp)}>View</Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 sm:hidden">
            {filtered.map((opp) => {
              const profit = getProfitability(opp.products)
              return (
                <div key={opp.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{opp.products?.canonical_name}</p>
                    <ScoreBadge score={opp.final_score ?? 0} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <MarginBadge margin={profit?.margin_pct ?? 0} size="sm" />
                    <Badge className="capitalize">{profit?.marketplace ?? 'amazon'}</Badge>
                  </div>
                  <Button className="mt-3 h-11 w-full bg-blue-600 hover:bg-blue-700" onClick={() => setSelected(opp)}>View</Button>
                </div>
              )
            })}
          </div>
        </>
      )}

      {selected && !isMobile && (
        <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selected.products?.canonical_name}</DialogTitle>
            </DialogHeader>
            <RecommendationDetail rec={rec} profit={selectedProfit} />
          </DialogContent>
        </Dialog>
      )}

      {selected && isMobile && (
        <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{selected.products?.canonical_name}</SheetTitle>
            </SheetHeader>
            <div className="mt-4">
              <RecommendationDetail rec={rec} profit={selectedProfit} />
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

function RecommendationDetail({
  rec,
  profit,
}: {
  rec: FullRecommendation | null
  profit: { margin_pct?: number | null; roi_pct?: number | null; marketplace?: string | null } | null
}) {
  if (!rec) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-slate-600 md:text-base">No sourcing recommendation generated yet for this product.</p>
      </div>
    )
  }

  const suppliers = rec.suggested_suppliers ?? []

  return (
    <div className="space-y-4 text-sm md:text-base">
      {rec.product_summary && (
        <section>
          <h3 className="font-semibold">Product Summary</h3>
          <p className="text-slate-600">{rec.product_summary}</p>
        </section>
      )}
      {rec.target_customer && (
        <section>
          <h3 className="font-semibold">Target Customer</h3>
          <p className="text-slate-600">{rec.target_customer}</p>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3">
        {rec.suggested_price != null && (
          <div>
            <p className="text-slate-600">Suggested Price</p>
            <p className="font-medium">{formatCurrency(rec.suggested_price)}</p>
          </div>
        )}
        {rec.estimated_margin_pct != null && (
          <div>
            <p className="text-slate-600">Estimated Margin</p>
            <MarginBadge margin={rec.estimated_margin_pct} size="sm" />
          </div>
        )}
        {profit?.marketplace && (
          <div>
            <p className="text-slate-600">Marketplace</p>
            <p className="capitalize">{rec.recommended_marketplace ?? profit.marketplace}</p>
          </div>
        )}
      </div>
      {suppliers.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Suggested Suppliers</h3>
          <div className="space-y-2 sm:hidden">
            {suppliers.map((s, i) => (
              <div key={i} className="rounded-lg border border-slate-200 p-3">
                <p className="font-medium">{s.name}</p>
                <p className="text-slate-600">{s.location}</p>
                <p>{s.estimated_cost != null ? formatCurrency(s.estimated_cost) : '—'} · MOQ {s.moq ?? '—'}</p>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>MOQ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suppliers.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>{s.location}</TableCell>
                    <TableCell>{s.estimated_cost != null ? formatCurrency(s.estimated_cost) : '—'}</TableCell>
                    <TableCell>{s.moq ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
      {rec.risk_assessment && (
        <section>
          <h3 className="font-semibold">Risk Assessment</h3>
          <p className="text-slate-600">{rec.risk_assessment}</p>
        </section>
      )}
      {rec.launch_recommendation && (
        <section>
          <h3 className="font-semibold">Launch Steps</h3>
          <p className="whitespace-pre-wrap text-slate-600">{rec.launch_recommendation}</p>
        </section>
      )}
      {rec.branding_tip && (
        <section>
          <h3 className="font-semibold">Branding Tip</h3>
          <p className="text-slate-600">{rec.branding_tip}</p>
        </section>
      )}
    </div>
  )
}
