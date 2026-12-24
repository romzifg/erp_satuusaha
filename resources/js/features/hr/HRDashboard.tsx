import { useCallback, useEffect, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  Home,
  TrendingUp,
  UserCheck,
  UsersRound,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, StatCard } from '@/components/ui'
import { hrService, type HRAttendance, type HRLeave } from '@/lib/services/hrService'
import { fmtDate, fmtShort, LEAVE_LABELS } from '@/lib/utils'
import { getInitials } from './shared'

export function HRDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const [summary, setSummary] = useState<any>(null)
  const [todayAtt, setTodayAtt] = useState<HRAttendance[]>([])
  const [pendingLeaves, setPendingLeaves] = useState<HRLeave[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const [error, setError] = useState('')
  const fetchData = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [summaryData, attendanceData, leaveData] = await Promise.all([
        hrService.getSummary(),
        hrService.getTodayAttendance(),
        hrService.getPendingLeaves(),
      ])
      setSummary(summaryData)
      setTodayAtt(attendanceData)
      setPendingLeaves(leaveData)
    } catch {
      setError('Ringkasan tim gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleDecision = async (id: number, approve: boolean) => {
    setActionLoading(id)
    try {
      if (approve) await hrService.approveLeave(id)
      else await hrService.rejectLeave(id)
      setPendingLeaves((items) => items.filter((item) => item.id !== id))
      setSummary((value: any) =>
        value ? { ...value, pendingLeaves: Math.max(0, value.pendingLeaves - 1) } : value,
      )
    } catch {
      setError('Keputusan belum dapat dikonfirmasi. Periksa kembali daftar cuti.')
    } finally {
      setActionLoading(null)
    }
  }

  if (loading)
    return (
      <div className="space-y-5">
        <div className="h-48 animate-pulse rounded-[28px] bg-slate-200/70" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-[22px] bg-slate-200/70" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="h-80 animate-pulse rounded-[22px] bg-slate-200/70" />
          <div className="h-80 animate-pulse rounded-[22px] bg-slate-200/70" />
        </div>
      </div>
    )

  if (error && !summary)
    return (
      <div role="alert">
        {error} <Btn onClick={fetchData}>Coba Lagi</Btn>
      </div>
    )
  const totalUsers = summary?.totalUsers ?? 0
  const presentToday = summary?.presentToday ?? 0
  const attendanceRate = totalUsers ? Math.round((presentToday / totalUsers) * 100) : 0

  return (
    <div className="space-y-5 sm:space-y-6">
      {error && (
        <div role="alert">
          {error} <Btn onClick={fetchData}>Coba Lagi</Btn>
        </div>
      )}
      <section className="rounded-2xl bg-[#11142d] p-4 text-white sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold">Ringkasan Tim</h1>
            <p className="text-sm text-slate-200">{fmtDate(new Date())}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn variant="secondary" onClick={() => onNavigate('leave-mgmt')}>
              <CheckCircle2 size={16} />
              Tinjau Cuti
            </Btn>
            <Btn onClick={() => onNavigate('reports')}>
              <BarChart3 size={16} />
              Laporan SDM
            </Btn>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Total Karyawan"
          value={totalUsers}
          sub="anggota aktif"
          icon={<UsersRound size={19} />}
          color="blue"
        />
        <StatCard
          label="Hadir Hari Ini"
          value={presentToday}
          sub={`${attendanceRate}% dari tim`}
          icon={<UserCheck size={19} />}
          color="emerald"
        />
        <StatCard
          label="Menunggu Persetujuan"
          value={summary?.pendingLeaves ?? 0}
          sub="permintaan cuti"
          icon={<Clock3 size={19} />}
          color="amber"
        />
        <StatCard
          label="Bekerja Remote"
          value={summary?.wfaToday ?? 0}
          sub="WFA hari ini"
          icon={<Home size={19} />}
          color="violet"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[.92fr_1.08fr]">
        <Card>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">Attendance health</p>
              <p className="mt-1 text-xs text-slate-400">Kondisi kehadiran organisasi hari ini</p>
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <TrendingUp size={19} />
            </div>
          </div>
          <div className="flex items-end justify-between rounded-2xl bg-slate-50 p-4">
            <div>
              <p className="text-4xl font-extrabold tracking-tight text-slate-950">{attendanceRate}%</p>
              <p className="mt-1 text-xs text-slate-500">tingkat kehadiran</p>
            </div>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
              Live hari ini
            </span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-400"
              style={{ width: `${attendanceRate}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 text-center">
            <div>
              <p className="text-lg font-extrabold text-emerald-600">{presentToday}</p>
              <p className="text-[10px] text-slate-400">Hadir</p>
            </div>
            <div>
              <p className="text-lg font-extrabold text-violet-600">{summary?.wfaToday ?? 0}</p>
              <p className="text-[10px] text-slate-400">WFA</p>
            </div>
            <div>
              <p className="text-lg font-extrabold text-rose-500">{Math.max(0, totalUsers - presentToday)}</p>
              <p className="text-[10px] text-slate-400">Belum hadir</p>
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-bold">Cuti Menunggu Persetujuan</h2>
          {pendingLeaves.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={38} className="text-emerald-400" />}
              title="Semua sudah diproses"
              desc="Tidak ada pengajuan yang menunggu persetujuan."
            />
          ) : (
            <div className="space-y-2">
              {pendingLeaves.slice(0, 4).map((leave) => (
                <div key={leave.id} className="rounded-2xl border border-slate-100 p-3">
                  <div className="flex items-start gap-3">
                    <Avatar initials={getInitials(leave.user?.name ?? '?')} size="sm" color="violet" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-800">{leave.user?.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {LEAVE_LABELS[leave.leaveType] ?? leave.leaveType} · {fmtShort(leave.startDate)}–
                        {fmtShort(leave.endDate)} · {leave.totalDays} hari
                      </p>
                    </div>
                    <Badge status="pending" />
                  </div>
                  <div className="mt-3 flex gap-2 pl-12">
                    <Btn
                      variant="success"
                      size="xs"
                      className="flex-1"
                      disabled={actionLoading === leave.id}
                      onClick={() => handleDecision(leave.id, true)}
                    >
                      {actionLoading === leave.id ? 'Memproses...' : 'Setujui'}
                    </Btn>
                    <Btn
                      variant="destructive"
                      size="xs"
                      className="flex-1"
                      disabled={actionLoading === leave.id}
                      onClick={() => handleDecision(leave.id, false)}
                    >
                      Tolak
                    </Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">Status tim hari ini</p>
            <p className="mt-1 text-xs text-slate-400">Kehadiran terbaru dari seluruh divisi</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('att-mgmt')}
            className="flex items-center gap-1 text-xs font-bold text-indigo-600"
          >
            Lihat semua <ArrowRight size={13} />
          </button>
        </div>
        {todayAtt.length === 0 ? (
          <EmptyState
            icon={<UsersRound size={38} className="text-slate-300" />}
            title="Belum ada data hari ini"
          />
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {todayAtt.slice(0, 6).map((attendance) => (
              <div
                key={attendance.id}
                className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 hover:bg-slate-50"
              >
                <Avatar initials={getInitials(attendance.user?.name ?? '?')} size="sm" color="blue" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-800">{attendance.user?.name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {attendance.user?.division?.name ?? 'Tanpa divisi'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {attendance.workType && <Badge status={attendance.workType} />}
                  <Badge status={attendance.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
