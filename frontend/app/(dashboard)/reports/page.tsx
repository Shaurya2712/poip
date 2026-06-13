// STATUS: COMPLETE
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { formatCurrency, formatPct } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface ReportData {
  type?: string
  date?: string
  generated_at?: string
  summary?: {
    new_products_count?: number
    new_recommendations_count?: number
  }
  top_opportunities?: Array<{
    final_score?: number
    products?: { canonical_name?: string; categories?: { name?: string } }
  }>
  new_products?: Array<{
    canonical_name?: string
    avg_price?: number
    categories?: { name?: string }
  }>
  top_margin_products?: Array<{
    margin_pct?: number
    roi_pct?: number
    marketplace?: string
    products?: { canonical_name?: string }
  }>
}

export default function ReportsPage() {
  const supabase = createClient()
  const [view, setView] = useState<'daily' | 'weekly'>('daily')
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState<ReportData | null>(null)

  useEffect(() => {
    async function loadDaily() {
      setLoading(true)
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'
      try {
        const res = await fetch(`${backendUrl}/api/reports/daily`)
        if (res.ok) {
          setReport(await res.json())
          setLoading(false)
          return
        }
      } catch {
        // fall through to Supabase live report
      }
      await loadLiveReport()
      setLoading(false)
    }

    async function loadWeekly() {
      setLoading(true)
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      const [opps, products, margins] = await Promise.all([
        supabase
          .from('opportunities')
          .select('final_score, products(canonical_name, categories(name))')
          .order('final_score', { ascending: false })
          .limit(10),
        supabase
          .from('products')
          .select('canonical_name, avg_price, categories(name)')
          .gte('created_at', weekAgo.toISOString())
          .limit(30),
        supabase
          .from('profitability')
          .select('margin_pct, roi_pct, marketplace, products(canonical_name)')
          .order('margin_pct', { ascending: false })
          .limit(10),
      ])
      setReport({
        type: 'weekly',
        date: new Date().toISOString().split('T')[0],
        generated_at: new Date().toISOString(),
        summary: {
          new_products_count: products.data?.length ?? 0,
          new_recommendations_count: 0,
        },
        top_opportunities: (opps.data ?? []) as ReportData['top_opportunities'],
        new_products: (products.data ?? []) as ReportData['new_products'],
        top_margin_products: (margins.data ?? []) as ReportData['top_margin_products'],
      })
      setLoading(false)
    }

    async function loadLiveReport() {
      const [opps, products, margins] = await Promise.all([
        supabase
          .from('opportunities')
          .select('final_score, products(canonical_name, categories(name))')
          .order('final_score', { ascending: false })
          .limit(10),
        supabase
          .from('products')
          .select('canonical_name, avg_price, categories(name)')
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('profitability')
          .select('margin_pct, roi_pct, marketplace, products(canonical_name)')
          .order('margin_pct', { ascending: false })
          .limit(10),
      ])
      setReport({
        type: 'live',
        generated_at: new Date().toISOString(),
        summary: { new_products_count: products.data?.length ?? 0, new_recommendations_count: 0 },
        top_opportunities: (opps.data ?? []) as ReportData['top_opportunities'],
        new_products: (products.data ?? []) as ReportData['new_products'],
        top_margin_products: (margins.data ?? []) as ReportData['top_margin_products'],
      })
    }

    if (view === 'daily') loadDaily()
    else loadWeekly()
  }, [view, supabase])

  const hasData =
    (report?.top_opportunities?.length ?? 0) > 0 ||
    (report?.new_products?.length ?? 0) > 0 ||
    (report?.top_margin_products?.length ?? 0) > 0

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">Reports</h1>
          <p className="text-sm text-slate-600 md:text-base">Daily and weekly platform summaries</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={view === 'daily' ? 'default' : 'outline'}
            onClick={() => setView('daily')}
            className={`h-11 ${view === 'daily' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
          >
            Daily
          </Button>
          <Button
            variant={view === 'weekly' ? 'default' : 'outline'}
            onClick={() => setView('weekly')}
            className={`h-11 ${view === 'weekly' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
          >
            Weekly
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-48 animate-pulse rounded-lg bg-slate-200" />
        </div>
      ) : !hasData ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No report data available yet.</p>
          <Link href="/scheduler">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">Check Scheduler</Button>
          </Link>
        </div>
      ) : (
        <>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-base md:text-lg">
                {view === 'daily' ? 'Daily' : 'Weekly'} Report Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3 md:text-base">
              <div>
                <p className="text-slate-600">Date</p>
                <p className="font-medium">{report?.date ?? report?.generated_at?.split('T')[0] ?? '—'}</p>
              </div>
              <div>
                <p className="text-slate-600">New Products</p>
                <p className="font-medium">{report?.summary?.new_products_count ?? report?.new_products?.length ?? 0}</p>
              </div>
              <div>
                <p className="text-slate-600">New Recommendations</p>
                <p className="font-medium">{report?.summary?.new_recommendations_count ?? 0}</p>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold md:text-xl">Top Opportunities</h2>
            <div className="space-y-2">
              {(report?.top_opportunities ?? []).map((o, i) => (
                <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm md:text-base">
                  <span className="font-medium">{o.products?.canonical_name}</span>
                  <span className="text-slate-600"> · Score {Math.round(o.final_score ?? 0)}</span>
                  {o.products?.categories?.name && (
                    <span className="text-slate-600"> · {o.products.categories.name}</span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold md:text-xl">New Products Discovered</h2>
            <div className="space-y-2">
              {(report?.new_products ?? []).map((p, i) => (
                <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm md:text-base">
                  <span className="font-medium">{p.canonical_name}</span>
                  {p.avg_price != null && <span className="text-slate-600"> · {formatCurrency(p.avg_price)}</span>}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold md:text-xl">Top Margin Products</h2>
            <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Marketplace</TableHead>
                    <TableHead>Margin</TableHead>
                    <TableHead>ROI</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(report?.top_margin_products ?? []).map((m, i) => (
                    <TableRow key={i}>
                      <TableCell>{m.products?.canonical_name}</TableCell>
                      <TableCell className="capitalize">{m.marketplace}</TableCell>
                      <TableCell>{formatPct(m.margin_pct ?? 0)}</TableCell>
                      <TableCell>{formatPct(m.roi_pct ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="space-y-2 sm:hidden">
              {(report?.top_margin_products ?? []).map((m, i) => (
                <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm">
                  <p className="font-medium">{m.products?.canonical_name}</p>
                  <p className="text-slate-600 capitalize">{m.marketplace} · Margin {formatPct(m.margin_pct ?? 0)}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
