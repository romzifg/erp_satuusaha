import { useEffect, useState, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import axios from 'axios'
import './index.css'
import './features/business/business.css'
import { Modal } from './components/ui'
import { Receipt } from './features/business/Receipt'
import { Panel, money, when } from './features/business/shared'
import { ready } from './pwa'
import {
  accounts,
  unlock,
  valid,
  available,
  stockLeft,
  checkout,
  persist,
  type Session,
  type Product,
  type State,
  type Account,
} from './offline/storage'
import { enroll, message, synchronize } from './offline/sync'

function Gate({ start }: { start: (s: Session) => void }) {
  const [rows, setRows] = useState<Account[]>([])
  const [mode, setMode] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    accounts()
      .then((list) => {
        setRows(list)
        setMode(!list.length)
      })
      .catch(() => setError('Penyimpanan lokal tidak tersedia.'))
      .finally(() => setBusy(false))
  }, [])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const pin = String(form.get('pin'))
    const row = rows.find((r) => r.id === Number(form.get('account')))
    setBusy(true)
    setError('')
    try {
      if (mode) {
        if (pin !== form.get('repeat')) throw Error('Konfirmasi PIN tidak sama.')
        await ready()
        const session = await enroll(await accounts(), pin, String(form.get('password')))
        void navigator.storage?.persist?.().catch(() => false)
        start(session)
      } else if (row) start(await unlock(row, pin))
    } catch (e) {
      setError(message(e))
      setRows(await accounts())
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-md space-y-4 py-6">
      <Panel title={mode ? 'Aktivasi atau atur ulang PIN' : 'Buka kasir'}>
        <form key={String(mode)} className="space-y-4" onSubmit={submit}>
          {mode ? (
            <>
              <p>
                Masuk ke ERP lebih dulu. Konfirmasi kata sandi akun yang sedang login dan buat PIN khusus
                tablet ini. Data antrean lama akan dipertahankan.
              </p>
              <label>
                Kata sandi ERP
                <input name="password" type="password" required autoComplete="current-password" />
              </label>
            </>
          ) : (
            <label>
              Akun kasir
              <select name="account">
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.tries >= 5 ? '· Terkunci' : Date.now() > r.expires ? '· Perlu online' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            PIN kasir (6 digit)
            <input
              name="pin"
              autoComplete="off"
              type="password"
              inputMode="numeric"
              required
              pattern="[0-9]{6}"
              maxLength={6}
            />
          </label>
          {mode && (
            <label>
              Ulangi PIN
              <input
                type="password"
                name="repeat"
                inputMode="numeric"
                autoComplete="off"
                required
                maxLength={6}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="text-rose-800">
              {error}
            </p>
          )}
          <button disabled={busy} className="primary w-full">
            {busy ? 'Memeriksa…' : mode ? 'Aktifkan kasir' : 'Buka dengan PIN'}
          </button>
        </form>
        {!!rows.length && (
          <button
            disabled={busy}
            className="mt-3 w-full"
            onClick={() => {
              setMode(!mode)
              setError('')
            }}
          >
            {mode ? 'Kembali ke PIN' : 'Aktivasi akun / lupa PIN'}
          </button>
        )}
      </Panel>
      <p>
        Izin offline berlaku 24 jam sejak verifikasi online. Kasir terkunci setelah 5 menit tanpa aktivitas
        atau 5 PIN salah. Gunakan perangkat pribadi toko dan hindari mode privat.
      </p>
      <p>
        Untuk memasang aplikasi, buka menu browser dan pilih Instal aplikasi atau Tambahkan ke Layar Utama.
      </p>
    </div>
  )
}

function Counter({ initial, lock }: { initial: Session; lock: () => void }) {
  const [session, setSession] = useState(initial)
  const ref = useRef(initial),
    running = useRef(false),
    last = useRef(Date.now())
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [status, setStatus] = useState('Memeriksa koneksi…')
  const [search, setSearch] = useState(''),
    [cash, setCash] = useState(''),
    [show, setShow] = useState(''),
    [history, setHistory] = useState(false)
  const [active, setActive] = useState(valid(initial.state))
  const { cart, catalog, orders } = session.state
  const remaining = stockLeft(catalog.stock, cart)
  const total = cart.reduce((sum, line) => sum + line.qty * line.price, 0)
  const pending = orders.filter((o) => !o.server),
    conflicts = pending.filter((o) => o.error)
  const chosen = orders.find((o) => o.token === show)
  const basket = useRef<HTMLDivElement>(null)
  const allowed = () => Date.now() - last.current < 300000
  async function commit(state: State) {
    const next = await persist(ref.current, state)
    ref.current = next
    setSession(next)
    setActive(valid(state))
  }
  async function change(work: () => Promise<void>) {
    if (running.current) return
    if (!allowed()) return lock()
    running.current = true
    setBusy(true)
    try {
      await work()
      return true
    } catch (e) {
      setNotice(message(e))
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  async function sync(retry = false) {
    if (!navigator.onLine) {
      setStatus('Offline')
      return
    }
    await change(async () => {
      setStatus('Menyinkronkan…')
      try {
        const result = await synchronize(ref.current, retry)
        await commit(result.state)
        if (result.stale) {
          setCash('')
          setNotice('Harga atau resep berubah. Pilih ulang produk sebelum membayar.')
        } else setNotice('')
        setStatus('Online')
      } catch (e) {
        setStatus('Belum tersinkron')
        if (axios.isAxiosError(e) && e.response?.status === 403) {
          const state = ref.current.state
          await commit({ ...state, catalog: { ...state.catalog, grant: '' } })
        }
        setNotice(message(e))
      }
    })
  }
  useEffect(() => {
    const touch = () => {
      if (!allowed()) lock()
      else last.current = Date.now()
    }
    const online = () => void sync()
    const offline = () => setStatus('Offline')
    const tick = setInterval(() => {
      if (!allowed()) lock()
      setActive(valid(ref.current.state))
    }, 1000)
    const refresh = setInterval(online, 60000)
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('su-lock') : null
    if (channel) channel.onmessage = lock
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('pointerdown', touch)
    window.addEventListener('keydown', touch)
    window.addEventListener('pagehide', lock)
    online()
    return () => {
      clearInterval(tick)
      clearInterval(refresh)
      channel?.close()
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
      window.removeEventListener('pagehide', lock)
    }
  }, [])
  function adjust(p: Product, delta: number) {
    void change(async () => {
      const qty = (cart.find((l) => l.id === p.id)?.qty ?? 0) + delta
      if (delta > 0 && !available(remaining, p)) return
      const items = cart.filter((l) => l.id !== p.id)
      if (qty > 0) items.push({ ...p, qty })
      await commit({ ...session.state, cart: items })
    })
  }
  async function pay() {
    const saved = await change(async () => {
      const next = checkout(session.state, Number(cash))
      await commit(next)
      setShow(next.orders[0].token)
      setCash('')
      setSearch('')
    })
    if (saved) void sync()
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-lg font-bold">{session.account.name}</h1>
          <p role="status">
            {status} · {pending.length} antre · {conflicts.length} konflik
          </p>
        </div>
        <button onClick={() => setHistory(!history)}>
          {history ? 'Kembali ke kasir' : 'Riwayat & antrean'}
        </button>
        <button disabled={busy} onClick={() => sync(true)}>
          Sinkronkan
        </button>
        <button onClick={lock}>Kunci</button>
      </div>
      <p className="text-slate-600">
        Katalog {when(new Date(catalog.issued * 1000).toISOString())} · Tunai saja. QRIS dan transfer tersedia
        di POS online.
      </p>
      {notice && (
        <p role="alert" className="rounded-xl bg-amber-100 p-3 text-amber-950">
          {notice}
        </p>
      )}
      {!active ? (
        <p role="alert">
          Izin offline kedaluwarsa atau waktu perangkat tidak sesuai. Masuk ke ERP dan sinkronkan kembali.
        </p>
      ) : (
        <>
          <p className="text-emerald-800">
            Siap offline sampai {when(new Date(session.account.expires).toISOString())}
          </p>
          {history ? (
            <Panel title="Riwayat perangkat">
              <p>
                Antrean disimpan hingga diterima server. Jika ada konflik, periksa data bersama supervisor
                lalu pilih Sinkronkan. Jangan catat ulang.
              </p>
              {orders.map((o) => (
                <div className="row" key={o.token}>
                  <div>
                    <b>
                      {o.ticket.id} · {money(o.ticket.total)}
                    </b>
                    <small>{when(o.ticket.created)}</small>
                    <p className={o.error ? 'text-rose-700' : 'text-slate-700'}>
                      {o.server
                        ? 'Tersinkron · #' + o.server
                        : o.error
                          ? 'Konflik · ' + o.error
                          : 'Menunggu sinkronisasi'}
                    </p>
                  </div>
                  <button onClick={() => setShow(o.token)}>Struk</button>
                </div>
              ))}
              {!orders.length && <p>Belum ada transaksi di perangkat ini.</p>}
            </Panel>
          ) : (
            <div className="split register">
              <Panel title="Produk">
                <label>
                  Cari produk
                  <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
                </label>
                <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-3">
                  {catalog.products
                    .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
                    .map((p) => (
                      <button
                        key={p.id}
                        className="text-left"
                        disabled={busy || !available(remaining, p)}
                        onClick={() => adjust(p, 1)}
                      >
                        {p.name}
                        <small>{money(p.price)}</small>
                        <small>Sisa {available(remaining, p)}</small>
                      </button>
                    ))}
                </div>
              </Panel>
              <div ref={basket} className="checkout min-w-0">
                <Panel title="Keranjang">
                  {!cart.length && <p>Pilih produk untuk memulai.</p>}
                  {cart.map((l) => (
                    <div className="row" key={l.id}>
                      <span>
                        {l.name}
                        <small>{money(l.qty * l.price)}</small>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          aria-label={'Kurangi ' + l.name}
                          disabled={busy}
                          onClick={() => adjust(l, -1)}
                        >
                          −
                        </button>
                        {l.qty}
                        <button
                          aria-label={'Tambah ' + l.name}
                          disabled={busy || !available(remaining, l)}
                          onClick={() => adjust(l, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="row text-lg font-bold">
                    Total <span>{money(total)}</span>
                  </div>
                  <label>
                    Uang tunai diterima
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                    />
                  </label>
                  <div className="row">
                    <button onClick={() => setCash(String(total))}>Uang pas</button>
                    <span>
                      {Number(cash) < total ? 'Kurang ' : 'Kembali '}
                      {money(Math.abs(total - Number(cash)))}
                    </span>
                  </div>
                  <button
                    disabled={busy || !total || Number(cash) < total || !Number.isSafeInteger(Number(cash))}
                    className="primary mt-2 w-full"
                    onClick={pay}
                  >
                    Catat pembayaran tunai
                  </button>
                </Panel>
              </div>
              {!!total && (
                <button
                  className="primary cart-link sticky bottom-2"
                  onClick={() => basket.current?.scrollIntoView()}
                >
                  Keranjang · {money(total)}
                </button>
              )}
            </div>
          )}
          {chosen && (
            <Modal
              title={chosen.server ? 'Tersinkron · #' + chosen.server : 'Tersimpan di perangkat'}
              open
              onClose={() => setShow('')}
              footer={
                <>
                  <button onClick={() => setShow('')}>Tutup</button>
                  <button className="primary" onClick={() => window.print()}>
                    Cetak struk
                  </button>
                </>
              }
            >
              <Receipt sale={chosen.ticket} hideButton />
            </Modal>
          )}
        </>
      )}
    </>
  )
}
function Terminal() {
  const [session, setSession] = useState<Session>()
  const [install, setInstall] = useState<{ prompt: () => Promise<void> }>()
  useEffect(() => {
    const offer = (event: Event) => {
      event.preventDefault()
      setInstall(event as Event & { prompt: () => Promise<void> })
    }
    window.addEventListener('beforeinstallprompt', offer)
    return () => window.removeEventListener('beforeinstallprompt', offer)
  }, [])
  return (
    <main className="business mx-auto max-w-7xl space-y-4 p-3 text-sm sm:p-6">
      <header className="flex items-center gap-3 rounded-2xl bg-[#11142d] p-4 text-white">
        <img width="40" height="40" alt="" src="/satuusaha.svg" />
        <strong className="mr-auto text-lg">SatuUsaha · Kasir</strong>
        <a href="/pos" className="py-3">
          POS online
        </a>
        <a href="/login" className="py-3">
          Login ERP
        </a>
      </header>
      {install && (
        <button
          className="primary"
          onClick={() => {
            void install.prompt()
            setInstall(undefined)
          }}
        >
          Instal Kasir SatuUsaha
        </button>
      )}
      {session ? (
        <Counter initial={session} lock={() => setSession(undefined)} />
      ) : (
        <Gate start={setSession} />
      )}
    </main>
  )
}
createRoot(document.getElementById('terminal')!).render(<Terminal />)
