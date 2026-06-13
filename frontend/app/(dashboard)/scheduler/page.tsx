// STATUS: COMPLETE
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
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
import JobStatusChip from '@/components/JobStatusChip'

interface JobLog {
  id: string
  job_name: string
  status: 'running' | 'success' | 'error'
  message: string | null
  started_at: string
  finished_at: string | null
}

const JOB_OPTIONS = [
  { id: 'product_discovery', label: 'Product Discovery' },
  { id: 'marketplace_scrape', label: 'Marketplace Scrape' },
  { id: 'trend_analysis', label: 'Trend Analysis' },
  { id: 'review_mining', label: 'Review Mining' },
  { id: 'supplier_search', label: 'Supplier Search' },
  { id: 'profitability_calc', label: 'Profitability Calc' },
  { id: 'community_research', label: 'Community Research' },
  { id: 'opportunity_scoring', label: 'Opportunity Scoring' },
  { id: 'sourcing_recommendations', label: 'Sourcing Recommendations' },
  { id: 'daily_report', label: 'Daily Report' },
]

function formatDuration(started: string, finished: string | null) {
  if (!finished) return '—'
  const ms = new Date(finished).getTime() - new Date(started).getTime()
  const mins = Math.floor(ms / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

export default function SchedulerPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [jobs, setJobs] = useState<JobLog[]>([])
  const [selectedJob, setSelectedJob] = useState('product_discovery')
  const [running, setRunning] = useState(false)
  const [runMessage, setRunMessage] = useState<string | null>(null)
  const [runError, setRunError] = useState<string | null>(null)

  const loadJobs = useCallback(async () => {
    const { data } = await supabase
      .from('job_log')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(20)
    setJobs((data ?? []) as JobLog[])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    loadJobs()

    const channel = supabase
      .channel('job_log_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'job_log' },
        () => {
          loadJobs()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, loadJobs])

  async function handleRunJob(jobName: string) {
    setRunning(true)
    setRunMessage(null)
    setRunError(null)
    try {
      const res = await fetch(`/api/scheduler/run/${jobName}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setRunError(data.error || 'Failed to start job')
        return
      }
      setRunMessage(data.message || `Job "${jobName}" started`)
      setTimeout(loadJobs, 2000)
    } catch {
      setRunError('Could not reach server')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-4 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">Scheduler</h1>
        <p className="text-sm text-slate-600 md:text-base">
          Live job run history — updates automatically
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-medium text-slate-900">Run job manually</p>
        <p className="mt-1 text-sm text-slate-600">
          Use this after a redeploy or when the backend was sleeping on Render free tier.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <label htmlFor="job-select" className="text-sm text-slate-600">
              Job
            </label>
            <Select
              value={selectedJob}
              onValueChange={(value) => {
                if (value) setSelectedJob(value)
              }}
            >
              <SelectTrigger id="job-select" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {JOB_OPTIONS.map((job) => (
                  <SelectItem key={job.id} value={job.id}>
                    {job.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            className="h-11 bg-blue-600 hover:bg-blue-700 sm:min-w-[160px]"
            disabled={running}
            onClick={() => handleRunJob(selectedJob)}
          >
            {running ? 'Starting…' : 'Run job now'}
          </Button>
          <Button
            variant="outline"
            className="h-11 sm:min-w-[160px]"
            disabled={running}
            onClick={() => handleRunJob('product_discovery')}
          >
            Quick: Discovery
          </Button>
        </div>
        {runMessage && (
          <p className="mt-3 text-sm text-green-700">{runMessage}</p>
        )}
        {runError && (
          <p className="mt-3 text-sm text-red-600">{runError}</p>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-200" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm text-slate-600 md:text-base">
            No jobs have run yet. Click &quot;Run job now&quot; above to start product discovery,
            or wait for the automatic schedule after redeploy (~5 seconds).
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="font-medium">{job.job_name}</TableCell>
                    <TableCell>
                      <JobStatusChip
                        status={job.status}
                        jobName=""
                        duration={undefined}
                      />
                      <span className="sr-only">{job.status}</span>
                    </TableCell>
                    <TableCell>{new Date(job.started_at).toLocaleString('en-IN')}</TableCell>
                    <TableCell>{formatDuration(job.started_at, job.finished_at)}</TableCell>
                    <TableCell className="max-w-xs truncate">{job.message ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 sm:hidden">
            {jobs.map((job) => (
              <div key={job.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{job.job_name}</p>
                  <JobStatusChip status={job.status} jobName="" />
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Started: {new Date(job.started_at).toLocaleString('en-IN')}
                </p>
                <p className="text-sm text-slate-600">
                  Duration: {formatDuration(job.started_at, job.finished_at)}
                </p>
                {job.message && <p className="mt-1 text-sm text-slate-600">{job.message}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
