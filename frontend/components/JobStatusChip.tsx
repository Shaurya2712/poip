// STATUS: COMPLETE
import { Check, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface JobStatusChipProps {
  status: 'running' | 'success' | 'error'
  jobName?: string
  duration?: string
}

const statusStyles = {
  running: 'border-blue-200 bg-blue-50 text-blue-700',
  success: 'border-green-200 bg-green-50 text-green-700',
  error: 'border-red-200 bg-red-50 text-red-700',
}

export default function JobStatusChip({ status, jobName, duration }: JobStatusChipProps) {
  return (
    <div
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm shadow-sm',
        statusStyles[status]
      )}
    >
      {status === 'running' && <Loader2 className="h-4 w-4 animate-spin" />}
      {status === 'success' && <Check className="h-4 w-4" />}
      {status === 'error' && <X className="h-4 w-4" />}
      {jobName ? <span className="font-medium">{jobName}</span> : (
        <span className="font-medium capitalize">{status}</span>
      )}
      {duration && <span className="text-slate-600">({duration})</span>}
    </div>
  )
}
