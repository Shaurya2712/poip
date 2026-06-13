// STATUS: COMPLETE
'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import SupplierCard, { type SupplierData } from '@/components/SupplierCard'

interface Category {
  id: string
  name: string
}

export default function SuppliersPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [suppliers, setSuppliers] = useState<SupplierData[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('all')
  const [productFilter, setProductFilter] = useState('all')
  const [products, setProducts] = useState<Array<{ id: string; canonical_name: string }>>([])

  useEffect(() => {
    supabase.from('categories').select('id, name').order('name').then(({ data }) => setCategories(data ?? []))
    supabase.from('products').select('id, canonical_name').order('canonical_name').limit(200).then(({ data }) => setProducts(data ?? []))
  }, [supabase])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let query = supabase
        .from('suppliers')
        .select('*, products(canonical_name, category_id)')
        .order('supplier_confidence', { ascending: false })
        .limit(100)
      if (productFilter !== 'all') query = query.eq('product_id', productFilter)
      const { data } = await query
      setSuppliers((data ?? []) as SupplierData[])
      setLoading(false)
    }
    load()
  }, [supabase, productFilter])

  const filtered = useMemo(() => {
    if (categoryId === 'all') return suppliers
    return suppliers.filter((s) => {
      const product = s.products as { category_id?: string } | null
      return product?.category_id === categoryId
    })
  }, [suppliers, categoryId])

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Suppliers</h1>
        <p className="text-sm text-slate-600 md:text-base">IndiaMART sourcing options</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
        <div className="space-y-2">
          <Label>Product</Label>
          <Select value={productFilter} onValueChange={(v) => setProductFilter(v ?? 'all')}>
            <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All products</SelectItem>
              {products.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.canonical_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No suppliers found yet.</p>
          <Link href="/products">
            <Button className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">View Products</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <SupplierCard key={s.id} supplier={s} />
          ))}
        </div>
      )}
    </div>
  )
}
