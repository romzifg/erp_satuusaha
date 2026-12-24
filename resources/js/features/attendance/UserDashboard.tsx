import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  History,
  Palmtree,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import { Badge, Card, EmptyState, StatCard } from '@/components/ui'
import { ClockWidget } from '@/components/ClockWidget'
import { dashboardService, type DashboardData, type LeaveBalance } from '@/lib/services/dashboardService'
import { fmtDate, fmtShort, LEAVE_LABELS, cn } from '@/lib/utils'
import type { User } from '@/types'

function fmtClock(iso: string | null): string {
  return iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'
}

function fmtDuration(minutes: number | null): string {
  if (!minutes) return '—'
  return `${Math.floor(minutes / 60)}j ${minutes % 60}m`
}

function getBalance(balances: LeaveBalance[], type: string): number {
  const balance = balances.find((item) => item.leaveType === type)
  return balance ? balance.totalDays - balance.usedDays : 0
}

export function UserDashboard({ user, onNavigate }: { user: User; onNavigate: (id: string) => void }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchDashboard = () => {
    setLoading(true)
    dashboardService
      .getDashboardData()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  const attendance = data?.attendance ?? []
  const leaves = data?.leaves ?? []
  const balances = data?.balances ?? []
  const eligibleTypes = data?.eligibleTypes ?? []
  const todayRecord = data?.todayRecord
  const isClockedIn = !!todayRecord?.clockInTime && !todayRecord?.clockOutTime
  const isClockedOut = !!todayRecord?.clockInTime && !!todayRecord?.clockOutTime
  const present = attendance.filter((item) => item.status === 'present').length
  const late = attendance.filter((item) => item.status === 'late').length
  const absent = attendance.filter((item) => item.status === 'absent').length
  const annualLeft = getBalance(balances, 'annual')
  const annualEligible = eligibleTypes.some((type) => type.code === 'annual')
  const attendanceRate = attendance.length ? Math.round(((present + late) / attendance.length) * 100) : 0

  if (loading)
    return (
      <div className="space-y-5">
        <div className="h-48 animate-pulse rounded-[28px] bg-slate-200/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-[22px] bg-slate-200/70" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
          <div className="h-96 animate-pulse rounded-[22px] bg-slate-200/70" />
          <div className="h-96 animate-pulse rounded-[22px] bg-slate-200/70" />
        </div>
      </div>
    )
  if (!data)
    return (
      <div role="alert">
        Ringkasan gagal dimuat.{' '}
        <button type="button" className="font-bold text-indigo-700" onClick={fetchDashboard}>
          Coba Lagi
        </button>
      </div>
    )
  const badgeStatus = isClockedOut || isClockedIn ? 'present' : 'absent'
  const firstName = user.name.split(' ')[0]

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="rounded-2xl bg-[#11142d] p-4 text-white sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Badge status={badgeStatus} className="mb-4 border-white/10 bg-white/10 text-white">
              {isClockedOut ? 'Hari kerja selesai' : isClockedIn ? 'Sedang bekerja' : 'Siap memulai hari'}
            </Badge>
            <h1 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              Selamat datang, {firstName}.
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {fmtDate(new Date())} · {user.position?.name ?? 'Karyawan'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-slate-950 transition-transform active:scale-95"
            >
              <Clock3 size={16} className="text-indigo-600" />
              Buka absensi
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leave')}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.07] px-4 text-xs font-bold text-white transition-colors hover:bg-white/10"
            >
              <Palmtree size={16} />
              Ajukan cuti
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Kehadiran"
          value={`${attendanceRate}%`}
          sub="tingkat bulan ini"
          icon={<TrendingUp size={19} />}
          color="emerald"
        />
        <StatCard
          label="Hadir"
          value={present}
          sub="hari bulan ini"
          icon={<CheckCircle2 size={19} />}
          color="blue"
        />
        <StatCard
          label="Terlambat"
          value={late}
          sub={late ? 'perlu diperbaiki' : 'tepat waktu'}
          icon={<Clock3 size={19} />}
          color="amber"
        />
        <StatCard
          label={annualEligible ? 'Sisa Cuti' : 'Cuti Tersedia'}
          value={annualEligible ? annualLeft : '∞'}
          sub={annualEligible ? 'hari tahunan' : 'sakit & unpaid'}
          icon={<Palmtree size={19} />}
          color="violet"
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.08fr_.92fr]">
        <ClockWidget onClockAction={fetchDashboard} />
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">Ringkasan produktivitas</p>
                <p className="mt-1 text-xs text-slate-400">Performa kehadiran bulan berjalan</p>
              </div>
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Target size={19} />
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-extrabold tracking-tight text-slate-950">{attendanceRate}%</p>
                  <p className="mt-1 text-xs text-slate-500">Attendance health</p>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[10px] font-bold',
                    attendanceRate >= 90 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
                  )}
                >
                  {attendanceRate >= 90 ? 'Sangat baik' : 'Perlu perhatian'}
                </span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                  style={{ width: `${attendanceRate}%` }}
                />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 divide-x divide-slate-100 rounded-2xl border border-slate-100 py-3 text-center">
              <div>
                <p className="text-lg font-extrabold text-emerald-600">{present}</p>
                <p className="text-[10px] text-slate-400">Tepat waktu</p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-amber-500">{late}</p>
                <p className="text-[10px] text-slate-400">Terlambat</p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-rose-500">{absent}</p>
                <p className="text-[10px] text-slate-400">Tidak hadir</p>
              </div>
            </div>
          </Card>

          <button
            onClick={() => onNavigate('workplace')}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-bold text-indigo-700"
          >
            Agenda dan Pengumuman <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">Aktivitas kehadiran</p>
              <p className="mt-1 text-xs text-slate-400">Lima catatan terakhir Anda</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="flex items-center gap-1 text-xs font-bold text-indigo-600"
            >
              Lihat semua <ArrowRight size={13} />
            </button>
          </div>
          {attendance.length === 0 ? (
            <EmptyState
              icon={<History size={36} className="text-slate-300" />}
              title="Belum ada rekaman"
              desc="Aktivitas absensi akan muncul di sini."
            />
          ) : (
            <div className="space-y-1">
              {attendance.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl px-1 py-2.5 hover:bg-slate-50"
                >
                  <div
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                      item.status === 'present'
                        ? 'bg-emerald-50 text-emerald-600'
                        : item.status === 'late'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-rose-50 text-rose-600',
                    )}
                  >
                    {item.status === 'present' ? (
                      <CheckCircle2 size={17} />
                    ) : item.status === 'late' ? (
                      <Clock3 size={17} />
                    ) : (
                      <XCircle size={17} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-800">{fmtShort(item.date)}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {item.workType ?? '—'} · {fmtDuration(item.workDurationMinutes)}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge status={item.status} />
                    {item.clockInTime && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        {fmtClock(item.clockInTime)}–{fmtClock(item.clockOutTime)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">Cuti & izin</p>
              <p className="mt-1 text-xs text-slate-400">Status permintaan terakhir</p>
            </div>
            <CalendarDays size={19} className="text-indigo-500" />
          </div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-indigo-50 p-3">
              <p className="text-xl font-extrabold text-indigo-700">{annualEligible ? annualLeft : '—'}</p>
              <p className="mt-1 text-[10px] font-semibold text-indigo-500">Sisa tahunan</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-xl font-extrabold text-emerald-700">∞</p>
              <p className="mt-1 text-[10px] font-semibold text-emerald-500">Sakit tersedia</p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3">
              <p className="text-xl font-extrabold text-amber-700">
                {leaves.filter((item) => item.status === 'pending').length}
              </p>
              <p className="mt-1 text-[10px] font-semibold text-amber-500">Menunggu</p>
            </div>
          </div>
          <div className="space-y-2">
            {leaves.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">Belum ada pengajuan cuti</p>
            ) : (
              leaves.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {item.type?.name ?? LEAVE_LABELS[item.leaveType] ?? item.leaveType}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {fmtShort(item.startDate)} – {fmtShort(item.endDate)} · {item.totalDays} hari
                    </p>
                  </div>
                  <Badge status={item.status} />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
