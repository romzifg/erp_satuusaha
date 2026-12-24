import {
  CalendarDays,
  ShieldCheck,
  ShoppingCart,
  Warehouse,
  Wallet,
  Clock3,
  Home,
  Menu,
  Palmtree,
  UsersRound,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { User } from '@/types'

interface MobileNavProps {
  permissions: string[]
  user: User
  active: string
  onChange: (id: string) => void
  onMore: () => void
}

export function MobileNav({ permissions, user, active, onChange, onMore }: MobileNavProps) {
  const shortcuts = [
    { id: 'pos', label: 'Kasir', icon: ShoppingCart },
    { id: 'inventory', label: 'Stok', icon: Warehouse },
    { id: 'accounting', label: 'Keuangan', icon: Wallet },
    { id: 'users-mgmt', label: 'Tim', icon: UsersRound },
  ].filter((item) => permissions.includes(item.id))
  const personal = [
    { id: 'attendance', label: 'Absensi', icon: Clock3 },
    { id: 'leave', label: 'Cuti', icon: Palmtree },
    { id: 'workplace', label: 'Aktivitas', icon: CalendarDays },
  ]
  const items = [
    { id: 'dashboard', label: 'Beranda', icon: Home },
    ...(user.role === 'HR'
      ? [
          { id: 'access', label: 'Akses', icon: ShieldCheck },
          { id: 'users-mgmt', label: 'Tim', icon: UsersRound },
          { id: 'pos', label: 'Kasir', icon: ShoppingCart },
        ]
      : [...shortcuts, ...personal].slice(0, 3)),
    { id: 'more', label: 'Lainnya', icon: Menu },
  ]

  return (
    <nav
      aria-label="Navigasi cepat"
      className="safe-bottom fixed inset-x-2 bottom-2 z-40 rounded-2xl border border-slate-200 bg-white p-1 shadow-lg lg:hidden"
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const Icon = item.icon
          const selected = active === item.id || (item.id === 'more' && !items.some((i) => i.id === active))
          return (
            <button
              key={item.id}
              aria-current={active === item.id ? 'page' : undefined}
              type="button"
              onClick={item.id === 'more' ? onMore : () => onChange(item.id)}
              className={cn(
                'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold active:scale-95',
                selected ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100',
              )}
            >
              <Icon size={19} strokeWidth={selected ? 2.5 : 2} />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
