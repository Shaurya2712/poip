// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import TrendSparkline from '@/components/TrendSparkline'

interface ProductTerm {
  id: string
  term: string
  trend_score: number | null
  demand_score: number | null
  growth_score: number | null
  stability_score: number | null
  category_id: string
  categories?: { name?: string } | null
}

interface Category {
  id: string
  name: string
}

function getTrendAccent(score: number) {
  if (score >= 70) return 'border-l-green-600'
  if (score >= 40) return 'border-l-amber-500'
  return 'border-l-red-500'
}

function buildSparklineData(term: ProductTerm): number[] {
  const d = term.demand_score ?? 50
  const g = term.growth_score ?? 50
  const s = term.stability_score ?? 50
  const t = term.trend_score ?? 50
  const points: number[] = []
  for (let i = 0; i < 12; i++) {
    const progress = i / 11
    const value = d + (g - d) * progress + Math.sin(i) * (s / 20)
    points.push(Math.max(0, Math.min(100, value)))
  }
  points[11] = t
  return points
}

export default function TrendsPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [terms, setTerms] = useState<ProductTerm[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('all')

  useEffect(() => {
    supabase.from('categories').select('id, name').order('name').then(({ data }) => setCategories(data ?? []))
  }, [supabase])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let query = supabase
        .from('product_terms')
        .select('*, categories(name)')
        .order('trend_score', { ascending: false, nullsFirst: false })
        .limit(100)
      if (categoryId !== 'all') query = query.eq('category_id', categoryId)
      const { data } = await query
      setTerms((data ?? []) as ProductTerm[])
      setLoading(false)
    }
    load()
  }, [supabase, categoryId])

  const filtered = useMemo(() => terms, [terms])

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Trends</h1>
        <p className="text-sm text-slate-600 md:text-base">Google Trends scores for product search terms</p>
      </div>

      <div className="max-w-xs space-y-2">
        <Label>Category</Label>
        <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? 'all')}>
          <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No product terms with trend data yet.</p>
          <Link href="/categories">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">Add Seed Terms</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((term) => {
            const score = term.trend_score ?? 0
            return (
              <Card key={term.id} className={cn('border-l-4 border-slate-200 bg-white shadow-sm', getTrendAccent(score))}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base md:text-lg">{term.term}</CardTitle>
                  {term.categories?.name && (
                    <p className="text-sm text-slate-600">{term.categories.name}</p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <TrendSparkline data={buildSparklineData(term)} />
                  <div className="grid grid-cols-3 gap-3 text-sm md:text-base">
                    <ScorePill label="Trend" value={term.trend_score} />
                    <ScorePill label="Demand" value={term.demand_score} />
                    <ScorePill label="Growth" value={term.growth_score} />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ScorePill({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-center">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-base font-semibold text-slate-900">{value != null ? Math.round(value) : '—'}</p>
    </div>
  )
}
