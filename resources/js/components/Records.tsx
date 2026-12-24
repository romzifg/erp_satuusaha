import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn } from './ui'
import { downloadCsv, type Cells } from '@/lib/records'

export function Retry({ label, retry }: { label: string; retry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950"
    >
      <span>{label}</span>
      <Btn size="sm" variant="secondary" type="button" onClick={retry}>
        Coba Lagi
      </Btn>
    </div>
  )
}

export function Pages({
  page,
  total,
  onChange,
}: {
  page: number
  total: number
  onChange: (n: number) => void
}) {
  if (total <= 1) return null
  return (
    <nav aria-label="Halaman data" className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <Btn size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Sebelumnya
      </Btn>
      <span aria-live="polite">
        {page} / {total}
      </span>
      <Btn size="sm" variant="secondary" disabled={page >= total} onClick={() => onChange(page + 1)}>
        Berikutnya
      </Btn>
    </nav>
  )
}

export function ExportCsv({
  name,
  rows,
  disabled,
}: {
  name: string
  rows: () => Promise<Cells[]> | Cells[]
  disabled?: boolean
}) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  async function run() {
    setPending(true)
    setMessage('')
    try {
      const data = await rows()
      if (data.length <= 1) setMessage('Tidak ada data untuk diekspor.')
      else downloadCsv(name, data)
    } catch {
      setMessage('Unduhan gagal. Periksa koneksi dan coba lagi.')
    } finally {
      setPending(false)
    }
  }
  return (
    <div>
      <Btn variant="secondary" size="sm" disabled={pending || disabled} onClick={run}>
        <Download size={16} />
        {pending ? 'Menyiapkan…' : 'Ekspor CSV'}
      </Btn>
      {message && (
        <p role="status" className="mt-1 text-sm text-amber-800">
          {message}
        </p>
      )}
    </div>
  )
}
