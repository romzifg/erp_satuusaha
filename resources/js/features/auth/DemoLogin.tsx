import { useRef, useState } from 'react'
import {
  ArrowRight, ChartColumn, ChevronRight, LoaderCircle, ShieldCheck, ShoppingCart,
  UserRound, UsersRound, Wallet, Warehouse, X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'

const accounts = [
  { role: 'Superadmin', name: 'Siti Rahayu', email: 'hr@company.com', icon: ShieldCheck },
  { role: 'Pengelola HRIS', name: 'Nadia Pratiwi', email: 'hris@company.com', icon: UsersRound },
  { role: 'Kasir', name: 'Dewi Putri', email: 'dewi@company.com', icon: ShoppingCart },
  { role: 'Pengelola Stok', name: 'Rizky Wijaya', email: 'stock@company.com', icon: Warehouse },
  { role: 'Keuangan', name: 'Maya Lestari', email: 'finance@company.com', icon: Wallet },
  { role: 'Pembaca Laporan', name: 'Andi Saputra', email: 'viewer@company.com', icon: ChartColumn },
  { role: 'Karyawan', name: 'Budi Santoso', email: 'user@company.com', icon: UserRound },
  { role: 'Karyawan', name: 'Ahmad Fauzi', email: 'ahmad@company.com', icon: UserRound },
  { role: 'Karyawan', name: 'Reza Firmansyah', email: 'reza@company.com', icon: UserRound },
]

export default function DemoLogin({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { login, isLoading } = useAuthStore()
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')

  async function signIn(email: string) {
    if (isLoading) return
    setError('')
    setPending(email)
    try {
      await login(email, email === 'hr@company.com' ? 'hr123' : 'password123')
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Login gagal'
      setError(message + '. Periksa apakah data demo sudah diimpor.')
    } finally {
      setPending('')
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={isLoading}
        onClick={() => {
          onOpen()
          setError('')
          dialog.current?.showModal()
        }}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
      >
        <UsersRound size={17} />
        Pilih akun demo
        <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-indigo-600">Dev</span>
        <ChevronRight size={16} />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="demo-title"
        onCancel={event => { if (isLoading) event.preventDefault() }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/50"
      >
        <header className="sticky top-0 z-10 border-b border-slate-100 bg-white px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="demo-title" className="text-lg font-bold tracking-tight">Pilih akun demo</h2>
            <button
              type="button"
              disabled={isLoading}
              aria-label="Tutup pilihan akun"
              onClick={() => dialog.current?.close()}
              className="grid size-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          </div>
          <p className="text-sm text-slate-600">Pilih akun untuk langsung masuk.</p>
          {error && <p role="alert" className="mt-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          <span className="sr-only" role="status">{pending && 'Memeriksa akun ' + pending}</span>
        </header>
        <div className="divide-y divide-slate-100 px-2 pb-2">
          {accounts.map(({ name, role, email, icon: Icon }) => (
            <button
              type="button"
              key={email}
              disabled={isLoading}
              onClick={() => signIn(email)}
              className="group flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-indigo-50 disabled:cursor-wait"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 group-hover:bg-white">
                <Icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{role}</span>
                <span className="block text-xs leading-5 text-slate-600">{name} · {email}</span>
              </span>
              {pending === email
                ? <LoaderCircle size={17} className="shrink-0 animate-spin text-indigo-600" />
                : <ArrowRight size={17} className="shrink-0 text-slate-400 group-hover:text-indigo-600" />}
            </button>
          ))}
        </div>
      </dialog>
    </>
  )
}
