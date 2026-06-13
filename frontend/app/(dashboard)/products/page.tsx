// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ProductCard, { type ProductData } from '@/components/ProductCard'
import MarginBadge from '@/components/MarginBadge'

interface Category {
  id: string
  name: string
}

interface ProductDetail extends ProductData {
  min_price?: number | null
  max_price?: number | null
  seller_count?: number | null
  primary_marketplace?: string | null
  last_updated?: string | null
  profitability?: {
    margin_pct?: number | null
    roi_pct?: number | null
    marketplace?: string | null
    supplier_cost?: number | null
    marketplace_fee?: number | null
    total_cost?: number | null
    selling_price?: number | null
    profit?: number | null
  } | null
}

export default function ProductsPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [products, setProducts] = useState<ProductData[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<ProductDetail | null>(null)
  const [listings, setListings] = useState<Array<Record<string, unknown>>>([])
  const [insights, setInsights] = useState<Array<Record<string, unknown>>>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    setIsMobile(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    supabase.from('categories').select('id, name').order('name').then(({ data }) => setCategories(data ?? []))
  }, [supabase])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let query = supabase
        .from('products')
        .select('*, categories(name), profitability(margin_pct, roi_pct, marketplace)')
        .order('total_reviews', { ascending: false })
        .limit(100)
      if (categoryId !== 'all') query = query.eq('category_id', categoryId)
      if (search) query = query.ilike('canonical_name', `%${search}%`)
      const { data } = await query
      setProducts((data ?? []) as ProductData[])
      setLoading(false)
    }
    load()
  }, [supabase, categoryId, search])

  const filtered = useMemo(() => products, [products])

  async function openDetail(product: ProductData) {
    setDetailLoading(true)
    setSelected(null)
    const { data: detail } = await supabase
      .from('products')
      .select('*, categories(name), profitability(*)')
      .eq('id', product.id)
      .single()
    const { data: listingData } = await supabase
      .from('marketplace_listings')
      .select('*')
      .eq('product_id', product.id)
      .limit(20)
    const { data: insightData } = await supabase
      .from('review_insights')
      .select('*')
      .eq('product_id', product.id)
    setSelected(detail as ProductDetail)
    setListings(listingData ?? [])
    setInsights(insightData ?? [])
    setDetailLoading(false)
  }

  const DetailContent = selected ? (
    <ProductDetailView product={selected} listings={listings} insights={insights} />
  ) : null

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Products</h1>
        <p className="text-sm text-slate-600 md:text-base">Discovered marketplace products</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="search">Search</Label>
          <Input id="search" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11" placeholder="Product name" />
        </div>
        <div className="space-y-2">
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
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No products discovered yet.</p>
          <Link href="/categories">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">Add Seed Terms</Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Avg Price</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Reviews</TableHead>
                  <TableHead>Sellers</TableHead>
                  <TableHead>Last Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => openDetail(p)}>
                    <TableCell className="font-medium">{p.canonical_name}</TableCell>
                    <TableCell>{p.categories?.name}</TableCell>
                    <TableCell>{p.avg_price != null ? formatCurrency(p.avg_price) : '—'}</TableCell>
                    <TableCell>{p.avg_rating?.toFixed(1) ?? '—'}</TableCell>
                    <TableCell>{p.total_reviews ?? 0}</TableCell>
                    <TableCell>{(p as ProductDetail).seller_count ?? '—'}</TableCell>
                    <TableCell>{(p as ProductDetail).last_updated ? new Date((p as ProductDetail).last_updated!).toLocaleDateString('en-IN') : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:hidden sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} onClick={() => openDetail(p)} />
            ))}
          </div>
        </>
      )}

      {detailLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="h-12 w-12 animate-pulse rounded-lg bg-white p-4 shadow-sm" />
        </div>
      )}

      {selected && !isMobile && (
        <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selected.canonical_name}</DialogTitle>
            </DialogHeader>
            {DetailContent}
          </DialogContent>
        </Dialog>
      )}

      {selected && isMobile && (
        <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{selected.canonical_name}</SheetTitle>
            </SheetHeader>
            <div className="mt-4">{DetailContent}</div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

function ProductDetailView({
  product,
  listings,
  insights,
}: {
  product: ProductDetail
  listings: Array<Record<string, unknown>>
  insights: Array<Record<string, unknown>>
}) {
  const profit = product.profitability

  return (
    <Tabs defaultValue="marketplace" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger className="h-11" value="marketplace">Marketplace</TabsTrigger>
        <TabsTrigger className="h-11" value="profitability">Profitability</TabsTrigger>
        <TabsTrigger className="h-11" value="reviews">Reviews</TabsTrigger>
      </TabsList>
      <TabsContent value="marketplace" className="space-y-3 pt-4">
        {listings.length === 0 ? (
          <p className="text-sm text-slate-600">No marketplace listings yet.</p>
        ) : (
          listings.map((l) => (
            <div key={String(l.id)} className="rounded-lg border border-slate-200 p-3 text-sm md:text-base">
              <p className="font-medium">{String(l.listing_title ?? '')}</p>
              <p className="text-slate-600 capitalize">{String(l.marketplace)} · {l.price != null ? formatCurrency(Number(l.price)) : '—'}</p>
            </div>
          ))
        )}
      </TabsContent>
      <TabsContent value="profitability" className="space-y-3 pt-4">
        {!profit ? (
          <p className="text-sm text-slate-600">Profitability not calculated yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 text-sm md:text-base">
            <Info label="Selling Price" value={profit.selling_price != null ? formatCurrency(profit.selling_price) : '—'} />
            <Info label="Supplier Cost" value={profit.supplier_cost != null ? formatCurrency(profit.supplier_cost) : '—'} />
            <Info label="Marketplace Fee" value={profit.marketplace_fee != null ? formatCurrency(profit.marketplace_fee) : '—'} />
            <Info label="Total Cost" value={profit.total_cost != null ? formatCurrency(profit.total_cost) : '—'} />
            <Info label="Profit" value={profit.profit != null ? formatCurrency(profit.profit) : '—'} />
            <div>
              <p className="text-slate-600">Margin</p>
              <MarginBadge margin={profit.margin_pct ?? 0} size="sm" />
            </div>
            <Info label="ROI" value={formatPct(profit.roi_pct ?? 0)} />
          </div>
        )}
      </TabsContent>
      <TabsContent value="reviews" className="space-y-3 pt-4">
        {insights.length === 0 ? (
          <p className="text-sm text-slate-600">No review insights mined yet.</p>
        ) : (
          insights.map((i) => (
            <div key={String(i.id)} className="rounded-lg border border-slate-200 p-3 text-sm md:text-base">
              <p className="font-medium capitalize">{String(i.type)}</p>
              <p className="text-slate-600">{String(i.text)}</p>
            </div>
          ))
        )}
      </TabsContent>
    </Tabs>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-slate-600">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}
