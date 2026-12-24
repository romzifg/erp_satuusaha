import type { Sale, Format } from '../features/business/shared'

export type Product = { id: number; name: string; price: number; recipe: Record<string, number> }
export type Line = Product & { qty: number }
export type Catalog = {
  id: number
  name: string
  device: string
  issued: number
  grant: string
  products: Product[]
  stock: Record<string, number>
  receipt: Format
}
export type Order = {
  token: string
  sold: number
  grant: string
  items: Line[]
  ticket: Sale
  error?: string
  server?: number
}
export type State = { catalog: Catalog; cart: Line[]; orders: Order[] }
type Cipher = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }
export type Account = {
  id: number
  name: string
  device: string
  recovery: string
  salt: Uint8Array<ArrayBuffer>
  wrapped: Cipher
  payload: Cipher
  tries: number
  revision: string
  expires: number
}
export type Session = { account: Account; key: CryptoKey; state: State }

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('su-cashier', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('accounts', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
async function transaction<T>(run: (table: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('accounts', 'readwrite')
      const result = run(tx.objectStore('accounts'))
      tx.oncomplete = () => resolve(result.result)
      tx.onabort = () => reject(tx.error ?? Error('Data berubah. Buka kembali kasir.'))
    })
  } finally {
    db.close()
  }
}
export const accounts = (): Promise<Account[]> => transaction((store) => store.getAll())
async function write(next: Account, previous?: Account) {
  const value = { ...next, revision: crypto.randomUUID() }
  await transaction((store) => {
    const req = store.get(next.id)
    req.onsuccess = () => {
      if (req.result?.revision !== previous?.revision) store.transaction.abort()
      else store.put(value)
    }
    return req
  })
  return value
}
const encoder = new TextEncoder()
async function pinKey(pin: string, salt: Account['salt']) {
  const source = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
async function encrypt(key: CryptoKey, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text))
  return { iv, data }
}
async function decrypt(key: CryptoKey, box: Cipher) {
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.data)
  return new TextDecoder().decode(bytes)
}
const dataKey = (secret: string) =>
  crypto.subtle.importKey(
    'raw',
    Uint8Array.from(atob(secret), (s) => s.charCodeAt(0)),
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  )
export const valid = (s: State) =>
  !!s.catalog.grant &&
  Date.now() >= s.catalog.issued * 1000 - 120000 &&
  Date.now() < (s.catalog.issued + 86400) * 1000
export async function activate(
  catalog: Catalog,
  secret: string,
  recovery: string,
  pin: string,
  prior?: Account,
): Promise<Session> {
  const key = await dataKey(secret)
  const state: State = prior
    ? JSON.parse(await decrypt(key, prior.payload))
    : { catalog, cart: [], orders: [] }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const wrapped = await encrypt(await pinKey(pin, salt), secret)
  const payload = await encrypt(key, JSON.stringify(state))
  const { id, name, device } = catalog
  const account = await write(
    {
      id,
      name,
      device,
      recovery,
      salt,
      wrapped,
      payload,
      tries: 0,
      revision: '',
      expires: (state.catalog.issued + 86400) * 1000,
    },
    prior,
  )
  return { account, key, state }
}
export async function unlock(row: Account, pin: string): Promise<Session> {
  if (row.tries >= 5) throw Error('PIN terkunci. Atur ulang saat online.')
  const attempt = await write({ ...row, tries: row.tries + 1 }, row)
  let key: CryptoKey
  try {
    key = await dataKey(await decrypt(await pinKey(pin, row.salt), row.wrapped))
  } catch {
    throw Error(
      attempt.tries >= 5
        ? 'PIN terkunci. Atur ulang saat online.'
        : 'PIN salah. Sisa ' + (5 - attempt.tries) + ' percobaan.',
    )
  }
  const state: State = JSON.parse(await decrypt(key, row.payload))
  const account = await write({ ...attempt, tries: 0 }, attempt)
  return { account, key, state }
}
export async function persist(session: Session, state: State) {
  const payload = await encrypt(session.key, JSON.stringify(state))
  const account = await write(
    { ...session.account, payload, expires: (state.catalog.issued + 86400) * 1000 },
    session.account,
  )
  return { ...session, account, state }
}
export function stockLeft(stock: Catalog['stock'], items: Line[]) {
  const balance = { ...stock }
  for (const line of items) {
    for (const [id, qty] of Object.entries(line.recipe)) balance[id] = (balance[id] ?? 0) - qty * line.qty
  }
  return balance
}
export function available(stock: Catalog['stock'], product: Product) {
  const recipe = Object.entries(product.recipe)
  return recipe.length
    ? Math.max(0, Math.min(...recipe.map(([id, qty]) => Math.floor((stock[id] ?? 0) / qty))))
    : 0
}
export function checkout(state: State, paid: number): State {
  const { cart, catalog } = state
  const total = cart.reduce((sum, l) => sum + l.qty * l.price, 0)
  if (
    !valid(state) ||
    !total ||
    !Number.isSafeInteger(paid) ||
    paid < total ||
    paid > 1e12 ||
    cart.length > 200 ||
    cart.some((l) => l.qty > 100000)
  )
    throw Error('Periksa waktu izin, jumlah produk, dan pembayaran.')
  const stock = stockLeft(catalog.stock, cart)
  if (Object.values(stock).some((n) => n < 0)) throw Error('Bahan tidak cukup. Kurangi jumlah pesanan.')
  const token = crypto.randomUUID(),
    sold = Math.max(catalog.issued, Math.floor(Date.now() / 1000))
  const ticket: Sale = {
    id: 'L-' + token.slice(0, 12),
    lines: cart.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
    created: new Date(sold * 1000).toISOString(),
    cashier: catalog.name,
    method: 'Tunai',
    paid,
    total,
    receipt: catalog.receipt,
  }
  const order = { token, sold, grant: catalog.grant, items: cart, ticket }
  return { catalog: { ...catalog, stock }, cart: [], orders: [order, ...state.orders] }
}
