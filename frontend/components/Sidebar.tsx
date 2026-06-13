// STATUS: COMPLETE
'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Home,
  TrendingUp,
  Package,
  Truck,
  MoreHorizontal,
  BarChart3,
  Users,
  FolderTree,
  FileText,
  Clock,
  LogOut,
  IndianRupee,
  Swords,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useState } from 'react'

const mainNav = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/opportunities', label: 'Opportunities', icon: TrendingUp },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/trends', label: 'Trends', icon: BarChart3 },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/margins', label: 'Margins', icon: IndianRupee },
  { href: '/competition', label: 'Competition', icon: Swords },
  { href: '/community', label: 'Community', icon: Users },
  { href: '/categories', label: 'Categories', icon: FolderTree },
  { href: '/reports', label: 'Reports', icon: FileText },
  { href: '/scheduler', label: 'Scheduler', icon: Clock },
]

const mobileTabs = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/opportunities', label: 'Opportunities', icon: TrendingUp },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
]

const moreLinks = mainNav.filter((item) => !mobileTabs.some((t) => t.href === item.href))

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  active: boolean
  onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors md:text-base',
        active ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span>{label}</span>
    </Link>
  )
}

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [moreOpen, setMoreOpen] = useState(false)

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <>
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-60 flex-col bg-slate-900 md:flex">
        <div className="border-b border-slate-800 p-4">
          <p className="text-lg font-semibold text-white">POIP</p>
          <p className="text-sm text-slate-400">Product Intelligence</p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {mainNav.map((item) => (
            <NavLink key={item.href} {...item} active={isActive(item.href)} />
          ))}
        </nav>
        <div className="border-t border-slate-800 p-3">
          <Button
            variant="ghost"
            onClick={handleSignOut}
            className="h-11 w-full justify-start gap-3 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-5 w-5" />
            Sign Out
          </Button>
        </div>
      </aside>

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white md:hidden">
        <div className="grid grid-cols-5">
          {mobileTabs.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-h-11 flex-col items-center justify-center gap-0.5 py-2 text-sm',
                  active ? 'text-blue-600' : 'text-slate-600'
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate px-1">{item.label.split(' ')[0]}</span>
              </Link>
            )
          })}
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger
              className={cn(
                'flex min-h-11 flex-col items-center justify-center gap-0.5 py-2 text-sm',
                moreLinks.some((l) => isActive(l.href)) ? 'text-blue-600' : 'text-slate-600'
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span>More</span>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-xl bg-white p-4">
              <SheetHeader>
                <SheetTitle>More Navigation</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-1">
                {moreLinks.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm',
                        isActive(item.href) ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {item.label}
                    </Link>
                  )
                })}
                <Button
                  variant="outline"
                  onClick={() => {
                    setMoreOpen(false)
                    handleSignOut()
                  }}
                  className="mt-4 h-11 w-full justify-start gap-3"
                >
                  <LogOut className="h-5 w-5" />
                  Sign Out
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </>
  )
}
