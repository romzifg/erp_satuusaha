import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Pages, Retry } from '@/components/Records'
import { allPages } from '@/lib/records'
import { today } from '../operations/common'
import { Card, Badge, StatCard, EmptyState } from '@/components/ui'
import { ClockWidget } from '@/components/ClockWidget'
import { attendanceService, type AttendanceRecord } from '@/lib/services/attendanceService'
import { fmtShort, cn } from '@/lib/utils'
import type { User } from '@/types'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Smartphone,
  Wifi,
  XCircle,
} from 'lucide-react'

// ─── Helper format waktu dari ISO string ─────────────────────────────────────
function fmtClock(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function fmtDuration(minutes: number | null): string {
  if (!minutes) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}j ${m}m`
}

// ─── Attendance Page (Clock In/Out) ───────────────────────────────────────────
export function AttendancePage() {
  const loc = useQuery({
    queryKey: ['clock-locations'],
    queryFn: () => attendanceService.getLocations(),
    gcTime: 0,
  })
  const locations = loc.data ?? []
  const loadingLoc = loc.isLoading

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-600">
            <Clock size={13} />
            Kehadiran hari ini
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Absensi</h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat kehadiran dengan verifikasi lokasi dan foto selfie.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700">
          <ShieldCheck size={17} /> Verifikasi kehadiran
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(480px,1.18fr)_minmax(330px,.82fr)]">
        <ClockWidget />

        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Lokasi kantor aktif</p>
                <p className="mt-1 text-xs text-slate-400">Lokasi yang dapat digunakan untuk WFO</p>
              </div>
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Building2 size={19} />
              </div>
            </div>
            {loadingLoc && (
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-400">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500" />
                Memuat lokasi...
              </div>
            )}
            {loc.isError && <Retry label="Lokasi kantor gagal dimuat." retry={loc.refetch} />}
            {!loc.isError && !loadingLoc && locations.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center">
                <MapPin size={24} className="mx-auto text-slate-300" />
                <p className="mt-2 text-xs text-slate-400">Belum ada lokasi kantor yang dikonfigurasi</p>
              </div>
            )}
            <div className="space-y-2">
              {locations.map((location) => (
                <div
                  key={location.id}
                  className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm">
                    <MapPin size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-800">{location.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {location.latitude}, {location.longitude}
                    </p>
                    <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-600">
                      <LocateFixed size={12} />
                      Radius {location.radiusMeters} meter
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-4">
              <p className="text-sm font-bold text-slate-900">Sebelum melakukan absensi</p>
              <p className="mt-1 text-xs text-slate-400">Pastikan perangkat Anda sudah siap</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
              {[
                { icon: Smartphone, title: 'Kamera', desc: 'Izinkan akses selfie', color: 'indigo' },
                { icon: LocateFixed, title: 'Lokasi', desc: 'Aktifkan GPS akurat', color: 'cyan' },
                { icon: Wifi, title: 'Internet', desc: 'Gunakan koneksi stabil', color: 'emerald' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 xl:p-3.5 2xl:block"
                >
                  <div
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-xl 2xl:mb-3',
                      item.color === 'indigo'
                        ? 'bg-indigo-50 text-indigo-600'
                        : item.color === 'cyan'
                          ? 'bg-cyan-50 text-cyan-600'
                          : 'bg-emerald-50 text-emerald-600',
                    )}
                  >
                    <item.icon size={17} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">{item.title}</p>
                    <p className="mt-0.5 text-[10px] leading-4 text-slate-400">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="rounded-[22px] bg-[#11142d] p-5 text-white shadow-xl shadow-indigo-950/10">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-cyan-300">
                <ShieldCheck size={19} />
              </div>
              <div>
                <p className="text-sm font-bold">Privasi tetap terjaga</p>
                <p className="mt-1 text-xs leading-5 text-slate-300">
                  Foto dan koordinat hanya digunakan sebagai bukti kehadiran dan dapat diakses oleh pihak
                  berwenang.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Attendance History ───────────────────────────────────────────────────────
export function AttendanceHistory({ user }: { user: User }) {
  const [filter, setFilter] = useState('all')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [page, setPage] = useState(1)
  const history = useQuery({
    queryKey: ['personal-history', user.id, month],
    enabled: !!month,
    gcTime: 0,
    queryFn: () =>
      allPages<AttendanceRecord>((page) =>
        attendanceService.getHistory({
          month,
          page,
          limit: 50,
        }),
      ),
  })
  const monthRecords = history.data ?? []
  const records = monthRecords.filter((item) => filter === 'all' || item.status === filter)
  const loading = history.isLoading

  const present = monthRecords.filter((a) => a.status === 'present').length
  const late = monthRecords.filter((a) => a.status === 'late').length
  const absent = monthRecords.filter((a) => a.status === 'absent').length

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Riwayat Absensi</h1>
          <p className="text-gray-400 text-sm mt-0.5">Rekaman kehadiran Anda</p>
        </div>
        {/* Month picker */}
        <label className="text-sm font-semibold">
          Periode
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value)
              setPage(1)
            }}
            className="ml-2 min-h-11 rounded-xl border border-slate-200 bg-white px-3"
          />
        </label>
      </div>

      {history.data && !history.isError && (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          <StatCard label="Tepat Waktu" value={present} icon={<CheckCircle2 size={18} />} color="emerald" />
          <StatCard label="Terlambat" value={late} icon={<Clock size={18} />} color="amber" />
          <StatCard label="Absen" value={absent} icon={<XCircle size={18} />} color="rose" />
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 pb-1">
        {[
          ['all', 'Semua'],
          ['present', 'Tepat Waktu'],
          ['late', 'Terlambat'],
          ['absent', 'Absen'],
        ].map(([v, l]) => (
          <button
            key={v}
            aria-pressed={filter === v}
            onClick={() => {
              setPage(1)
              setFilter(v)
            }}
            className={cn(
              'flex-shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition-all border',
              filter === v
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300',
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {/* List */}
      {!month ? (
        <p>Pilih periode.</p>
      ) : history.isError ? (
        <Retry label="Riwayat kehadiran gagal dimuat." retry={history.refetch} />
      ) : loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {records.length === 0 && (
            <EmptyState
              icon={<ClipboardList size={40} className="text-gray-300" />}
              title="Tidak ada data"
              desc={`Tidak ada rekaman untuk bulan ${month}`}
            />
          )}
          {records.slice((page - 1) * 15, page * 15).map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center text-lg border',
                      a.status === 'present'
                        ? 'bg-emerald-50 border-emerald-100'
                        : a.status === 'late'
                          ? 'bg-amber-50 border-amber-100'
                          : 'bg-gray-50 border-gray-100',
                    )}
                  >
                    {a.status === 'present' ? (
                      <CheckCircle2 size={16} className="text-emerald-500" />
                    ) : a.status === 'late' ? (
                      <Clock size={16} className="text-amber-500" />
                    ) : (
                      <XCircle size={16} className="text-rose-500" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{fmtShort(a.date)}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {a.workType && <Badge status={a.workType} />}
                      <span className="text-xs text-gray-400">{fmtDuration(a.workDurationMinutes)}</span>
                      {a.workType === 'WFO' && a.isWithinRadius !== null && (
                        <span
                          className={cn(
                            'text-[10px] px-1.5 py-0.5 rounded-full border font-medium',
                            a.isWithinRadius
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              : 'bg-red-50 text-red-500 border-red-200',
                          )}
                        >
                          {a.isWithinRadius ? (
                            <span className="flex items-center gap-1 text-emerald-600">
                              <MapPin size={13} /> Dalam radius
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-amber-500">
                              <AlertTriangle size={13} /> Luar radius
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <Badge status={a.status} />
                  {a.clockInTime && (
                    <p className="text-xs text-gray-400 mt-1.5">
                      {fmtClock(a.clockInTime)} – {fmtClock(a.clockOutTime)}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pages page={page} total={Math.ceil(records.length / 15)} onChange={setPage} />
    </div>
  )
}
