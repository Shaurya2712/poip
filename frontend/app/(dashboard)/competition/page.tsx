// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface CompetitionRow {
  id: string
  competition_score: number | null
  products?: {
    canonical_name?: string
    seller_count?: number | null
    avg_rating?: number | null
    total_reviews?: number | null
  } | null
}

function getCompetitionColor(score: number) {
  if (score <= 40) return 'text-green-700 bg-green-50'
  if (score <= 70) return 'text-amber-700 bg-amber-50'
  return 'text-red-700 bg-red-50'
}

function getSaturation(sellerCount: number, reviews: number) {
  if (sellerCount <= 5 && reviews < 500) return 'Low'
  if (sellerCount <= 15 && reviews < 2000) return 'Medium'
  return 'High'
}

export default function CompetitionPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<CompetitionRow[]>([])
  const [lowOnly, setLowOnly] = useState(false)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('opportunities')
        .select('id, competition_score, products(canonical_name, seller_count, avg_rating, total_reviews)')
        .order('competition_score', { ascending: true })
        .limit(100)
      setRows((data ?? []) as CompetitionRow[])
      setLoading(false)
    }
    load()
  }, [supabase])

  const filtered = useMemo(() => {
    if (!lowOnly) return rows
    return rows.filter((r) => (r.competition_score ?? 100) <= 40)
  }, [rows, lowOnly])

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">Competition</h1>
          <p className="text-sm text-slate-600 md:text-base">Market saturation and competition scores</p>
        </div>
        <Button
          variant={lowOnly ? 'default' : 'outline'}
          onClick={() => setLowOnly(!lowOnly)}
          className={cn('h-11', lowOnly && 'bg-blue-600 hover:bg-blue-700')}
        >
          {lowOnly ? 'Showing Low Competition' : 'Show Low Competition Only'}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">
            {lowOnly ? 'No low-competition products found.' : 'No competition data yet.'}
          </p>
          <Link href="/opportunities">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">View Opportunities</Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Seller Count</TableHead>
                  <TableHead>Avg Rating</TableHead>
                  <TableHead>Avg Reviews</TableHead>
                  <TableHead>Competition Score</TableHead>
                  <TableHead>Saturation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => {
                  const p = r.products
                  const score = r.competition_score ?? 0
                  const sellers = p?.seller_count ?? 0
                  const reviews = p?.total_reviews ?? 0
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{p?.canonical_name}</TableCell>
                      <TableCell>{sellers}</TableCell>
                      <TableCell>{p?.avg_rating?.toFixed(1) ?? '—'}</TableCell>
                      <TableCell>{reviews}</TableCell>
                      <TableCell>
                        <span className={cn('rounded-full px-2 py-1 text-sm font-medium', getCompetitionColor(score))}>
                          {Math.round(score)}
                        </span>
                      </TableCell>
                      <TableCell>{getSaturation(sellers, reviews)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 sm:hidden">
            {filtered.map((r) => {
              const p = r.products
              const score = r.competition_score ?? 0
              const sellers = p?.seller_count ?? 0
              const reviews = p?.total_reviews ?? 0
              return (
                <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="font-medium">{p?.canonical_name}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <span>Sellers: {sellers}</span>
                    <span>Reviews: {reviews}</span>
                    <span>Rating: {p?.avg_rating?.toFixed(1) ?? '—'}</span>
                    <span>Saturation: {getSaturation(sellers, reviews)}</span>
                  </div>
                  <span className={cn('mt-2 inline-block rounded-full px-2 py-1 text-sm font-medium', getCompetitionColor(score))}>
                    Competition: {Math.round(score)}
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
