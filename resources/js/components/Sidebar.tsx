import { useId, useState, useEffect, useRef } from 'react'
import {
  NotebookTabs,
  Banknote,
  Package,
  Kanban,
  ContactRound,
  FileText,
  BookOpen,
  ShieldCheck,
  ShoppingCart,
  Warehouse,
  ReceiptText,
  Wallet,
  BarChart3,
  Building2,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  X,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Home,
  MapPin,
  Palmtree,
  Settings2,
  SlidersHorizontal,
  UsersRound,
  CalendarRange,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui'
import { BrandMark } from '@/components/BrandMark'
import type { User } from '@/types'

interface MenuItem {
  id: string
  label: string
  icon: typeof Home
}

const groups: { label: string; icon: typeof Home; items: MenuItem[] }[] = [
  {
    label: 'HRIS',
    icon: UsersRound,
    items: [
      { id: 'attendance', label: 'Absensi Saya', icon: Clock3 },
      { id: 'history', label: 'Riwayat Kehadiran', icon: CalendarCheck2 },
      { id: 'leave', label: 'Cuti & Izin', icon: Palmtree },
      { id: 'mine', label: 'Jadwal, Tugas & Slip', icon: NotebookTabs },
      { id: 'att-mgmt', label: 'Kehadiran Tim', icon: Clock3 },
      { id: 'leave-mgmt', label: 'Persetujuan Cuti', icon: ClipboardCheck },
      { id: 'team', label: 'Shift, Klaim & KPI', icon: ClipboardCheck },
      { id: 'payroll', label: 'Payroll & Slip Gaji', icon: Banknote },
      { id: 'reports', label: 'Laporan SDM', icon: BarChart3 },
    ],
  },
  {
    label: 'POS & Inventori',
    icon: ShoppingCart,
    items: [
      { id: 'pos', label: 'Kasir', icon: ShoppingCart },
      { id: 'inventory', label: 'Stok & Produk', icon: Warehouse },
      { id: 'warehouses', label: 'Gudang & Transfer', icon: Package },
      { id: 'settings', label: 'Format Struk', icon: ReceiptText },
    ],
  },
  {
    label: 'Penjualan & CRM',
    icon: ContactRound,
    items: [
      { id: 'crm', label: 'CRM & Peluang', icon: ContactRound },
      { id: 'billing', label: 'Invoice & Tagihan', icon: FileText },
    ],
  },
  {
    label: 'Accounting',
    icon: Wallet,
    items: [
      { id: 'ledger', label: 'Pembukuan & Anggaran', icon: BookOpen },
      { id: 'accounting', label: 'Laba Rugi & Catatan', icon: Wallet },
    ],
  },
  {
    label: 'Kolaborasi',
    icon: Kanban,
    items: [
      { id: 'workplace', label: 'Aktivitas Kantor', icon: CalendarDays },
      { id: 'projects', label: 'Proyek & Tugas', icon: Kanban },
    ],
  },
  {
    label: 'Organisasi',
    icon: Building2,
    items: [
      { id: 'users-mgmt', label: 'Data Karyawan', icon: UsersRound },
      { id: 'division-mgmt', label: 'Divisi & Jabatan', icon: Building2 },
      { id: 'loc-setting', label: 'Lokasi Kantor', icon: MapPin },
      { id: 'assets', label: 'Aset Perusahaan', icon: Package },
    ],
  },
  {
    label: 'Administrasi',
    icon: Settings2,
    items: [
      { id: 'access', label: 'Peran & Akses', icon: ShieldCheck },
      { id: 'leave-settings', label: 'Master Cuti & Kuota', icon: CalendarRange },
      { id: 'approval-setting', label: 'Alur Persetujuan', icon: SlidersHorizontal },
    ],
  },
]

interface SidebarProps {
  allowed: (id: string) => boolean
  mobile?: boolean
  roleLabel: string
  user: User
  active: string
  onChange: (id: string) => void
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({
  allowed,
  mobile = false,
  roleLabel,
  user,
  active,
  onChange,
  collapsed,
  onToggle,
}: SidebarProps) {
  const nav = useRef<HTMLElement>(null)
  const prefix = useId()
  const visible = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allowed(item.id)),
    }))
    .filter((group) => group.items.length > 0)
  const current = visible.find((group) => group.items.some((item) => item.id === active))?.label
  const [expanded, setExpanded] = useState<string[]>(() => (current ? [current] : []))
  const [previous, setPrevious] = useState(active)
  if (previous !== active) {
    setPrevious(active)
    if (current && !expanded.includes(current)) setExpanded(mobile ? [current] : [...expanded, current])
  }

  useEffect(() => {
    if (!mobile) return
    const group = nav.current?.querySelector('[aria-expanded="true"]')
    const panel = group?.nextElementSibling
    const target = panel?.querySelector('[aria-current]') ?? panel?.firstElementChild
    target?.scrollIntoView({ block: 'nearest' })
  }, [mobile, expanded])

  const toggle = (label: string) => {
    setExpanded((open) =>
      open.includes(label) ? open.filter((name) => name !== label) : mobile ? [label] : [...open, label],
    )
  }

  const renderItem = ({ id, label, icon: Icon }: MenuItem) => {
    const selected = active === id
    return (
      <button
        key={id}
        type="button"
        aria-label={label}
        aria-current={selected ? 'page' : undefined}
        title={collapsed ? label : undefined}
        onClick={() => onChange(id)}
        className={cn(
          'group flex min-h-[44px] w-full items-center rounded-xl font-semibold transition-colors',
          collapsed ? 'justify-center' : 'gap-2.5 px-3 text-left',
          selected
            ? 'bg-white text-slate-950 shadow-md shadow-black/10'
            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white',
        )}
      >
        <Icon size={18} className={cn('shrink-0', selected ? 'text-indigo-600' : 'text-slate-400')} />
        {!collapsed && <span>{label}</span>}
        {!collapsed && selected && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-cyan-400" />}
      </button>
    )
  }

  return (
    <aside
      className={cn(
        'inset-y-0 left-0 z-40 flex flex-col overflow-hidden bg-[#11142d] text-white shadow-2xl shadow-slate-950/10 transition-[width] duration-300',
        mobile ? 'absolute w-full' : collapsed ? 'fixed w-[88px]' : 'fixed w-[272px]',
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center border-b border-white/10',
          mobile ? 'h-16' : 'h-[82px]',
          collapsed ? 'justify-center px-3' : mobile ? 'gap-1 px-3' : 'px-6',
        )}
      >
        <BrandMark compact={collapsed} inverse />
        {mobile && (
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onToggle}
            className="ml-auto grid size-11 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/10"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav
        ref={nav}
        aria-label="Menu Utama"
        className="nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 text-sm"
      >
        {renderItem({
          id: 'dashboard',
          label: user.role === 'HR' ? 'Ringkasan Tim' : 'Ringkasan',
          icon: Home,
        })}
        <div className="my-2 border-t border-white/10" />
        {visible.map(({ label, icon: Icon, items }) => {
          const open = expanded.includes(label)
          const selected = current === label
          const panelId = prefix + '-' + items[0].id
          return (
            <div key={label} className={collapsed ? 'border-b border-white/10 py-1' : 'mb-1'}>
              {!collapsed && (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => toggle(label)}
                  className={cn(
                    'flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 font-bold transition-colors hover:bg-white/10',
                    selected ? 'bg-indigo-400/15 text-indigo-200' : 'text-slate-200',
                  )}
                >
                  <Icon size={19} className={selected ? 'text-indigo-300' : 'text-slate-400'} />
                  {label}
                  <span className="ml-auto" />
                  {selected && !open && <span className="size-1.5 rounded-full bg-cyan-400" />}
                  <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
                </button>
              )}
              <div
                id={panelId}
                hidden={!collapsed && !open}
                className={collapsed ? '' : 'ml-5 border-l border-white/10 py-1 pl-2 text-[13px]'}
              >
                {items.map(renderItem)}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!collapsed && (
          <button
            type="button"
            onClick={() => onChange('profile')}
            className="flex w-full items-center gap-3 rounded-2xl bg-white/[0.06] p-3 text-left transition-colors hover:bg-white/10"
          >
            <Avatar
              initials={user.name.slice(0, 2).toUpperCase()}
              size="sm"
              color={user.role === 'HR' ? 'violet' : 'blue'}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-slate-400">{roleLabel}</p>
            </div>
            <Settings2 size={15} className="text-slate-500" />
          </button>
        )}
        {!mobile && (
          <button
            type="button"
            onClick={onToggle}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-white"
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? (
              <ChevronRight size={18} />
            ) : (
              <>
                <ChevronLeft size={16} />
                <span>Ciutkan Menu</span>
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  )
}
