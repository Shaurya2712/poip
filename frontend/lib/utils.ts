// STATUS: COMPLETE
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getScoreColor(score: number) {
  if (score >= 250) return 'text-green-700 bg-green-50 border-green-200'
  if (score >= 150) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-red-700 bg-red-50 border-red-200'
}

export function getMarginColor(margin: number) {
  if (margin >= 35) return 'text-green-700'
  if (margin >= 20) return 'text-amber-700'
  return 'text-red-600'
}

export function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatPct(value: number) {
  return `${value.toFixed(1)}%`
}
