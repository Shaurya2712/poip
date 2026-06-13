// STATUS: COMPLETE
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
interface CategorySeederProps {
  categoryId: string
  onSuccess?: () => void
}

export default function CategorySeeder({ categoryId, onSuccess }: CategorySeederProps) {
  const [terms, setTerms] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const lineCount = terms.split('\n').filter((l) => l.trim()).length

  async function handleSubmit() {
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'
      const termList = terms.split('\n').map((t) => t.trim()).filter(Boolean)
      const res = await fetch(`${backendUrl}/api/categories/${categoryId}/seeds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ terms: termList }),
      })
      if (!res.ok) throw new Error('Failed to add seed terms')
      const data = await res.json()
      setSuccess(`Added ${data.inserted} seed term${data.inserted === 1 ? '' : 's'}`)
      setTerms('')
      onSuccess?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor={`seeds-${categoryId}`}>Seed terms (one per line, max 500)</Label>
        <textarea
          id={`seeds-${categoryId}`}
          value={terms}
          onChange={(e) => setTerms(e.target.value.split('\n').slice(0, 500).join('\n'))}
          rows={6}
          className="w-full rounded-md border border-slate-200 bg-white p-3 text-sm md:text-base"
          placeholder="home decor wall art&#10;kitchen organizer&#10;..."
        />
        <p className="text-sm text-slate-600">{lineCount} / 500 terms</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">{success}</p>}
      <Button
        onClick={handleSubmit}
        disabled={loading || lineCount === 0}
        className="h-11 bg-blue-600 hover:bg-blue-700"
      >
        {loading ? 'Submitting…' : 'Submit Seed Terms'}
      </Button>
    </div>
  )
}
