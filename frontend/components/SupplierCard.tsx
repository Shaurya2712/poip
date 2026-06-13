// STATUS: COMPLETE
'use client'

import { MapPin, Copy } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatCurrency } from '@/lib/utils'

export interface SupplierData {
  id: string
  supplier_name?: string | null
  location?: string | null
  product_cost?: number | null
  moq?: number | null
  supplier_confidence?: number | null
  contact?: string | null
  products?: { canonical_name?: string } | null
}

interface SupplierCardProps {
  supplier: SupplierData
}

export default function SupplierCard({ supplier }: SupplierCardProps) {
  const confidence = supplier.supplier_confidence ?? 0

  async function copyContact() {
    const text = supplier.contact || `${supplier.supplier_name} — ${supplier.location ?? 'India'}`
    await navigator.clipboard.writeText(text)
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base md:text-lg">
          {supplier.supplier_name ?? 'Unknown Supplier'}
        </CardTitle>
        {supplier.products?.canonical_name && (
          <p className="text-sm text-slate-600">{supplier.products.canonical_name}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm md:text-base">
        <div className="flex items-center gap-2 text-slate-600">
          <MapPin className="h-4 w-4 shrink-0" />
          <span>{supplier.location ?? 'India'}</span>
        </div>
        {supplier.product_cost != null && (
          <p className="font-medium">{formatCurrency(supplier.product_cost)}</p>
        )}
        {supplier.moq != null && (
          <Badge variant="outline" className="text-sm">
            MOQ: {supplier.moq} units
          </Badge>
        )}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Confidence</span>
            <span className="font-medium">{Math.round(confidence)}%</span>
          </div>
          <Progress value={confidence} className="h-2" />
        </div>
        <Button
          variant="outline"
          onClick={copyContact}
          className="h-11 w-full gap-2"
        >
          <Copy className="h-4 w-4" />
          Copy Contact
        </Button>
      </CardContent>
    </Card>
  )
}
