import { ChevronDown, Plus, Search, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui'
import { useId, useState } from 'react'
import { StockDialog, StockHistory } from './Stock'
import { money, number, Panel, Field, Tabs, useData } from './shared'

export interface Material {
  id: number
  name: string
  unit: string
  cost: number
  minimum: number
  stock: number
}
interface Product {
  id: number
  name: string
  price: number
  active: boolean
  recipe: { id: number; qty: number }[]
}
interface InventoryData {
  issues: { token: string; reason: string; sold_at: string; name: string; items: string }[]
  materials: Material[]
  products: Product[]
}

type Ingredient = { id: number; qty?: number }

function RecipeFields({
  materials,
  selected,
  onChange,
}: {
  materials: Material[]
  selected: Ingredient[]
  onChange: (items: Ingredient[]) => void
}) {
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [limit, setLimit] = useState(10)
  const listId = useId()
  const byId = new Map(materials.map((m) => [m.id, m]))
  const used = new Set(selected.map((item) => item.id))
  const keyword = search.trim().toLowerCase()
  const matches = materials.filter((m) => !used.has(m.id) && m.name.toLowerCase().includes(keyword))
  const full = selected.length >= 200
  const add = (id: number) => {
    onChange([{ id }, ...selected])
    setSearch('')
    setExpanded(false)
    setLimit(10)
  }

  return (
    <section className="space-y-3 border-t border-slate-200 pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Resep per produk</h3>
        <span
          className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
          aria-live="polite"
        >
          {selected.length} bahan
        </span>
      </div>
      {full ? (
        <p>Maksimal 200 bahan per resep.</p>
      ) : used.size === materials.length ? (
        <p className="text-sm text-slate-500">Semua bahan sudah dipilih.</p>
      ) : (
        <div
          onKeyDown={(e) => {
            if (e.key === 'Escape' && expanded) {
              e.preventDefault()
              setExpanded(false)
            }
          }}
        >
          <label htmlFor={listId + '-query'}>Cari bahan resep</label>
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id={listId + '-query'}
              type="search"
              aria-label="Cari bahan resep"
              aria-controls={listId}
              placeholder="Cari bahan resep"
              autoComplete="off"
              className="!pl-10 !pr-12"
              value={search}
              onFocus={() => setExpanded(true)}
              onClick={() => setExpanded(true)}
              onChange={(e) => {
                setSearch(e.target.value)
                setExpanded(true)
                setLimit(10)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (expanded && matches.length === 1) add(matches[0].id)
                  else setExpanded(true)
                }
              }}
            />
            <button
              type="button"
              className="absolute right-0 top-0 grid size-11 place-items-center !border-0 !bg-transparent"
              aria-expanded={expanded}
              aria-controls={listId}
              aria-label={expanded ? 'Tutup daftar bahan' : 'Pilih bahan'}
              onClick={() => setExpanded(!expanded)}
            >
              <ChevronDown size={18} className={expanded ? 'rotate-180' : ''} />
            </button>
          </div>
          <div
            id={listId}
            hidden={!expanded}
            className="mt-1 max-h-44 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 p-1"
          >
            {expanded &&
              matches.slice(0, limit).map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => add(m.id)}
                  className="flex w-full items-center gap-2 !border-0 text-left"
                >
                  <Plus size={16} className="shrink-0 text-indigo-600" />
                  <span className="min-w-0 flex-1">{m.name}</span>
                  <span className="max-w-[35%] text-xs text-slate-500">{m.unit}</span>
                </button>
              ))}
            {!matches.length && (
              <p className="p-3 text-slate-500" role="status">
                Tidak ada bahan lain yang cocok.
              </p>
            )}
            {matches.length > limit && (
              <button type="button" className="w-full" onClick={() => setLimit(limit + 10)}>
                Tampilkan lainnya
              </button>
            )}
          </div>
        </div>
      )}
      {!selected.length && (
        <p className="text-xs text-slate-500">Pilih minimal satu bahan, lalu isi jumlah untuk satu produk.</p>
      )}
      {selected.map(({ id, qty }) => {
        const m = byId.get(id)!
        return (
          <div key={id} className="flex items-center gap-2 border-t border-slate-100 pt-2">
            <span className="min-w-0 flex-1 font-semibold">{m.name}</span>
            <div className="w-2/5 max-w-40">
              <input
                type="number"
                name={'m' + id}
                inputMode="decimal"
                required
                min={0.001}
                step={0.001}
                max={1000000000}
                aria-label={'Jumlah ' + m.name + ' (' + m.unit + ')'}
                placeholder="Jumlah"
                defaultValue={qty}
                autoFocus={qty === undefined}
                onFocus={() => setExpanded(false)}
              />
              <small>{m.unit}</small>
            </div>
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center"
              aria-label={'Hapus ' + m.name}
              onClick={() => onChange(selected.filter((item) => item.id !== id))}
            >
              <Trash2 size={17} className="text-rose-600" />
            </button>
          </div>
        )
      })}
    </section>
  )
}

export function Inventory() {
  const { data, status, post, busy, refresh, resetStatus } = useData<InventoryData>('inventory')
  const tabs = ['Bahan', 'Riwayat Stok', 'Produk & Resep']
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [stock, setStock] = useState<Material>()
  const [historyId, setHistoryId] = useState('')
  const [tab, select] = useState(tabs[0])
  const [material, edit] = useState<Material>()
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [product, configure] = useState<Product>()
  const [search, filter] = useState('')
  const openForm = () => {
    resetStatus()
    setOpen(true)
  }
  const cancel = () => {
    resetStatus()
    clear()
  }
  const clear = () => {
    edit(undefined)
    configure(undefined)
    setIngredients([])
    setOpen(false)
  }
  const change = (name: string, id = '') => {
    setHistoryId(id)
    clear()
    select(name)
    filter('')
  }
  if (!data) return status
  const { materials, products } = data
  const low = materials.filter((m) => m.stock <= m.minimum)
  const matches = ({ name }: { name: string }) => name.toLowerCase().includes(search.trim().toLowerCase())
  const foundMaterials = materials.filter(matches)
  const foundProducts = products.filter(matches)
  const noMatch = (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <span role="status">0 hasil untuk “{search}”</span>
      <button onClick={() => filter('')}>Hapus Pencarian</button>
    </div>
  )
  const actions = (
    <>
      <button type="button" disabled={busy} onClick={cancel}>
        Batal
      </button>
      <button
        type="submit"
        form={formId}
        className="primary"
        disabled={busy || (tab === tabs[2] && !ingredients.length)}
      >
        Simpan
      </button>
    </>
  )
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs tabs={tabs} active={tab} select={change} />
        {tab !== tabs[1] && (
          <button className="primary" aria-haspopup="dialog" onClick={openForm}>
            {tab === tabs[0] ? 'Tambah Bahan' : 'Tambah Produk'}
          </button>
        )}
      </div>
      {!open && status}
      {!!data.issues?.length && (
        <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <h2 className="font-bold">{data.issues.length} transaksi offline perlu diperiksa</h2>
          <p>
            Periksa stok, harga, dan resep bersama kasir. Setelah sesuai, tekan Sinkronkan di perangkat asal.
            Jangan buat penjualan kedua.
          </p>
          {data.issues.map((issue) => (
            <details key={issue.token}>
              <summary className="py-3">
                L-{issue.token.slice(0, 12)} · {issue.name} · {issue.sold_at}
              </summary>
              {issue.items} · {issue.reason}
            </details>
          ))}
        </section>
      )}
      {tab !== tabs[1] && !!low.length && (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
          Stok mencapai batas minimum atau habis · {low.map((m) => m.name).join(', ')}
        </p>
      )}
      {tab === tabs[0] && (
        <>
          <Panel title={'Persediaan · ' + foundMaterials.length + ' bahan'}>
            <label htmlFor="materials-search">Cari bahan</label>
            <input
              id="materials-search"
              aria-label="Cari bahan"
              type="search"
              placeholder="Cari bahan"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            {!materials.length && (
              <p className="py-4">Tambahkan bahan, lalu catat stok awal melalui Atur Stok.</p>
            )}
            {!!materials.length && !foundMaterials.length && noMatch}
            {foundMaterials.map((m) => (
              <div key={m.id} className="row flex-wrap">
                <div className="flex min-w-0 flex-[1_1_220px] items-center justify-between gap-2">
                  <div>
                    <b>{m.name}</b>
                    <small>
                      {money(m.cost)} / {m.unit} · Min. {m.minimum}
                    </small>
                  </div>
                  <strong className={m.stock <= m.minimum ? 'text-amber-700' : 'text-emerald-700'}>
                    {m.stock} {m.unit}
                  </strong>
                </div>
                <div className="grid flex-[1_0_auto] grid-cols-[auto_1fr_auto] gap-1.5 text-xs">
                  <button
                    onClick={() => {
                      edit(m)
                      openForm()
                    }}
                  >
                    Edit
                  </button>
                  <button className="primary" onClick={() => setStock(m)}>
                    Atur Stok
                  </button>
                  <button
                    onClick={() => {
                      change(tabs[1], String(m.id))
                      window.scrollTo(0, 0)
                    }}
                  >
                    Riwayat
                  </button>
                </div>
              </div>
            ))}
          </Panel>
          <Modal
            footer={actions}
            open={open}
            busy={busy}
            onClose={cancel}
            title={material ? 'Edit Bahan' : 'Tambah Bahan'}
          >
            <form
              id={formId}
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                post(
                  'materials',
                  {
                    id: material?.id,
                    name: f.get('name'),
                    unit: f.get('unit'),
                    cost: number(f, 'cost'),
                    minimum: number(f, 'minimum'),
                  },
                  clear,
                )
              }}
            >
              <Field name="name" title="Nama bahan" value={material?.name} />
              <Field
                name="unit"
                title="Satuan (kg, gram, ml, pcs)"
                disabled={!!material}
                value={material?.unit}
              />
              <Field name="cost" title="Harga pokok per satuan (Rp)" type="number" value={material?.cost} />
              <Field
                name="minimum"
                title="Batas minimum stok"
                type="number"
                step={0.001}
                value={material?.minimum ?? 0}
              />
              {status}
            </form>
          </Modal>
        </>
      )}
      {stock && <StockDialog item={stock} refresh={refresh} close={() => setStock(undefined)} />}
      {tab === tabs[1] && <StockHistory key={historyId} materials={materials} initial={historyId} />}
      {tab === tabs[2] && (
        <>
          <Panel title="Daftar produk">
            <label htmlFor="products-search">Cari produk</label>
            <input
              id="products-search"
              type="search"
              aria-label="Cari produk"
              placeholder="Cari produk"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            {!products.length && (
              <p className="mt-3">
                Belum ada produk. Isi resep untuk menentukan pemakaian stok setiap penjualan.
              </p>
            )}
            {!!products.length && !foundProducts.length && noMatch}
            {foundProducts.map((p) => {
              const cost = p.recipe.reduce(
                (sum, r) => sum + r.qty * (materials.find((m) => m.id === r.id)?.cost ?? 0),
                0,
              )
              return (
                <div className="row" key={p.id}>
                  <div>
                    <b>{p.name}</b> {!p.active && '· Nonaktif'}
                    <small>
                      Jual {money(p.price)} · HPP {money(Math.round(cost))}
                    </small>
                  </div>
                  <button
                    onClick={() => {
                      configure(p)
                      setIngredients(p.recipe)
                      openForm()
                    }}
                  >
                    Edit
                  </button>
                </div>
              )
            })}
          </Panel>
          <Modal
            footer={materials.length > 0 && actions}
            open={open}
            busy={busy}
            onClose={cancel}
            title={product ? 'Edit Produk & Resep' : 'Tambah Produk & Resep'}
            size="lg"
          >
            {!materials.length ? (
              <button
                onClick={() => {
                  change(tabs[0])
                  openForm()
                }}
              >
                Tambahkan bahan dahulu
              </button>
            ) : (
              <form
                id={formId}
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  const recipe = ingredients.map(({ id }) => ({ id, qty: number(f, 'm' + id) }))
                  post(
                    'products',
                    {
                      id: product?.id,
                      name: f.get('name'),
                      price: number(f, 'price'),
                      active: f.has('active'),
                      recipe,
                    },
                    clear,
                  )
                }}
              >
                <Field name="name" title="Nama produk" value={product?.name} />
                <Field name="price" title="Harga jual (Rp)" type="number" min={1} value={product?.price} />
                <label>
                  <input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Aktif di
                  kasir
                </label>
                <RecipeFields materials={materials} selected={ingredients} onChange={setIngredients} />
                {status}
              </form>
            )}
          </Modal>
        </>
      )}
    </>
  )
}
