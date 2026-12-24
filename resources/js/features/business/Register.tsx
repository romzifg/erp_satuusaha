import { useRef, useState } from 'react'
import { Modal } from '@/components/ui'
import { Plus, Minus, RefreshCw, ShoppingBasket } from 'lucide-react'
import { money, when, Panel, Tabs, useData, type Sale } from './shared'
import { Receipt } from './Receipt'

interface Product {
  id: number
  name: string
  price: number
  available: number
}
type Line = Product & { qty: number }

function token() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function Register({ admin, navigate }: { admin: boolean; navigate: (id: string) => void }) {
  const { data, status, busy, post, refresh } = useData<{ products: Product[]; sales: Sale[] }>('catalog')
  const checkout = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState('Kasir')
  const [search, filter] = useState('')
  const [cart, setCart] = useState<Line[]>([])
  const [method, setMethod] = useState('Tunai')
  const [cash, setCash] = useState('')
  const [key, setKey] = useState(token)
  const [sale, view] = useState<Sale>()
  const total = cart.reduce((sum, l) => sum + l.qty * l.price, 0)
  const paid = method === 'Tunai' ? Number(cash) : total
  function adjust(p: Product, delta: number) {
    const qty = (cart.find((l) => l.id === p.id)?.qty ?? 0) + delta
    if (delta > 0 && qty > p.available) return
    setCart(
      [...cart.filter((l) => l.id !== p.id), ...(qty > 0 ? [{ ...p, qty }] : [])].sort((a, b) => a.id - b.id),
    )
    setKey(token())
  }
  if (!data)
    return (
      <>
        {status}
        <a href="/kasir" className="font-semibold text-indigo-700">
          Buka Kasir Offline
        </a>
      </>
    )
  const results = data.products.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href="/kasir"
          className="flex min-h-11 items-center rounded-xl bg-indigo-50 px-4 font-semibold text-indigo-800"
        >
          Kasir Offline · Aktivasi & Sinkronisasi
        </a>
        <Tabs
          tabs={['Kasir', 'Riwayat Struk']}
          active={tab}
          select={(name) => {
            setTab(name)
            view(undefined)
          }}
        />
        <button onClick={refresh} aria-label="Perbarui katalog">
          <RefreshCw size={16} />
        </button>
      </div>
      {status}
      {tab === 'Riwayat Struk' ? (
        <>
          <Panel title="50 transaksi terakhir">
            {!data.sales.length && 'Belum ada transaksi.'}
            {data.sales.map((s) => (
              <div className="row" key={s.id}>
                <span>
                  #{s.id} · {s.cashier}
                  <small>
                    {when(s.created)} · {s.method}
                  </small>
                  <b>{money(s.total)}</b>
                </span>
                <button onClick={() => view(s)}>Lihat struk</button>
              </div>
            ))}
          </Panel>
          {sale && (
            <Modal
              open
              title={'Struk #' + sale.id}
              onClose={() => view(undefined)}
              size="sm"
              footer={
                <>
                  <button type="button" onClick={() => view(undefined)}>
                    Tutup
                  </button>
                  <button type="button" className="primary" onClick={() => window.print()}>
                    Cetak struk
                  </button>
                </>
              }
            >
              <Receipt sale={sale} hideButton />
            </Modal>
          )}
        </>
      ) : sale ? (
        <div className="mx-auto max-w-md">
          <Panel title={'Pembayaran berhasil · #' + sale.id}>
            <Receipt sale={sale} />
            <button className="mt-2 w-full" onClick={() => view(undefined)}>
              Transaksi berikutnya
            </button>
          </Panel>
        </div>
      ) : (
        <div className="split register">
          <Panel title="Katalog produk">
            <label htmlFor="pos-search">Cari produk</label>
            <input
              id="pos-search"
              type="search"
              aria-label="Cari produk"
              placeholder="Cari nama produk"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 2xl:grid-cols-3">
              {results.map((p) => (
                <button
                  key={p.id}
                  className="text-left"
                  disabled={busy || p.available <= (cart.find((l) => l.id === p.id)?.qty ?? 0)}
                  onClick={() => adjust(p, 1)}
                >
                  <span className="flex items-center justify-between gap-1 py-1">
                    {p.name}
                    <Plus className="shrink-0 text-indigo-600" size={18} />
                  </span>
                  <span className="text-indigo-700">{money(p.price)}</span>
                  <small>{p.available ? 'Tersedia ' + p.available : 'Stok habis'}</small>
                </button>
              ))}
            </div>
            {!results.length && (
              <p className="py-5 text-slate-500">
                {search ? 'Produk tidak ditemukan.' : 'Belum ada produk aktif.'}
              </p>
            )}
            {admin && !data.products.length && (
              <button onClick={() => navigate('inventory')}>Atur bahan dan produk</button>
            )}
          </Panel>
          <div ref={checkout} className="checkout min-w-0 scroll-mt-24">
            <Panel title="Keranjang">
              {!cart.length && (
                <div className="py-6 text-center text-slate-500">
                  <ShoppingBasket className="mx-auto mb-2" />
                  Pilih produk untuk mulai transaksi.
                </div>
              )}
              {cart.map((l) => (
                <div className="row" key={l.id}>
                  <span>
                    {l.name}
                    <small>{money(l.qty * l.price)}</small>
                  </span>
                  <div className="flex items-center gap-2">
                    <button aria-label={'Kurangi ' + l.name} disabled={busy} onClick={() => adjust(l, -1)}>
                      <Minus size={14} />
                    </button>
                    {l.qty}
                    <button
                      aria-label={'Tambah ' + l.name}
                      disabled={busy || l.qty >= l.available}
                      onClick={() => adjust(l, 1)}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <div className="row text-lg font-bold">
                Total <span>{money(total)}</span>
              </div>
              <label className="my-3">
                Pembayaran
                <select disabled={busy} value={method} onChange={(e) => setMethod(e.target.value)}>
                  {['Tunai', 'QRIS', 'Transfer'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              {method === 'Tunai' ? (
                <>
                  <label>
                    Uang diterima (Rp)
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      disabled={busy}
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                    />
                  </label>
                  <div className="row">
                    <button disabled={busy} onClick={() => setCash(String(total))}>
                      Uang pas
                    </button>
                    <span role="status" className="text-right">
                      {!Number.isSafeInteger(paid) || paid < 0 ? (
                        'Masukkan rupiah bulat yang valid.'
                      ) : paid < total ? (
                        <strong className="text-rose-700">Kurang {money(total - paid)}</strong>
                      ) : (
                        <>
                          Kembali <b>{money(paid - total)}</b>
                        </>
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <small>Pastikan dana sudah masuk sebelum mencatat transaksi.</small>
              )}
              <button
                className="primary mt-3 w-full scroll-mb-32"
                disabled={!total || busy || paid < total || !Number.isSafeInteger(paid)}
                onClick={() =>
                  post(
                    'sales',
                    {
                      token: key,
                      items: cart.map(({ id, qty, price }) => ({ id, qty, price })),
                      method,
                      paid,
                    },
                    (result) => {
                      setCart([])
                      setCash('')
                      setKey(token())
                      view(result)
                      filter('')
                      setTab('Kasir')
                    },
                  )
                }
              >
                {busy ? 'Memproses…' : 'Catat pembayaran'}
              </button>
              {!!cart.length && (
                <button
                  className="mt-2 w-full"
                  disabled={busy}
                  onClick={() => {
                    setCart([])
                    setCash('')
                    setKey(token())
                  }}
                >
                  Kosongkan keranjang
                </button>
              )}
            </Panel>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              className="primary cart-link sticky bottom-24 flex w-full items-center justify-between gap-2"
              onClick={() => checkout.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <ShoppingBasket size={18} /> Keranjang ({cart.reduce((count, l) => count + l.qty, 0)}){' '}
              <span>{money(total)}</span>
            </button>
          )}
        </div>
      )}
    </>
  )
}
