import { useQuery } from '@tanstack/react-query'
import { router } from '@inertiajs/react'
import { api } from '@/lib/api'
import { useEffect, useRef, useState } from 'react'
import { Bell, ChevronDown, LogOut, Menu, Search, UserRound } from 'lucide-react'
import { Avatar } from '@/components/ui'
import { BrandMark } from '@/components/BrandMark'
import { useAppStore } from '@/stores/appStore'
import type { User } from '@/types'
import { Modal } from '@/components/ui'
const PAGE_TITLES: Record<string, string> = {
  mine: 'Jadwal, Tugas & Slip',
  team: 'Shift, Klaim & KPI',
  payroll: 'Payroll & Slip Gaji',
  assets: 'Aset Perusahaan',
  projects: 'Proyek & Tugas',
  crm: 'CRM & Peluang',
  billing: 'Invoice & Tagihan',
  warehouses: 'Gudang & Transfer',
  ledger: 'Pembukuan & Anggaran',
  access: 'Peran & Akses',
  pos: 'POS · Kasir',
  inventory: 'POS · Stok & Produk',
  settings: 'POS · Format Struk',
  accounting: 'Accounting · Laba Rugi',
  dashboard: 'Beranda',
  attendance: 'Absensi Saya',
  history: 'Riwayat Kehadiran',
  leave: 'Cuti & Izin',
  workplace: 'Aktivitas Kantor',
  profile: 'Profil Saya',
  'att-mgmt': 'Kehadiran Tim',
  'leave-mgmt': 'Persetujuan Cuti',
  'users-mgmt': 'Data Karyawan',
  'division-mgmt': 'Organisasi',
  'leave-settings': 'Master Cuti & Kuota',
  'loc-setting': 'Lokasi Kantor',
  'approval-setting': 'Alur Persetujuan',
  reports: 'Laporan SDM',
}

interface TopBarProps {
  allowed: (id: string) => boolean
  navigate: (id: string, query?: string) => void
  roleLabel: string
  user: User
  activeMenu: string
  onMenu: () => void
  onProfile: () => void
  onLogout: () => void
}

export function TopBar({
  allowed,
  navigate,
  roleLabel,
  user,
  activeMenu,
  onMenu,
  onProfile,
  onLogout,
}: TopBarProps) {
  const [finder, setFinder] = useState(false)
  const [term, setTerm] = useState('')
  const keyword = term.trim().toLowerCase()
  const matches = Object.entries(PAGE_TITLES).filter(
    ([id, title]) => allowed(id) && title.toLowerCase().includes(keyword),
  )
  const people = allowed('users-mgmt')
  const openSearch = () => {
    setTerm('')
    setFinder(true)
    setDropOpen(false)
    setNotificationsOpen(false)
  }
  useEffect(() => {
    document.title = (PAGE_TITLES[activeMenu] ?? 'Beranda') + ' · SatuUsaha'
  }, [activeMenu])
  const isClockedIn = useAppStore((s) => s.isClockedIn)
  const [dropOpen, setDropOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const alerts = useQuery({
    queryKey: ['alerts', user.id, roleLabel],
    queryFn: async () => (await api.get<{ text: string; path: string }[]>('/ops/alerts')).data,
    refetchInterval: 60000,
    gcTime: 0,
  })
  const dropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(event.target as Node)) {
        setDropOpen(false)
        setNotificationsOpen(false)
      }
    }
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') {
        setDropOpen(false)
        setNotificationsOpen(false)
        dropRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus()
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    document.addEventListener('keydown', key)
    document.addEventListener('mousedown', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', key)
    }
  }, [])

  return (
    <header className="sticky top-0 z-30 flex h-[74px] items-center gap-3 border-b border-slate-200/70 bg-[#f5f7fb]/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenu}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm lg:hidden"
        aria-label="Buka menu"
      >
        <Menu size={20} />
      </button>
      <div className="sm:hidden">
        <BrandMark compact />
      </div>
      <div className="hidden min-w-0 sm:block">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          SatuUsaha Workspace
        </p>
        <h2 className="truncate text-base font-bold tracking-tight text-slate-900">
          {PAGE_TITLES[activeMenu] ?? 'Workspace'}
        </h2>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3" ref={dropRef}>
        <button
          type="button"
          aria-label="Cari menu"
          aria-haspopup="dialog"
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700 hover:bg-indigo-50"
          onClick={openSearch}
        >
          <Search size={17} />
          <span className="hidden xl:block">{people ? 'Cari menu atau karyawan' : 'Cari menu'}</span>
          <kbd className="hidden text-xs text-slate-600 xl:inline">
            {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
        <Modal
          title={people ? 'Cari Menu atau Karyawan' : 'Cari Menu'}
          open={finder}
          onClose={() => setFinder(false)}
        >
          <label className="block text-sm font-semibold">
            Kata kunci
            <input
              type="search"
              autoFocus
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 px-3"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={people ? 'Nama menu, karyawan atau email' : 'Nama menu'}
            />
          </label>
          <div className="mt-3 grid divide-y divide-slate-100 text-sm">
            {people && keyword && (
              <button
                className="py-3 text-left font-semibold text-indigo-700"
                onClick={() => {
                  setFinder(false)
                  navigate('users-mgmt', term.trim())
                }}
              >
                Cari “{term.trim()}” di Data Karyawan
              </button>
            )}
            {!matches.length && (
              <p role="status" className="py-3">
                Menu tidak ditemukan.
              </p>
            )}
            {matches.map(([id, title]) => (
              <button
                className="rounded-lg p-3 text-left hover:bg-indigo-50"
                key={id}
                onClick={() => {
                  setFinder(false)
                  navigate(id)
                }}
              >
                {title}
              </button>
            ))}
          </div>
        </Modal>
        {isClockedIn && (
          <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 md:flex">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Sedang bekerja
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((value) => !value)
              setDropOpen(false)
            }}
            className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition-colors hover:text-indigo-600"
            aria-label="Notifikasi"
            aria-expanded={notificationsOpen}
          >
            <Bell size={18} />
            {!!alerts.data?.length && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-rose-500" />
            )}
          </button>
          {notificationsOpen && (
            <div className="absolute -right-12 top-full mt-2 w-[min(320px,calc(100vw-32px))] sm:right-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="border-b border-slate-100 p-4">
                <p className="text-sm font-bold text-slate-900">Notifikasi</p>
                <p className="mt-0.5 text-xs text-slate-400">Informasi penting untuk Anda</p>
              </div>
              <div className="max-h-[55dvh] overflow-y-auto p-2">
                {alerts.isError ? (
                  <button className="p-3" onClick={() => alerts.refetch()}>
                    Gagal memuat. Coba lagi
                  </button>
                ) : !alerts.data?.length ? (
                  <p className="p-3 text-sm">{alerts.isLoading ? 'Memuat…' : 'Tidak ada pengingat aktif.'}</p>
                ) : (
                  alerts.data.map((a) => (
                    <button
                      key={a.path}
                      className="mb-1 block min-h-11 w-full rounded-xl bg-indigo-50 p-3 text-left text-sm font-semibold text-indigo-900"
                      onClick={() => {
                        setNotificationsOpen(false)
                        router.get(a.path)
                      }}
                    >
                      {a.text}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            aria-label="Menu akun"
            aria-expanded={dropOpen}
            type="button"
            onClick={() => {
              setDropOpen((value) => !value)
              setNotificationsOpen(false)
            }}
            className="flex items-center gap-2 rounded-xl border border-transparent p-1.5 transition-colors hover:border-slate-200 hover:bg-white"
          >
            <Avatar
              initials={user.name.slice(0, 2).toUpperCase()}
              size="sm"
              color={user.role === 'HR' ? 'violet' : 'blue'}
            />
            <div className="hidden max-w-[140px] text-left md:block">
              <p className="truncate text-xs font-bold text-slate-800">{user.name}</p>
              <p className="truncate text-[10px] text-slate-400">{roleLabel}</p>
            </div>
            <ChevronDown size={14} className="hidden text-slate-400 md:block" />
          </button>
          {dropOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
              <div className="mb-1 rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="truncate text-xs font-bold text-slate-800">{user.name}</p>
                <p className="truncate text-[11px] text-slate-400">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onProfile()
                  setDropOpen(false)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <UserRound size={16} className="text-indigo-500" />
                Profil Saya
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogout()
                  setDropOpen(false)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut size={16} />
                Keluar
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
