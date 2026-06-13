// STATUS: COMPLETE
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import CategorySeeder from '@/components/CategorySeeder'

interface CategoryRow {
  id: string
  name: string
  priority: number
  enabled: boolean
  seed_count?: number
}

export default function CategoriesPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [newName, setNewName] = useState('')
  const [newPriority, setNewPriority] = useState('5')
  const [addOpen, setAddOpen] = useState(false)
  const [seedCategoryId, setSeedCategoryId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const loadCategories = useCallback(async () => {
    setLoading(true)
    const { data: cats } = await supabase.from('categories').select('*').order('priority', { ascending: false })
    const withCounts = await Promise.all(
      (cats ?? []).map(async (cat) => {
        const { count } = await supabase
          .from('seed_terms')
          .select('id', { count: 'exact', head: true })
          .eq('category_id', cat.id)
        return { ...cat, seed_count: count ?? 0 }
      })
    )
    setCategories(withCounts)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  async function toggleEnabled(cat: CategoryRow) {
    await supabase.from('categories').update({ enabled: !cat.enabled }).eq('id', cat.id)
    loadCategories()
  }

  async function addCategory() {
    if (!newName.trim()) return
    setAdding(true)
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'
    try {
      await fetch(`${backendUrl}/api/categories/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), priority: parseInt(newPriority, 10) || 5 }),
      })
    } catch {
      await supabase.from('categories').insert({ name: newName.trim(), priority: parseInt(newPriority, 10) || 5 })
    }
    setNewName('')
    setAddOpen(false)
    setAdding(false)
    loadCategories()
  }

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">Categories</h1>
          <p className="text-sm text-slate-600 md:text-base">Manage product categories and seed terms</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger>
            <Button className="h-11 bg-blue-600 hover:bg-blue-700">Add Category</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Category</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="catName">Name</Label>
                <Input id="catName" value={newName} onChange={(e) => setNewName(e.target.value)} className="h-11" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="catPriority">Priority (1-10)</Label>
                <Input id="catPriority" type="number" value={newPriority} onChange={(e) => setNewPriority(e.target.value)} className="h-11" />
              </div>
              <Button onClick={addCategory} disabled={adding || !newName.trim()} className="h-11 w-full bg-blue-600 hover:bg-blue-700">
                {adding ? 'Adding…' : 'Create Category'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">No categories yet — add your first category.</p>
          <Button onClick={() => setAddOpen(true)} className="mt-4 h-11 bg-blue-600 hover:bg-blue-700">
            Add Category
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{cat.name}</CardTitle>
                  <Badge variant={cat.enabled ? 'default' : 'outline'}>
                    {cat.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <CardDescription>
                  Priority {cat.priority} · {cat.seed_count} seed terms
                </CardDescription>
              </CardHeader>
              <CardFooter className="flex-col sm:flex-row">
                <Button variant="outline" onClick={() => toggleEnabled(cat)} className="w-full sm:w-auto">
                  {cat.enabled ? 'Disable' : 'Enable'}
                </Button>
                <Dialog open={seedCategoryId === cat.id} onOpenChange={(open) => setSeedCategoryId(open ? cat.id : null)}>
                  <DialogTrigger>
                    <Button className="w-full sm:w-auto">Add Seed Terms</Button>
                  </DialogTrigger>
                    <DialogContent className="max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Seed Terms — {cat.name}</DialogTitle>
                      </DialogHeader>
                      <CategorySeeder categoryId={cat.id} onSuccess={loadCategories} />
                    </DialogContent>
                  </Dialog>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
