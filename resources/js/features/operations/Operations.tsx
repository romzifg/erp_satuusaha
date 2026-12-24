import { useState, useLayoutEffect, useRef } from 'react'
import { showDialog } from '@/lib/dialog'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { X, CheckCircle, ArrowUpRight } from 'lucide-react'
import { Work } from './Work'
import { Trade } from './Trade'
import { Warehouses } from './Warehouses'
import { Ledger } from './Ledger'
import { today, type Action, type Choice } from './common'
import type { User } from '@/types'
import { Btn } from '@/components/ui'
import { api } from '@/lib/api'
import './operations.css'

const pages: Record<string, [string, string, string[]]> = {
  mine: [
    'Ruang Saya',
    'Jadwal kerja, pengajuan, dan dokumen pribadi.',
    ['Jadwal', 'Pengajuan', 'Slip Gaji', 'Tugas', 'KPI', 'Aset'],
  ],
  team: [
    'Operasional Tim',
    'Atur jadwal dan tinjau pengajuan sebelum membuat slip.',
    ['Jadwal', 'Pengajuan', 'KPI'],
  ],
  payroll: [
    'Payroll',
    'Atur gaji rutin, buat draf per periode, dan catat pembayaran.',
    ['Slip Gaji', 'Master Gaji'],
  ],
  projects: ['Proyek & Tugas', 'Pantau progres dan penanggung jawab setiap pekerjaan.', ['Proyek', 'Tugas']],
  assets: ['Aset Perusahaan', 'Catat aset dan serah terima kepada karyawan.', ['Aset']],
  crm: ['CRM & Peluang', 'Kelola kontak dan tindak lanjut penjualan.', ['Peluang', 'Kontak']],
  billing: [
    'Invoice & Tagihan',
    'Catat piutang pelanggan dan utang kepada pemasok.',
    ['Tagihan', 'Pembayaran', 'Kontak'],
  ],
  warehouses: [
    'Gudang & Transfer',
    'Kasir hanya menjual dari Stok POS. Transfer tidak mengubah jumlah total bahan.',
    ['Persediaan', 'Riwayat'],
  ],
  ledger: [
    'Pembukuan',
    'Ringkasan transaksi yang sudah dibayar dan penyesuaian saldo.',
    ['Ringkasan', 'Jurnal', 'Buku Besar', 'Neraca', 'Anggaran'],
  ],
}
function ChoiceField({
  name,
  label,
  choices,
  initial = '',
  optional,
  onSelect,
}: {
  name: string
  label: string
  choices: Choice[]
  initial?: string | number
  optional?: boolean
  onSelect?: (v: string) => void
}) {
  const [term, setTerm] = useState('')
  const [value, setValue] = useState(String(initial))
  const results = choices.filter(([, text]) => text.toLowerCase().includes(term.trim().toLowerCase()))
  const current = choices.find(([id]) => String(id) === value)
  return (
    <div className="space-y-2 text-sm font-semibold">
      {(choices.length > 10 || ['employee', 'contact_id', 'deal_id'].includes(name)) && (
        <label className="block">
          Cari {label.toLowerCase()}
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault()
            }}
          />
          <span role="status" className="text-xs font-normal">
            {term && (results.length ? results.length + ' hasil' : 'Tidak ada hasil. Ubah pencarian.')}
          </span>
        </label>
      )}
      <label className="block">
        {label}
        <select
          name={name}
          required={!optional}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            onSelect?.(e.target.value)
            setTerm('')
          }}
        >
          <option value="">{optional ? 'Tanpa penanggung jawab' : 'Pilih…'}</option>
          {current && !results.includes(current) && <option value={value}>{current[1]} (terpilih)</option>}
          {results.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
function Editor({ action, close, saved }: { action: Action; close: () => void; saved: () => void }) {
  const [source, setSource] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useLayoutEffect(() => showDialog(ref.current!), [])
  async function submit(form: HTMLFormElement) {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      await api.request({
        url: '/ops/' + action.path,
        method: action.remove ? 'delete' : 'post',
        data: { ...Object.fromEntries(new FormData(form)), ...action.values },
      })
      saved()
    } catch (e) {
      setBusy(false)
      setError(
        isAxiosError(e)
          ? e.response?.data?.message || 'Koneksi terputus. Periksa data sebelum mencoba kembali.'
          : 'Tidak dapat menyimpan.',
      )
    }
  }
  return (
    <dialog
      aria-label={action.label}
      ref={ref}
      className="m-auto max-h-[94dvh] w-[min(94vw,500px)] overflow-hidden rounded-2xl bg-white shadow-xl backdrop:bg-slate-950/45"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form
        className="flex max-h-[94dvh] flex-col"
        onSubmit={(e) => {
          e.preventDefault()
          submit(e.currentTarget)
        }}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-2">
          <h2 className="text-lg font-bold">{action.label}</h2>
          <button
            type="button"
            aria-label="Tutup"
            className="grid size-11 place-items-center"
            disabled={busy}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-5">
          {action.note && (
            <p className="rounded-xl bg-indigo-50 p-3 text-sm leading-6 text-indigo-900">{action.note}</p>
          )}
          {action.fields?.map(([key, label, type, initial, optional]) =>
            Array.isArray(type) ? (
              <ChoiceField
                key={key === 'destination' ? key + source : key}
                name={key}
                label={label}
                choices={key === 'destination' ? type.filter(([id]) => String(id) !== source) : type}
                initial={initial}
                optional={optional}
                onSelect={key === 'source' ? setSource : undefined}
              />
            ) : (
              <label key={key} className="block text-sm font-semibold">
                {label}
                <input
                  list={key === 'category' && action.categories ? 'budget-categories' : undefined}
                  type={type}
                  name={key}
                  defaultValue={initial}
                  required={!optional}
                  min={type === 'number' ? 0 : undefined}
                  step={key === 'qty' ? 0.001 : type === 'number' ? 1 : undefined}
                  maxLength={250}
                />
              </label>
            ),
          )}
          {action.categories && (
            <datalist id="budget-categories">
              {action.categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          )}
        </div>
        <footer className="shrink-0 space-y-3 border-t border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Btn disabled={busy} variant="secondary" type="button" onClick={close}>
              Batal
            </Btn>
            <Btn className="flex-1" variant={action.remove ? 'destructive' : 'primary'} disabled={busy}>
              {busy ? 'Menyimpan…' : action.fields?.length ? 'Simpan' : 'Konfirmasi'}
            </Btn>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
export default function Operations({ area, user }: { area: string; user: User }) {
  const [title, description, tabs] = pages[area]
  const params = new URLSearchParams(window.location.search)
  const [tab, setTab] = useState(tabs.find((t) => t === params.get('tab')) ?? tabs[0])
  const [period, setPeriod] = useState(
    /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('period') ?? '') ? params.get('period')! : today().slice(0, 7),
  )
  const [action, open] = useState<Action>()
  const [saved, show] = useState(false)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['ops', area, user.id, period],
    queryFn: async () => (await api.get('/ops/' + area, { params: { period } })).data,
    gcTime: 0,
  })
  const tools = {
    area,
    user,
    period,
    tab,
    open: (a: Action) => {
      show(false)
      open(a)
    },
  }
  return (
    <div className="ops space-y-4 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 text-slate-600">{description}</p>
        </div>
        {(['Jadwal', 'Pengajuan', 'Slip Gaji', 'KPI', 'Master Gaji'].includes(tab) || area === 'ledger') && (
          <label className="min-w-0 text-xs font-semibold">
            Periode
            <input
              type="month"
              aria-label="Periode"
              value={period}
              onChange={(e) => {
                if (e.target.value) setPeriod(e.target.value)
              }}
            />
          </label>
        )}
      </header>
      {tabs.length > 1 && (
        <nav className="flex flex-wrap gap-1 border-b border-slate-200">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              className="rounded-t-lg border-b-2 border-transparent px-3 font-semibold text-slate-600 aria-pressed:border-indigo-600 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-800"
              onClick={() => {
                setTab(t)
                show(false)
              }}
            >
              {t}
            </button>
          ))}
        </nav>
      )}
      {saved && (
        <p role="status" className="flex items-center gap-2 text-emerald-700">
          <CheckCircle size={16} /> Perubahan tersimpan.
        </p>
      )}
      {query.isError ? (
        <Btn onClick={() => query.refetch()}>
          Gagal memuat. Coba lagi <ArrowUpRight size={16} />
        </Btn>
      ) : !query.data ? (
        <p>Memuat…</p>
      ) : area === 'warehouses' ? (
        <Warehouses {...tools} data={query.data} />
      ) : area === 'ledger' ? (
        <Ledger {...tools} data={query.data} />
      ) : ['crm', 'billing'].includes(area) ? (
        <Trade key={tab} {...tools} data={query.data} />
      ) : (
        <Work key={tab + period} {...tools} data={query.data} />
      )}
      {action && (
        <Editor
          action={action}
          close={() => open(undefined)}
          saved={() => {
            open(undefined)
            show(true)
            client.invalidateQueries({ queryKey: ['alerts'] })
            client.invalidateQueries({ queryKey: ['ops'] })
            client.invalidateQueries({ queryKey: ['business'] })
          }}
        />
      )}
    </div>
  )
}
