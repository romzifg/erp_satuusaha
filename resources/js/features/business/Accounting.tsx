import { Modal } from '@/components/ui'
import { useId, useState } from 'react'
import { money, number, Panel, Field, useData } from './shared'

interface Report {
  orders: string
  revenue: string
  cost: string
  gross: string
  profit: string
  income: string
  expenses: string
  entries: { id: number; day: string; kind: string; category: string; note: string; amount: number }[]
}
export function Accounting({ canPost }: { canPost: boolean }) {
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
  const [range, setRange] = useState({ from: today.slice(0, 8) + '01', to: today })
  const formId = useId()
  const [open, setOpen] = useState(false)
  const { data, status, busy, post, resetStatus } = useData<Report>(
    'report?from=' + range.from + '&to=' + range.to,
  )
  const cancel = () => {
    resetStatus()
    setOpen(false)
  }
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          setRange({ from: String(f.get('from')), to: String(f.get('to')) })
        }}
      >
        <Field type="date" name="from" title="Mulai (WIB)" value={range.from} />
        <Field type="date" name="to" title="Sampai (WIB)" value={range.to} />
        <button disabled={busy}>Terapkan Filter</button>
        {canPost && data && (
          <button
            type="button"
            aria-haspopup="dialog"
            className="primary sm:ml-auto"
            onClick={() => {
              resetStatus()
              setOpen(true)
            }}
          >
            Tambah Catatan
          </button>
        )}
      </form>
      {!open && status}
      {data && (
        <>
          <Panel title={'Laba rugi · ' + range.from + ' sampai ' + range.to}>
            <div className="rounded-xl bg-[#11142d] p-5 text-white">
              <p className="text-indigo-200">{Number(data.profit) < 0 ? 'Rugi' : 'Laba'} bersih</p>
              <p className="my-2 text-3xl font-bold tracking-tight">{money(data.profit)}</p>
              <p className="text-xs text-indigo-200">{data.orders} transaksi POS</p>
            </div>
            <div className="row">
              Penjualan POS <b>{money(data.revenue)}</b>
            </div>
            <div className="row">
              Harga pokok penjualan <span>− {money(data.cost)}</span>
            </div>
            <div className="row font-bold text-indigo-700">
              Laba kotor <span>{money(data.gross)}</span>
            </div>
            <div className="row">
              Pendapatan lain <span>+ {money(data.income)}</span>
            </div>
            <div className="row">
              Beban <span>− {money(data.expenses)}</span>
            </div>
            <small>
              Harga pokok mengikuti resep dan harga bahan saat transaksi. Hindari mencatat ulang biaya bahan
              yang sudah masuk HPP.
            </small>
          </Panel>
          {canPost && (
            <Modal
              footer={
                <>
                  <button type="button" disabled={busy} onClick={cancel}>
                    Batal
                  </button>
                  <button type="submit" form={formId} className="primary" disabled={busy}>
                    Simpan catatan
                  </button>
                </>
              }
              open={open}
              onClose={cancel}
              busy={busy}
              title="Tambah Catatan Keuangan"
            >
              <form
                id={formId}
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = e.currentTarget,
                    f = new FormData(form)
                  post(
                    'entries',
                    {
                      day: f.get('day'),
                      kind: f.get('kind'),
                      category: f.get('category'),
                      note: f.get('note'),
                      amount: number(f, 'amount'),
                    },
                    () => setOpen(false),
                  )
                }}
              >
                <label>
                  Tanggal
                  <input
                    name="day"
                    type="date"
                    required
                    min={range.from}
                    max={range.to}
                    defaultValue={range.to}
                    key={range.to}
                  />
                </label>
                <label>
                  Jenis
                  <select name="kind">
                    <option>Beban</option>
                    <option value="Pendapatan">Pendapatan lain</option>
                  </select>
                </label>
                <label>
                  Kategori
                  <input name="category" required maxLength={250} list="entry-categories" />
                </label>
                <datalist id="entry-categories">
                  {Array.from(new Set(data.entries.map((e) => e.category))).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <Field title="Nominal (Rp)" name="amount" type="number" min={1} />
                <Field title="Keterangan (opsional)" name="note" optional />
                {status}
              </form>
            </Modal>
          )}
          <Panel title="Pendapatan lain dan beban">
            {!data.entries.length && 'Belum ada catatan pada periode ini.'}
            {data.entries.map((e) => (
              <div className="row" key={e.id}>
                <span>
                  <b>{e.category}</b> · {e.kind}
                  <small>
                    {e.day} {e.note}
                  </small>
                </span>
                <b className={e.kind === 'Beban' ? 'text-rose-700' : 'text-emerald-700'}>{money(e.amount)}</b>
              </div>
            ))}
          </Panel>
        </>
      )}
    </>
  )
}
