import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Printer } from 'lucide-react'
import { type Sale, type Format, money, when, useData, Panel } from './shared'

function Ticket({ sale }: { sale: Sale }) {
  const { shop, header, footer, width } = sale.receipt
  return (
    <div className="ticket" style={{ width: width + 'mm' }}>
      <div className="text-center">
        <strong className="text-base">{shop}</strong>
        {header && <div>{header}</div>}
      </div>
      <hr />#{sale.id} · {when(sale.created)}
      <br />
      Kasir {sale.cashier}
      <hr />
      {sale.lines.map((l) => (
        <div key={l.id}>
          {l.name}
          <div className="flex justify-between gap-1">
            <span>
              {l.qty} × {money(l.price)}
            </span>
            <span>{money(l.qty * l.price)}</span>
          </div>
        </div>
      ))}
      <hr />
      <strong className="flex justify-between">
        Total <span>{money(sale.total)}</span>
      </strong>
      <div className="flex justify-between">
        {sale.method} <span>{money(sale.paid)}</span>
      </div>
      <div className="flex justify-between">
        Kembali <span>{money(sale.paid - sale.total)}</span>
      </div>
      <hr />
      <div className="text-center">{footer}</div>
    </div>
  )
}
export function Receipt({ sale, hideButton = false }: { sale: Sale; hideButton?: boolean }) {
  return (
    <>
      <div className="rounded-xl bg-slate-100 py-4">
        <Ticket sale={sale} />
      </div>
      {!hideButton && (
        <button
          className="primary mt-3 flex w-full items-center justify-center gap-2"
          onClick={() => window.print()}
        >
          <Printer size={17} />
          Cetak struk
        </button>
      )}
      {createPortal(
        <div id="print-ticket">
          <Ticket sale={sale} />
        </div>,
        document.body,
      )}
    </>
  )
}
interface SettingsData {
  receipt: Format
}
export function Settings({ openAccess }: { openAccess?: () => void }) {
  const { data, status, busy, post } = useData<SettingsData>('settings')
  const [draft, setDraft] = useState<Format>()
  if (!data) return status
  const format = draft ?? data.receipt
  return (
    <>
      {status}
      <div className="split">
        <Panel title="Format struk">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              post('settings', format, () => setDraft(undefined))
            }}
          >
            <label>
              Nama toko
              <input
                required
                maxLength={250}
                value={format.shop}
                onChange={(e) => setDraft({ ...format, shop: e.target.value })}
              />
            </label>
            <label>
              Alamat dan kontak
              <textarea
                maxLength={250}
                value={format.header}
                onChange={(e) => setDraft({ ...format, header: e.target.value })}
              />
            </label>
            <label>
              Catatan penutup
              <textarea
                maxLength={250}
                value={format.footer}
                onChange={(e) => setDraft({ ...format, footer: e.target.value })}
              />
            </label>
            <label>
              Lebar kertas
              <select
                value={format.width}
                onChange={(e) => setDraft({ ...format, width: Number(e.target.value) })}
              >
                <option value="58">58 mm</option>
                <option value="80">80 mm</option>
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="primary" disabled={busy}>
                Simpan format
              </button>
              <button
                className="min-[800px]:hidden"
                type="button"
                onClick={() => document.getElementById('receipt-preview')?.focus()}
              >
                Pratinjau
              </button>
            </div>
          </form>
        </Panel>
        <div id="receipt-preview" className="min-w-0 scroll-mt-24" tabIndex={-1}>
          <Panel title="Pratinjau struk">
            <Receipt
              sale={{
                receipt: format,
                id: 123,
                created: new Date().toISOString(),
                cashier: 'Contoh',
                lines: [{ id: 1, name: 'Kopi susu', qty: 2, price: 18000 }],
                total: 36000,
                paid: 40000,
                method: 'Tunai',
              }}
            />
            <small>
              Pilih printer dan ukuran kertas yang sama di dialog cetak. Matikan header dan footer browser.
            </small>
          </Panel>
        </div>
      </div>
      {openAccess && <button onClick={openAccess}>Kelola kasir di Peran & Akses</button>}
    </>
  )
}
