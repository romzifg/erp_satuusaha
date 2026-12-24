import { cn, STATUS_CONFIG, type StatusKey } from '@/lib/utils'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { showDialog } from '@/lib/dialog'
import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  type ReactNode,
} from 'react'

// ─── Badge ────────────────────────────────────────────────────────────────────
interface BadgeProps {
  status: StatusKey
  children?: ReactNode
  className?: string
}
export function Badge({ status, children, className }: BadgeProps) {
  const c = STATUS_CONFIG[status] ?? STATUS_CONFIG.waiting
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border',
        c.bg,
        c.text,
        c.border,
        className,
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', c.dot)} />
      {children ?? c.label}
    </span>
  )
}

// ─── Avatar ───────────────────────────────────────────────────────────────────
type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
type AvatarColor = 'blue' | 'violet' | 'emerald' | 'amber'
interface AvatarProps {
  initials: string
  size?: AvatarSize
  color?: AvatarColor
  className?: string
}
export function Avatar({ initials, size = 'md', color = 'blue', className }: AvatarProps) {
  const S = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-sm',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16 text-xl',
  }
  const C = { blue: 'bg-blue-600', violet: 'bg-violet-600', emerald: 'bg-emerald-600', amber: 'bg-amber-500' }
  return (
    <div
      className={cn(
        'flex flex-shrink-0 items-center justify-center rounded-2xl font-bold text-white shadow-sm ring-2 ring-white',
        S[size],
        C[color],
        className,
      )}
    >
      {initials}
    </div>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
interface CardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  noPad?: boolean
}
export function Card({ children, className, onClick, noPad }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-[22px] border border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(15,23,42,0.045)]',
        !noPad && 'p-4 sm:p-5',
        onClick &&
          'cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_14px_38px_rgba(79,70,229,0.10)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

// ─── Button ───────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost' | 'outline' | 'destructive'
type BtnSize = 'xs' | 'sm' | 'md' | 'lg'
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant
  size?: BtnSize
  full?: boolean
}
export function Btn({ children, variant = 'primary', size = 'md', full, className, ...props }: BtnProps) {
  const V: Record<BtnVariant, string> = {
    primary: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200/70',
    secondary: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-sm',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-200/60',
    ghost: 'text-slate-400 hover:text-slate-700 hover:bg-slate-100',
    outline: 'border border-indigo-200 text-indigo-700 hover:bg-indigo-50',
    destructive: 'border border-red-200 text-red-600 hover:bg-red-50',
  }
  const S: Record<BtnSize, string> = {
    xs: 'px-2.5 py-1 text-xs',
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  }
  return (
    <button
      {...props}
      className={cn(
        'flex min-h-10 items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        V[variant],
        S[size],
        full && 'w-full',
        className,
      )}
    >
      {children}
    </button>
  )
}

// ─── Input ────────────────────────────────────────────────────────────────────
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}
export function Input({ label, error, hint, className, ...props }: InputProps) {
  const generated = useId()
  props.id ??= generated
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={props.id} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
      )}
      <input
        aria-label={label}
        className={cn(
          'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100/70',
          error && 'border-red-300',
          className,
        )}
        {...props}
      />
      {hint && !error && <p className="text-xs text-gray-400">{hint}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}

// ─── Select ───────────────────────────────────────────────────────────────────
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
}
export function Select({ label, className, children, ...props }: SelectProps) {
  const generated = useId()
  props.id ??= generated
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={props.id} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
      )}
      <select
        aria-label={label}
        className={cn(
          'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all hover:border-slate-300 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100/70',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  )
}

// ─── Textarea ─────────────────────────────────────────────────────────────────
interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
}
export function Textarea({ label, hint, className, ...props }: TextareaProps) {
  const generated = useId()
  props.id ??= generated
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={props.id} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
      )}
      <textarea
        aria-label={label}
        className={cn(
          'w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100/70',
          className,
        )}
        {...props}
      />
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

// ─── Modal ────────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  sub?: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  busy?: boolean
  noPad?: boolean
  footer?: ReactNode
}

export function Modal({ open, onClose, title, sub, children, size = 'md', busy, noPad, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const lastAlert = useRef<string | undefined>(undefined)
  useEffect(() => {
    const alert = ref.current?.querySelector('[role="alert"]')
    if (alert && alert.textContent !== lastAlert.current) {
      alert.scrollIntoView({ block: 'nearest' })
    }
    lastAlert.current = alert?.textContent ?? undefined
  })

  useLayoutEffect(() => {
    if (open && ref.current) return showDialog(ref.current)
  }, [open])

  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-xl', xl: 'max-w-3xl' }
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose()
      }}
      className={cn(
        'm-auto w-[calc(100%-1.5rem)] max-h-[92dvh] overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:rounded-3xl',
        widths[size],
      )}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-cyan-50 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="break-words text-base font-bold">
              {title}
            </h2>
            {sub && <p className="mt-1 text-xs text-slate-600">{sub}</p>}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-slate-500 shadow-sm hover:text-indigo-700"
          >
            <X size={18} />
          </button>
        </header>
        <div
          className={cn(
            'min-h-0 overflow-y-auto overscroll-contain scroll-py-4 [overflow-wrap:anywhere] [&_input]:min-w-0 [&_select]:min-w-0 max-sm:[&_input]:text-base max-sm:[&_select]:text-base max-sm:[&_textarea]:text-base',
            !noPad && 'p-4 sm:p-6',
          )}
        >
          {children}
        </div>
        {footer && (
          <footer className="flex shrink-0 items-stretch justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 [&>button]:min-h-11 max-sm:[&>button]:px-3 max-sm:[&>button:last-child]:flex-1">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  )
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
interface Tab {
  id: string
  label: string
  icon?: string | React.ReactNode
}
interface TabsProps {
  tabs: Tab[]
  active: string
  onChange: (id: string) => void
  className?: string
}
export function Tabs({ tabs, active, onChange, className }: TabsProps) {
  return (
    <div className={cn('flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          aria-pressed={active === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            'flex min-w-0 flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition-all',
            active === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-700',
          )}
        >
          {t.icon && <span>{t.icon}</span>}
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ─── StatCard ─────────────────────────────────────────────────────────────────
type StatColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'violet'
interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  icon: string | React.ReactNode
  color?: StatColor
}
export function StatCard({ label, value, sub, icon, color = 'blue' }: StatCardProps) {
  const C: Record<StatColor, string> = {
    blue: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    violet: 'bg-violet-50 text-violet-600 border-violet-100',
  }
  return (
    <Card className="@container group relative overflow-hidden p-2.5 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500 sm:text-sm">{label}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[28px]">{value}</p>
          {sub && <p className="mt-1 text-[11px] text-slate-400">{sub}</p>}
        </div>
        <div
          className={cn(
            'hidden @[170px]:flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-lg transition-transform group-hover:scale-105',
            C[color],
          )}
        >
          {icon}
        </div>
      </div>
    </Card>
  )
}

// ─── EmptyState ───────────────────────────────────────────────────────────────
interface EmptyProps {
  icon: string | React.ReactNode
  title: string
  desc?: string
  action?: ReactNode
}
export function EmptyState({ icon, title, desc, action }: EmptyProps) {
  return (
    <div className="text-center py-10">
      <div className="text-4xl mb-3">{icon}</div>
      <p className="font-medium text-gray-600">{title}</p>
      {desc && <p className="text-sm text-gray-400 mt-1">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ─── Spinner ─────────────────────────────────────────────────────────────────
interface SpinnerProps {
  size?: 'sm' | 'md'
  color?: string
}
export function Spinner({ size = 'md', color = 'border-white' }: SpinnerProps) {
  const S = { sm: 'w-3.5 h-3.5 border-2', md: 'w-4 h-4 border-2' }
  return (
    <span
      className={cn('rounded-full animate-spin border-white/30', S[size], color, `border-t-white`)}
      style={{ borderTopColor: 'white' }}
    />
  )
}

// ─── Sidebar Toggle ───────────────────────────────────────────────────────────
interface SidebarToggleProps {
  collapsed: boolean
  onToggle: () => void
}
export function SidebarToggle({ collapsed, onToggle }: SidebarToggleProps) {
  return (
    <button onClick={onToggle} className="text-gray-300 hover:text-gray-500 transition-colors p-1">
      {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
    </button>
  )
}
