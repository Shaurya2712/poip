// STATUS: COMPLETE
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatCurrency, formatPct, getMarginColor, cn } from '@/lib/utils'

interface CalcResult {
  marketplace_fee: number
  total_cost: number
  profit: number
  margin_pct: number
  roi_pct: number
}

export default function MarginCalculator() {
  const [productName, setProductName] = useState('')
  const [supplierCost, setSupplierCost] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')
  const [marketplace, setMarketplace] = useState('amazon')
  const [shippingCost, setShippingCost] = useState('40')
  const [packagingCost, setPackagingCost] = useState('20')
  const [adsCost, setAdsCost] = useState('25')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CalcResult | null>(null)

  async function handleCalculate() {
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'
      const res = await fetch(`${backendUrl}/api/profitability/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_name: productName || 'Product',
          supplier_cost: parseFloat(supplierCost) || 0,
          selling_price: parseFloat(sellingPrice) || 0,
          marketplace,
          shipping_cost: parseFloat(shippingCost) || 0,
          packaging_cost: parseFloat(packagingCost) || 0,
          ads_cost: parseFloat(adsCost) || 0,
        }),
      })
      if (!res.ok) throw new Error('Calculation failed. Check backend connection.')
      const data = await res.json()
      setResult(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Calculation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Margin Calculator</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="productName">Product Name</Label>
            <Input id="productName" value={productName} onChange={(e) => setProductName(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplierCost">Supplier Cost (₹)</Label>
            <Input id="supplierCost" type="number" value={supplierCost} onChange={(e) => setSupplierCost(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sellingPrice">Selling Price (₹)</Label>
            <Input id="sellingPrice" type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label>Marketplace</Label>
            <Select value={marketplace} onValueChange={(v) => setMarketplace(v ?? 'amazon')}>
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="amazon">Amazon</SelectItem>
                <SelectItem value="flipkart">Flipkart</SelectItem>
                <SelectItem value="meesho">Meesho</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="shippingCost">Shipping Cost (₹)</Label>
            <Input id="shippingCost" type="number" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="packagingCost">Packaging Cost (₹)</Label>
            <Input id="packagingCost" type="number" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adsCost">Ads Cost (₹)</Label>
            <Input id="adsCost" type="number" value={adsCost} onChange={(e) => setAdsCost(e.target.value)} className="h-11" />
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button onClick={handleCalculate} disabled={loading} className="h-11 bg-blue-600 hover:bg-blue-700">
          {loading ? 'Calculating…' : 'Calculate'}
        </Button>
        {result && (
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-5 md:grid-cols-3">
            <ResultItem label="Marketplace Fee" value={formatCurrency(result.marketplace_fee)} />
            <ResultItem label="Total Cost" value={formatCurrency(result.total_cost)} />
            <ResultItem label="Profit" value={formatCurrency(result.profit)} />
            <ResultItem label="Margin" value={formatPct(result.margin_pct)} highlight={result.margin_pct} />
            <ResultItem label="ROI" value={formatPct(result.roi_pct)} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ResultItem({ label, value, highlight }: { label: string; value: string; highlight?: number }) {
  return (
    <div>
      <p className="text-sm text-slate-600">{label}</p>
      <p className={cn('text-base font-semibold md:text-lg', highlight != null && getMarginColor(highlight))}>
        {value}
      </p>
    </div>
  )
}
