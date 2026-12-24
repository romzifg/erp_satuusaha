import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmtTime(d: Date): string {
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

export function fmtShort(s: string): string {
  return new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const LEAVE_LABELS: Record<string, string> = {
  annual: 'Cuti Tahunan',
  marriage: 'Cuti Menikah',
  sick: 'Cuti Sakit',
  emergency: 'Cuti Darurat',
  maternity: 'Cuti Melahirkan',
  paternity: 'Cuti Ayah',
  unpaid: 'Cuti Tanpa Gaji',
}

export type StatusKey = 'present' | 'absent' | 'late' | 'leave' | 'approved' | 'pending' | 'rejected' | 'waiting' | 'cancelled' | 'WFO' | 'WFA' | 'USER' | 'HR'

export const STATUS_CONFIG: Record<StatusKey, { label: string; bg: string; text: string; dot: string; border: string }> = {
  present: { label: 'Hadir', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', border: 'border-emerald-200' },
  absent: { label: 'Absen', bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500', border: 'border-red-200' },
  late: { label: 'Terlambat', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', border: 'border-amber-200' },
  leave: { label: 'Cuti', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', border: 'border-blue-200' },
  approved: { label: 'Disetujui', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', border: 'border-emerald-200' },
  pending: { label: 'Pending', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', border: 'border-amber-200' },
  rejected: { label: 'Ditolak', bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500', border: 'border-red-200' },
  waiting: { label: 'Menunggu', bg: 'bg-gray-50', text: 'text-gray-400', dot: 'bg-gray-300', border: 'border-gray-200' },
  cancelled: { label: 'Dibatalkan', bg: 'bg-gray-50', text: 'text-gray-400', dot: 'bg-gray-300', border: 'border-gray-200' },
  WFO: { label: 'WFO', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', border: 'border-blue-200' },
  WFA: { label: 'WFA', bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500', border: 'border-violet-200' },
  USER: { label: 'User', bg: 'bg-gray-50', text: 'text-gray-500', dot: 'bg-gray-400', border: 'border-gray-200' },
  HR: { label: 'HR', bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500', border: 'border-violet-200' },
}
