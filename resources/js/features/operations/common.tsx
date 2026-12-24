import { useState, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Inbox, Printer } from 'lucide-react'
import type { User } from '@/types'
import { Btn } from '@/components/ui'
export const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
export const date = (day: string) =>
  new Date(day.slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export type Choice = [string | number, string]
export type Field =
  [string, string, string | Choice[]] | [string, string, string | Choice[], string | number, boolean?]
export interface Action {
  label: string
  categories?: string[]
  path: string
  fields?: Field[]
  values?: Record<string, string | number | number[]>
  note?: string
  remove?: boolean
}
export type Tools = { area: string; period: string; tab: string; user: User; open: (a: Action) => void }
export function Card({
  title,
  detail,
  badge,
  children,
}: {
  title: string
  detail?: string
  badge?: string
  children?: ReactNode
}) {
  return (
    <article className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-36">
          <h3 className="font-bold text-slate-900">{title}</h3>
          {detail && <p className="mt-1 text-sm text-slate-500">{detail}</p>}
        </div>
        {badge && (
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800">
            {badge}
          </span>
        )}
      </header>
      {children}
    </article>
  )
}
export function ListSearch({
  label,
  value,
  change,
}: {
  label: string
  value: string
  change: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 basis-52 text-sm font-semibold">
        {label}
        <input type="search" value={value} onChange={(e) => change(e.target.value)} />
      </label>
      {value && (
        <Btn variant="secondary" onClick={() => change('')}>
          Hapus Pencarian
        </Btn>
      )}
    </div>
  )
}
export function List({ children, filtered = false }: { children: ReactNode[]; filtered?: boolean }) {
  return children.length ? (
    <div className="grid items-start gap-3 xl:grid-cols-2">{children}</div>
  ) : (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center text-sm text-slate-500">
      <Inbox className="mx-auto mb-2 text-slate-400" />
      {filtered ? 'Tidak ada hasil yang sesuai.' : 'Belum ada data di sini.'}
    </div>
  )
}
export function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2">
      <span className="text-slate-600">{label}</span>
      <b>{value}</b>
    </div>
  )
}
export function Print({ title, children }: { title: string; children: ReactNode }) {
  const [print, setPrint] = useState(false)
  useEffect(() => {
    if (!print) return
    const frame = requestAnimationFrame(() => {
      window.print()
      setPrint(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [print])
  return (
    <>
      <Btn variant="outline" onClick={() => setPrint(true)}>
        <Printer size={16} />
        Cetak / PDF
      </Btn>
      {print &&
        createPortal(
          <div id="ops-print">
            <h1 className="mb-5 text-2xl font-bold">{title}</h1>
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}

export function token() {
  const raw = crypto.getRandomValues(new Uint8Array(16))
  raw[6] = (raw[6] & 15) | 64
  raw[8] = (raw[8] & 63) | 128
  return Array.from(
    raw,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}
