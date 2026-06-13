// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'

interface Insight {
  id: string
  type: string
  text: string
  confidence: number | null
  categories?: { name?: string } | null
}

interface Category {
  id: string
  name: string
}

const TAB_TYPES = [
  { value: 'product_gap', label: 'Product Gaps' },
  { value: 'complaint', label: 'Complaints' },
  { value: 'trend', label: 'Trends' },
  { value: 'buying_signal', label: 'Buying Signals' },
]

export default function CommunityPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [insights, setInsights] = useState<Insight[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('all')
  const [activeTab, setActiveTab] = useState('product_gap')

  useEffect(() => {
    supabase.from('categories').select('id, name').order('name').then(({ data }) => setCategories(data ?? []))
  }, [supabase])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let query = supabase
        .from('community_insights')
        .select('*, categories(name)')
        .order('confidence', { ascending: false })
        .limit(200)
      if (categoryId !== 'all') query = query.eq('category_id', categoryId)
      const { data } = await query
      setInsights((data ?? []) as Insight[])
      setLoading(false)
    }
    load()
  }, [supabase, categoryId])

  const filtered = useMemo(
    () => insights.filter((i) => i.type === activeTab),
    [insights, activeTab]
  )

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Community</h1>
        <p className="text-sm text-slate-600 md:text-base">Reddit insights and buying signals</p>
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

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v ?? 'product_gap')}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
          {TAB_TYPES.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-11 text-sm">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TAB_TYPES.map((t) => (
          <TabsContent key={t.value} value={t.value} className="mt-4">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-20 animate-pulse rounded-lg bg-slate-200" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
                <p className="text-sm text-slate-600 md:text-base">No {t.label.toLowerCase()} found yet.</p>
                <Link href="/categories">
                  <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">Manage Categories</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((insight) => (
                  <Card key={insight.id} className="border-slate-200 bg-white shadow-sm">
                    <CardContent className="space-y-2 p-4 text-sm md:text-base">
                      <p>{insight.text}</p>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">
                          {Math.round((insight.confidence ?? 0) * 100)}% confidence
                        </Badge>
                        {insight.categories?.name && (
                          <Badge className="bg-slate-100 text-slate-700">{insight.categories.name}</Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
