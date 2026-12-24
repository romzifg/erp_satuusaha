import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { usePage } from '@inertiajs/react'

export const money = (value: number | string) => 'Rp ' + Number(value).toLocaleString('id-ID')
export const when = (value: string) =>
  new Date(value).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' WIB'
export const number = (form: FormData, key: string) => Number(form.get(key))
export interface Format {
  shop: string
  header: string
  footer: string
  width: number
}
export interface Sale {
  id: number | string
  created: string
  cashier: string
  lines: { id: number; name: string; price: number; qty: number }[]
  method: string
  paid: number
  total: number
  receipt: Format
}

export function useData<T>(path: string) {
  const uid = usePage<{user:{id:number}}>().props.user.id
  const [notice, setNotice] = useState('')
  const query = useQuery({
    queryKey: ['business', uid, path],
    queryFn: async () => (await api.get<T>('/business/' + path)).data,
    staleTime: 0,
    gcTime: 0,
  })
  const save = useMutation({
    mutationFn: async ({ route, body }: { route: string; body: unknown }) =>
      (await api.post('/business/' + route, body)).data,
    onMutate: () => setNotice(''),
    onSuccess: async () => {
      setNotice('Berhasil disimpan')
      await query.refetch()
    },
  })
  const error = save.error || query.error
  const status = (
    <div aria-live="polite">
      {error ? (
        <div className="mb-3 rounded-xl bg-rose-50 p-3 text-rose-800" role="alert">
          {(error as any).response?.data?.message || 'Gagal terhubung. Periksa koneksi dan coba lagi.'}{' '}
          <button
            onClick={() => {
              save.reset()
              query.refetch()
            }}
          >
            Muat ulang
          </button>
        </div>
      ) : query.isLoading ? (
        'Memuat…'
      ) : save.isPending ? (
        'Menyimpan…'
      ) : (
        notice && <p className="mb-3 text-emerald-700">{notice}</p>
      )}
    </div>
  )
  return {
    data: query.data,
    status,
    busy: save.isPending,
    resetStatus: () => { save.reset(); setNotice("") },
    refresh: () => query.refetch(),
    post: (route: string, body: unknown, done?: (result: any) => void) =>
      save.mutate({ route, body }, { onSuccess: done }),
  }
}
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="mb-4 text-base font-bold">{title}</h2>
      {children}
    </section>
  )
}
export function Field({
  name,
  title,
  value,
  type = 'text',
  min = 0,
  step = 1,
  optional = false,
  disabled = false,
}: {
  name: string
  title: string
  value?: string | number
  type?: string
  min?: number
  step?: number
  optional?: boolean
  disabled?: boolean
}) {
  return (
    <label>
      {title}
      <input
        name={name}
        type={type}
        required={!optional}
        defaultValue={value}
        min={type === 'number' ? min : undefined}
        step={step}
        maxLength={250}
        disabled={disabled}
      />
    </label>
  )
}
export function Tabs({
  tabs,
  active,
  select,
}: {
  tabs: string[]
  active: string
  select: (tab: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab}
          className={active === tab ? 'primary' : ''}
          aria-pressed={active === tab}
          onClick={() => select(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  )
}
