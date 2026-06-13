// STATUS: COMPLETE
import Sidebar from '@/components/Sidebar'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <main className="min-h-screen bg-slate-50 pb-24 md:ml-60 md:pb-8">
        {children}
      </main>
    </div>
  )
}
