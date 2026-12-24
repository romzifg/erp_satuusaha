import axios from 'axios'
import { stockLeft, type Session, type Catalog, type Account, activate } from './storage'
import type { Sale } from '../features/business/shared'
const http = axios.create({
  baseURL: '/api/business',
  timeout: 9000,
  headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
})
async function catalog(device: string) {
  return (await http.get<Catalog>('terminal', { params: { device } })).data
}
export async function enroll(rows: Account[], pin: string, password: string) {
  const info = await catalog(crypto.randomUUID())
  const old = rows.find((a) => a.id === info.id)
  const current = old ? await catalog(old.device) : info
  if (current.id !== info.id) throw Error('Akun berubah. Ulangi aktivasi.')
  const { data } = await http.post('terminal', {
    device: current.device,
    password,
    recovery: old?.recovery,
    actor: info.id,
  })
  return activate(current, data.secret, data.recovery, pin, old)
}
export function message(e: unknown) {
  if (!axios.isAxiosError(e))
    return e instanceof Error ? e.message : 'Penyimpanan perangkat gagal. Jangan hapus data browser.'
  if ([401, 419].includes(e.response?.status ?? 0))
    return 'Sesi berakhir. Masuk kembali ke ERP dengan akun kasir yang sama.'
  if (e.response?.status === 403) return 'Akses ditolak. Periksa izin kasir dan akun yang sedang login.'
  if (!e.response || e.response.status >= 500)
    return 'Server tidak terjangkau. Transaksi lokal tetap tersimpan.'
  return e.response.data?.message || 'Periksa data dan coba lagi.'
}
export async function synchronize(session: Session, retry: boolean) {
  const { device, id } = session.account
  let info = await catalog(device)
  if (info.id !== id) throw Error('Akun ERP berbeda. Masuk kembali sebagai ' + session.account.name + '.')
  const orders = session.state.orders.map((o) => ({ ...o }))
  let changed = false
  for (const order of [...orders].reverse()) {
    if (order.server || (!retry && order.error)) continue
    const { token, sold, grant, items, ticket } = order
    try {
      const { data } = await http.post<Sale>('sales', {
        token,
        sold,
        grant,
        device,
        items,
        method: 'Tunai',
        paid: ticket.paid,
      })
      if (typeof data.id !== 'number') throw Error('Struk server belum terkonfirmasi.')
      order.server = data.id
      delete order.error
      changed = true
    } catch (e) {
      if (!axios.isAxiosError(e) || ![409, 422].includes(e.response?.status ?? 0)) throw e
      order.error = message(e)
    }
  }
  if (changed) info = await catalog(device)
  if (info.id !== id) throw Error('Sesi kasir berubah.')
  for (const o of orders) if (!o.server) info.stock = stockLeft(info.stock, o.items)
  for (const key of Object.keys(info.stock)) info.stock[key] = Math.max(0, info.stock[key])
  const cart = session.state.cart
  const stale = cart.some((line) => {
    const p = info.products.find((item) => item.id === line.id)
    return !p || p.price !== line.price || JSON.stringify(p.recipe) !== JSON.stringify(line.recipe)
  })
  const keep = new Set(orders.filter((o) => o.server).slice(0, 50))
  return {
    state: { catalog: info, orders: orders.filter((o) => !o.server || keep.has(o)), cart: stale ? [] : cart },
    stale,
  }
}
