// STATUS: COMPLETE
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { formatPct } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import OpportunityCard, { type OpportunityData } from '@/components/OpportunityCard'
import MarginBadge from '@/components/MarginBadge'
import JobStatusChip from '@/components/JobStatusChip'

function StatSkeleton() {
  return <div className="h-24 animate-pulse rounded-lg bg-slate-200" />
}

function CardSkeleton() {
  return <div className="h-48 animate-pulse rounded-lg bg-slate-200" />
}

function formatDuration(started: string, finished: string | null) {
  if (!finished) return 'In progress'
  const ms = new Date(finished).getTime() - new Date(started).getTime()
  const mins = Math.floor(ms / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

export default function HomePage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ products: 0, topScore: 0, avgMargin: 0, categories: 0 })
  const [opportunities, setOpportunities] = useState<OpportunityData[]>([])
  const [margins, setMargins] = useState<{ name: string; margin: number }[]>([])
  const [jobs, setJobs] = useState<Array<{ job_name: string; status: 'running' | 'success' | 'error'; started_at: string; finished_at: string | null }>>([])

  useEffect(() => {
    async function load() {
      const [productsRes, oppsRes, profitRes, catsRes, jobsRes] = await Promise.all([
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase
          .from('opportunities')
          .select('*, products(canonical_name, avg_price, categories(name), profitability(margin_pct, marketplace)), sourcing_recommendations(product_summary)')
          .order('final_score', { ascending: false })
          .limit(10),
        supabase.from('profitability').select('margin_pct').order('margin_pct', { ascending: false }).limit(50),
        supabase.from('categories').select('id', { count: 'exact', head: true }).eq('enabled', true),
        supabase.from('job_log').select('*').order('started_at', { ascending: false }).limit(3),
      ])

      const marginValues = (profitRes.data ?? []).map((p) => p.margin_pct ?? 0).filter((m) => m > 0)
      const avgMargin = marginValues.length
        ? marginValues.reduce((a, b) => a + b, 0) / marginValues.length
        : 0

      setStats({
        products: productsRes.count ?? 0,
        topScore: oppsRes.data?.[0]?.final_score ?? 0,
        avgMargin,
        categories: catsRes.count ?? 0,
      })
      setOpportunities((oppsRes.data ?? []) as OpportunityData[])
      setJobs((jobsRes.data ?? []) as typeof jobs)

      const topProfit = await supabase
        .from('profitability')
        .select('margin_pct, products(canonical_name)')
        .order('margin_pct', { ascending: false })
        .limit(8)
      setMargins(
        (topProfit.data ?? []).map((p) => ({
          name: (p.products as { canonical_name?: string } | null)?.canonical_name ?? 'Product',
          margin: p.margin_pct ?? 0,
        }))
      )
      setLoading(false)
    }
    load()
  }, [supabase])

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Dashboard</h1>
        <p className="text-sm text-slate-600 md:text-base">Top opportunities and platform overview</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {loading ? (
          <>
            <StatSkeleton /><StatSkeleton /><StatSkeleton /><StatSkeleton />
          </>
        ) : (
          <>
            <StatCard title="Total Products" value={String(stats.products)} />
            <StatCard title="Top Score" value={String(Math.round(stats.topScore))} />
            <StatCard title="Avg Margin" value={formatPct(stats.avgMargin)} />
            <StatCard title="Active Categories" value={String(stats.categories)} />
          </>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold md:text-xl">Top 10 Opportunities</h2>
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : opportunities.length === 0 ? (
          <EmptyBlock
            message="No opportunities scored yet."
            actionLabel="View Categories"
            href="/categories"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {opportunities.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold md:text-xl">Best Margins Today</h2>
        {loading ? (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 w-32 shrink-0 animate-pulse rounded-full bg-slate-200" />
            ))}
          </div>
        ) : margins.length === 0 ? (
          <EmptyBlock message="No margin data yet." actionLabel="Run Margin Calculator" href="/margins" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {margins.map((m, i) => (
              <div key={i} className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
                <span className="max-w-[120px] truncate text-sm">{m.name}</span>
                <MarginBadge margin={m.margin} size="sm" />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold md:text-xl">Scheduler Status</h2>
        {loading ? (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-11 w-40 animate-pulse rounded-lg bg-slate-200" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <EmptyBlock message="No jobs have run yet." actionLabel="View Scheduler" href="/scheduler" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {jobs.map((job) => (
              <JobStatusChip
                key={`${job.job_name}-${job.started_at}`}
                status={job.status}
                jobName={job.job_name}
                duration={formatDuration(job.started_at, job.finished_at)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-600 md:text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold text-slate-900 md:text-3xl">{value}</p>
      </CardContent>
    </Card>
  )
}

function EmptyBlock({ message, actionLabel, href }: { message: string; actionLabel: string; href: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-slate-600 md:text-base">{message}</p>
      <Link href={href}>
        <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">{actionLabel}</Button>
      </Link>
    </div>
  )
}
