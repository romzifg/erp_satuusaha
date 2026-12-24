import { cn } from '@/lib/utils'

export function BrandMark({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <img
        src="/satuusaha.svg"
        alt={compact ? 'SatuUsaha' : ''}
        width={compact ? 40 : 44}
        height={compact ? 40 : 44}
        className="shrink-0 drop-shadow-md"
      />
      {!compact && (
        <div className="min-w-0">
          <p className={cn('truncate text-[15px] font-extrabold tracking-tight', inverse ? 'text-white' : 'text-slate-950')}>SatuUsaha</p>
          <p className={cn('truncate text-[10px] font-semibold uppercase tracking-[0.16em]', inverse ? 'text-indigo-200' : 'text-slate-400')}>HRIS · POS · Accounting</p>
        </div>
      )}
    </div>
  )
}
