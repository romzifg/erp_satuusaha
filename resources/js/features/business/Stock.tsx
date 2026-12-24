import { Modal } from '@/components/ui'
import { useId, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { api } from '@/lib/api'
import { Panel, when, useData } from './shared'
import type { Material } from './Inventory'

const kinds = {
  in: 'Masuk',
  out: 'Keluar',
  adjustment: 'Penyesuaian',
  sale: 'Penjualan',
  transfer: 'Transfer',
}

interface Movement {
  id: number
  kind: keyof typeof kinds
  delta: string
  name: string
  unit: string
  note: string
  created: string
  operator: string
  sale?: number
}

const format = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })

export function StockDialog({
  item,
  close,
  refresh,
}: {
  item: Material
  close: () => void
  refresh: () => Promise<unknown>
}) {
  const formId = useId()
  const [kind, setKind] = useState('in')
  const [qty, setQty] = useState('')
  const adjustment = kind === 'adjustment'
  const before = Math.round(item.stock * 1000)
  const amount = Math.round(Number(qty) * 1000)
  const after = adjustment ? amount : before + (kind === 'in' ? amount : -amount)
  const invalid = after < 0 || after === before
  const save = useMutation({
    mutationFn: (note: string) =>
      api.post('/business/stock', {
        id: item.id,
        note,
        ...(adjustment ? { target: Number(qty), expected: item.stock } : { delta: (after - before) / 1000 }),
      }),
    onSuccess: async () => {
      await refresh()
      close()
    },
  })
  const response = isAxiosError(save.error) ? save.error.response : undefined
  return (
    <Modal
      open
      title="Atur Stok"
      size="sm"
      onClose={close}
      busy={save.isPending}
      footer={
        <>
          <button type="button" disabled={save.isPending} onClick={close}>
            Batal
          </button>
          <button
            form={formId}
            type="submit"
            className="primary flex-1"
            disabled={!qty || invalid || save.isPending || response?.status === 409}
          >
            {save.isPending ? 'Menyimpan…' : 'Simpan Stok'}
          </button>
        </>
      }
    >
      <div className="mb-4 rounded-xl bg-indigo-50 p-3 text-indigo-950">
        <b>{item.name}</b>
        <p>
          Stok saat ini · {format(item.stock)} {item.unit}
        </p>
      </div>
      <form
        id={formId}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!save.isPending && !invalid && qty)
            save.mutate(String(new FormData(e.currentTarget).get('note')).trim())
        }}
      >
        <label>
          Jenis transaksi
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value)
              setQty('')
              save.reset()
            }}
            disabled={save.isPending}
          >
            <option value="in">Stok Masuk</option>
            <option value="out">Stok Keluar</option>
            <option value="adjustment">Penyesuaian Stok</option>
          </select>
        </label>
        <label>
          {adjustment ? 'Jumlah fisik akhir' : 'Jumlah ' + (kind === 'in' ? 'masuk' : 'keluar')} ({item.unit})
          <input
            type="number"
            inputMode="decimal"
            min={adjustment ? 0 : 0.001}
            max={1000000000}
            step="0.001"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <p aria-live="polite" className={invalid && qty ? 'text-rose-700' : 'text-slate-600'}>
          {!qty
            ? adjustment
              ? 'Masukkan hasil hitung fisik, termasuk jika stok habis.'
              : 'Masukkan jumlah untuk melihat stok akhir.'
            : after < 0
              ? 'Stok tidak cukup.'
              : after === before
                ? 'Stok tidak berubah.'
                : 'Stok akhir ' +
                  format(after / 1000) +
                  ' ' +
                  item.unit +
                  ' (' +
                  (after > before ? '+' : '') +
                  format((after - before) / 1000) +
                  ')'}
        </p>
        <label>
          Keterangan
          <input
            name="note"
            required
            pattern=".*\S.*"
            maxLength={250}
            placeholder={
              adjustment ? 'Contoh: Stok opname' : kind === 'in' ? 'Contoh: Pembelian' : 'Contoh: Bahan rusak'
            }
          />
        </label>
        {save.error && (
          <div role="alert" className="text-rose-700">
            {response?.data?.message || 'Gagal menyimpan. Periksa koneksi dan stok sebelum mencoba lagi.'}
            {response?.status === 409 && (
              <button
                type="button"
                onClick={async () => {
                  await refresh()
                  close()
                }}
              >
                Muat ulang
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}

const empty = { material: '', kind: '', from: '', to: '' }

export function StockHistory({ materials, initial }: { materials: Material[]; initial: string }) {
  const [filters, setFilters] = useState({ ...empty, material: initial })
  const [showFilters, setShowFilters] = useState(false)
  const summary = [
    materials.find((m) => String(m.id) === filters.material)?.name || 'Semua bahan',
    kinds[filters.kind as keyof typeof kinds],
    filters.from && 'Dari ' + filters.from,
    filters.to && 'Sampai ' + filters.to,
  ]
    .filter(Boolean)
    .join(' · ')
  const [page, setPage] = useState(1)
  const top = useRef<HTMLDivElement>(null)
  const update = (change: Partial<typeof empty>) => {
    setFilters({ ...filters, ...change })
    setPage(1)
  }
  const go = (next: number) => {
    setPage(next)
    top.current?.scrollIntoView({ block: 'start' })
  }
  const params = new URLSearchParams({ ...filters, page: String(page) })
  const { data, status } = useData<{ data: Movement[]; total: number; last_page: number }>(
    'movements?' + params,
  )
  return (
    <div ref={top} className="scroll-mt-24">
      <Panel title="Riwayat Stok">
        <div className="mb-3 flex items-center justify-between gap-2 lg:hidden">
          <span className="font-semibold text-indigo-700">{summary}</span>
          <button
            className="shrink-0"
            aria-expanded={showFilters}
            aria-controls="stock-filters"
            onClick={() => setShowFilters(!showFilters)}
          >
            {showFilters ? 'Tutup Filter' : 'Filter'}
          </button>
        </div>
        <div
          id="stock-filters"
          className={
            (showFilters ? 'grid' : 'hidden') + ' grid-cols-2 items-end gap-3 lg:grid lg:grid-cols-5'
          }
        >
          <label className="col-span-2 lg:col-span-1">
            Bahan
            <select value={filters.material} onChange={(e) => update({ material: e.target.value })}>
              <option value="">Semua bahan</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 lg:col-span-1">
            Jenis transaksi
            <select value={filters.kind} onChange={(e) => update({ kind: e.target.value })}>
              <option value="">Semua jenis</option>
              {Object.entries(kinds).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 max-[420px]:col-span-2">
            Dari tanggal
            <input
              type="date"
              value={filters.from}
              max={filters.to}
              onChange={(e) => update({ from: e.target.value })}
            />
          </label>
          <label className="min-w-0 max-[420px]:col-span-2">
            Sampai tanggal
            <input
              type="date"
              value={filters.to}
              min={filters.from}
              onChange={(e) => update({ to: e.target.value })}
            />
          </label>
          <button className="col-span-2 lg:col-span-1" onClick={() => update(empty)}>
            Reset Filter
          </button>
        </div>
        <div className="mt-4" aria-live="polite">
          {status}
          {data && (
            <p className="text-slate-500">
              {data.total ? data.total + ' transaksi' : 'Tidak ada transaksi yang sesuai.'}
            </p>
          )}
        </div>
        {data?.data.map((m) => (
          <div className="row" key={m.id}>
            <div className="min-w-0">
              <b>{m.name}</b>
              <p>
                <span className="font-semibold text-indigo-700">{kinds[m.kind]}</span> · {m.note}{' '}
                {m.sale && '#' + m.sale}
              </p>
              <small>
                {when(m.created)} · {m.operator}
              </small>
            </div>
            <strong
              className={
                'max-w-[40%] shrink-0 text-right ' +
                (Number(m.delta) > 0 ? 'text-emerald-700' : 'text-rose-700')
              }
            >
              {Number(m.delta) > 0 ? '+' : ''}
              {format(Number(m.delta))} {m.unit}
            </strong>
          </div>
        ))}
        {data && data.last_page > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              Sebelumnya
            </button>
            <span>
              {page} / {data.last_page}
            </span>
            <button disabled={page >= data.last_page} onClick={() => go(page + 1)}>
              Berikutnya
            </button>
          </div>
        )}
      </Panel>
    </div>
  )
}
