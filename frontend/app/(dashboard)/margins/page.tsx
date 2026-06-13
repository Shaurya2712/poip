// STATUS: COMPLETE
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { formatCurrency, formatPct, getMarginColor, cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import MarginCalculator from '@/components/MarginCalculator'

interface ProfitRow {
  id: string
  margin_pct: number | null
  roi_pct: number | null
  marketplace: string | null
  supplier_cost: number | null
  selling_price: number | null
  marketplace_fee: number | null
  profit: number | null
  products?: { canonical_name?: string } | null
}

export default function MarginsPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<ProfitRow[]>([])

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('profitability')
        .select('*, products(canonical_name)')
        .order('margin_pct', { ascending: false })
        .limit(100)
      setRows((data ?? []) as ProfitRow[])
      setLoading(false)
    }
    load()
  }, [supabase])

  function exportCsv() {
    const headers = ['Product', 'Marketplace', 'Cost', 'Price', 'Fee', 'Profit', 'Margin%', 'ROI%']
    const lines = rows.map((r) => [
      r.products?.canonical_name ?? '',
      r.marketplace ?? '',
      r.supplier_cost ?? 0,
      r.selling_price ?? 0,
      r.marketplace_fee ?? 0,
      r.profit ?? 0,
      r.margin_pct ?? 0,
      r.roi_pct ?? 0,
    ])
    const csv = [headers, ...lines].map((row) => row.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'poip-margins.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">Margins</h1>
          <p className="text-sm text-slate-600 md:text-base">Profitability analysis and calculator</p>
        </div>
        <Button onClick={exportCsv} disabled={rows.length === 0} variant="outline" className="h-11">
          Export CSV
        </Button>
      </div>

      <MarginCalculator />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold md:text-xl">All Products by Margin</h2>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-200" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
            <p className="text-sm text-slate-600 md:text-base">No profitability data yet.</p>
            <Link href="/products">
              <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">View Products</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Marketplace</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Profit</TableHead>
                    <TableHead>Margin%</TableHead>
                    <TableHead>ROI%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.products?.canonical_name}</TableCell>
                      <TableCell className="capitalize">{r.marketplace}</TableCell>
                      <TableCell>{r.supplier_cost != null ? formatCurrency(r.supplier_cost) : '—'}</TableCell>
                      <TableCell>{r.selling_price != null ? formatCurrency(r.selling_price) : '—'}</TableCell>
                      <TableCell>{r.marketplace_fee != null ? formatCurrency(r.marketplace_fee) : '—'}</TableCell>
                      <TableCell>{r.profit != null ? formatCurrency(r.profit) : '—'}</TableCell>
                      <TableCell className={cn('font-medium', getMarginColor(r.margin_pct ?? 0))}>
                        {formatPct(r.margin_pct ?? 0)}
                      </TableCell>
                      <TableCell>{formatPct(r.roi_pct ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="space-y-3 sm:hidden">
              {rows.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="font-medium">{r.products?.canonical_name}</p>
                  <p className="text-sm capitalize text-slate-600">{r.marketplace}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <span>Cost: {r.supplier_cost != null ? formatCurrency(r.supplier_cost) : '—'}</span>
                    <span>Price: {r.selling_price != null ? formatCurrency(r.selling_price) : '—'}</span>
                    <span>Profit: {r.profit != null ? formatCurrency(r.profit) : '—'}</span>
                    <span className={getMarginColor(r.margin_pct ?? 0)}>Margin: {formatPct(r.margin_pct ?? 0)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
