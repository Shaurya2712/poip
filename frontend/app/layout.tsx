// STATUS: COMPLETE
import type { Metadata } from 'next'
import './globals.css'
import SupabaseProvider from '@/components/SupabaseProvider'

export const metadata: Metadata = {
  title: 'POIP — Product Opportunity Intelligence Platform',
  description: 'Autonomous product research for Indian e-commerce sellers',
}

export const dynamic = 'force-dynamic'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50">
        <SupabaseProvider>{children}</SupabaseProvider>
      </body>
    </html>
  )
}
