import { NextResponse } from 'next/server'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ jobName: string }> }
) {
  const { jobName } = await params
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'
  const secret = process.env.BACKEND_SECRET

  if (!secret) {
    return NextResponse.json(
      { error: 'BACKEND_SECRET is not configured on the frontend server' },
      { status: 500 }
    )
  }

  try {
    const res = await fetch(`${backendUrl}/api/scheduler/run/${encodeURIComponent(jobName)}`, {
      method: 'POST',
      headers: { 'X-Backend-Secret': secret },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data.detail || data.error || 'Failed to start job' },
        { status: res.status }
      )
    }
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ error: 'Could not reach backend' }, { status: 502 })
  }
}
