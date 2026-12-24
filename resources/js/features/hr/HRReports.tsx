import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { UsersRound, CalendarCheck, Palmtree, Home } from 'lucide-react'
import { Card, StatCard, Input, Select } from '@/components/ui'
import { Retry, ExportCsv } from '@/components/Records'
import { hrService } from '@/lib/services/hrService'
import { LEAVE_LABELS } from '@/lib/utils'
import { today } from '../operations/common'

export function HRReports() {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [division, setDivision] = useState('')
  const params = { month, divisionId: division ? Number(division) : undefined }
  const groups = useQuery({
    queryKey: ['report-divisions'],
    queryFn: () => hrService.getDivisions(),
    gcTime: 0,
  })
  const summary = useQuery({ queryKey: ['company-total'], queryFn: () => hrService.getSummary(), gcTime: 0 })
  const report = useQuery({
    queryKey: ['people-report', params],
    enabled: !!month,
    gcTime: 0,
    queryFn: () => Promise.all([hrService.getAttendanceReport(params), hrService.getLeaveReport(params)]),
  })
  const [att, leave] = report.data ?? []
  const a = att?.summary
  const total = a ? a.wfo + a.wfa : 0
  const wfa = total && a ? Math.round((100 * a.wfa) / total) : 0
  const group =
    groups.data?.find((d) => String(d.id) === division)?.name ??
    (division ? 'Divisi ' + division : 'Semua divisi')
  const period = new Date(month + '-01T00:00:00').toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  })
  const rows = () =>
    !att || !leave || !a || (!a.total && !leave.summary.total)
      ? []
      : [
          ['Periode', 'Divisi', 'Indikator', 'Nilai'],
          [month, group, 'Jumlah rekaman', a.total],
          [month, group, 'Kehadiran (%)', a.total ? a.attendanceRate : ''],
          [month, group, 'WFO', a.wfo],
          [month, group, 'WFA', a.wfa],
          [month, group, 'Cuti disetujui', leave.summary.approved],
          ...att.byDivision.map((d) => [month, d.divisionName, 'Kehadiran (%)', d.attendanceRate]),
          ...leave.byType.map((t) => [
            month,
            group,
            'Hari pengajuan ' + (LEAVE_LABELS[t.type] ?? t.type),
            t.totalDays,
          ]),
        ]
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Laporan SDM</h1>
        <ExportCsv name={'laporan-sdm-' + month} rows={rows} disabled={!report.data || report.isError} />
      </header>
      <Card className="grid gap-3 sm:grid-cols-2">
        <Input label="Periode" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Select label="Divisi" value={division} onChange={(e) => setDivision(e.target.value)}>
          <option value="">Semua divisi</option>
          {groups.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Card>
      {groups.isError && <Retry label="Daftar divisi gagal dimuat." retry={groups.refetch} />}
      {summary.isError && <Retry label="Total karyawan gagal dimuat." retry={summary.refetch} />}
      {!month ? (
        <p>Pilih periode laporan.</p>
      ) : report.isError ? (
        <Retry label="Laporan gagal dimuat." retry={report.refetch} />
      ) : !a || !leave || !att ? (
        <p role="status">Memuat laporan…</p>
      ) : (
        <>
          <h2 className="font-semibold">
            {period} · {group}
          </h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Kehadiran"
              value={a.total ? a.attendanceRate + '%' : 'N/A'}
              sub={a.total ? a.total + ' rekaman' : 'Belum ada rekaman'}
              icon={<CalendarCheck />}
              color="emerald"
            />
            <StatCard
              label="Cuti disetujui"
              value={leave.summary.approved}
              icon={<Palmtree />}
              color="amber"
            />
            <StatCard
              label="Proporsi WFA"
              value={total ? wfa + '%' : 'N/A'}
              sub={total ? total + ' rekaman' : 'Belum ada rekaman'}
              icon={<Home />}
              color="violet"
            />
            <StatCard
              label="Karyawan aktif"
              sub="Seluruh perusahaan saat ini"
              value={summary.data?.totalUsers ?? '…'}
              icon={<UsersRound />}
              color="blue"
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4">
              <h2 className="font-bold">Kehadiran per Divisi</h2>
              {!att.byDivision.length && <p>Belum ada rekaman kehadiran.</p>}
              {att.byDivision.map((d) => (
                <div key={d.divisionId}>
                  <p className="flex justify-between gap-3">
                    {d.divisionName}
                    <b>{d.attendanceRate}%</b>
                  </p>
                  <progress
                    className="w-full accent-indigo-600"
                    aria-label={d.divisionName}
                    value={d.attendanceRate}
                    max={100}
                  />
                </div>
              ))}
            </Card>
            <Card className="space-y-4">
              <h2 className="font-bold">Mode Kerja</h2>
              {!total ? (
                <p>Belum ada rekaman mode kerja.</p>
              ) : (
                ['WFO', 'WFA'].map((label, i) => (
                  <div key={label}>
                    <p className="flex justify-between">
                      {label} · {i ? a.wfa : a.wfo} rekaman <b>{i ? wfa : 100 - wfa}%</b>
                    </p>
                    <progress
                      className="w-full accent-indigo-600"
                      aria-label={label}
                      max={100}
                      value={i ? wfa : 100 - wfa}
                    />
                  </div>
                ))
              )}
            </Card>
          </div>
          <Card className="space-y-3">
            <h2 className="font-bold">Pengajuan Cuti · Semua Status</h2>
            {!leave.byType.length && <p>Belum ada pengajuan pada periode ini.</p>}
            {leave.byType.map((t) => (
              <div key={t.type} className="flex flex-wrap justify-between gap-2">
                <span>{LEAVE_LABELS[t.type] ?? t.type}</span>
                <b>
                  {t.count} pengajuan · {t.totalDays} hari
                </b>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}
