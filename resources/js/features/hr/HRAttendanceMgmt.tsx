import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge, Card, Input, Select } from '@/components/ui'
import { Pages, ExportCsv, Retry } from '@/components/Records'
import { api } from '@/lib/api'
import { allPages } from '@/lib/records'
import { hrService, type HRAttendance } from '@/lib/services/hrService'
import { fmtShort } from '@/lib/utils'
import { fmtClock, fmtDuration } from './shared'
import { today } from '../operations/common'

type Result = {
  data: HRAttendance[]
  meta: { total: number; totalPages: number }
  totals: Record<string, number>
}
const headers = ['Karyawan', 'Divisi', 'Tanggal', 'Masuk', 'Keluar', 'Mode', 'Durasi', 'Status']
const statuses = { present: 'Hadir', late: 'Terlambat', absent: 'Absen', leave: 'Cuti' }

export function HRAttendanceMgmt() {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [divisionId, setDivision] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const params = { month, divisionId, search: search.trim() }
  const divisions = useQuery({
    queryKey: ['attendance-divisions'],
    queryFn: () => hrService.getDivisions(),
    gcTime: 0,
  })
  const fetchPage = async (page: number, limit: number) =>
    (await api.get<Result>('/attendance/hr', { params: { ...params, page, limit } })).data
  const result = useQuery({
    queryKey: ['hr-attendance', params, page],
    queryFn: () => fetchPage(page, 20),
    gcTime: 0,
    enabled: !!month,
  })
  const data = result.data
  async function rows() {
    const items = await allPages((p) => fetchPage(p, 200))
    return [
      headers,
      ...items.map((r) => [
        r.user?.name,
        r.user?.division?.name,
        r.date,
        fmtClock(r.clockInTime),
        fmtClock(r.clockOutTime),
        r.workType,
        fmtDuration(r.workDurationMinutes),
        statuses[r.status],
      ]),
    ]
  }
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Kehadiran Tim</h1>
        <ExportCsv name={'kehadiran-' + month} rows={rows} disabled={!data || result.isError} />
      </header>
      <Card className="grid gap-3 sm:grid-cols-3">
        <Input
          label="Nama karyawan"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <Select
          label="Divisi"
          value={divisionId}
          onChange={(e) => {
            setDivision(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Semua divisi</option>
          {divisions.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Input
          label="Periode"
          type="month"
          value={month}
          onChange={(e) => {
            setMonth(e.target.value)
            setPage(1)
          }}
        />
      </Card>
      {divisions.isError && <Retry label="Divisi gagal dimuat." retry={divisions.refetch} />}
      {!month ? (
        <p>Pilih periode kehadiran.</p>
      ) : result.isError ? (
        <Retry label="Data kehadiran gagal dimuat." retry={result.refetch} />
      ) : !data ? (
        <p role="status">Memuat kehadiran…</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
            {Object.entries({
              present: 'Hadir termasuk terlambat',
              absent: 'Absen',
              wfo: 'WFO',
              wfa: 'WFA',
            }).map(([key, title]) => (
              <div key={key}>
                <dt className="text-xs font-semibold text-slate-600">{title}</dt>
                <dd className="text-xl font-bold">{data.totals[key]}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-slate-600">
            {data.meta.total} rekaman · {data.totals.late} terlambat
          </p>
          {!data.data.length ? (
            <p>Tidak ada rekaman yang sesuai.</p>
          ) : (
            <>
              <div className="space-y-2 lg:hidden">
                {data.data.map((r) => (
                  <article
                    key={r.id}
                    className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{r.user?.name}</strong>
                      <Badge status={r.status} />
                    </div>
                    <p>
                      {fmtShort(r.date)} · {fmtClock(r.clockInTime)} – {fmtClock(r.clockOutTime)}
                    </p>
                    <details>
                      <summary className="cursor-pointer py-3 text-indigo-700">Detail kehadiran</summary>
                      {r.user?.division?.name} · {r.workType} · {fmtDuration(r.workDurationMinutes)}
                    </details>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-auto rounded-xl bg-white lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {headers.map((h) => (
                        <th key={h} className="p-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((r) => (
                      <tr key={r.id} className="border-t border-slate-100">
                        <td className="p-3 font-semibold">{r.user?.name}</td>
                        <td>{r.user?.division?.name}</td>
                        <td>{fmtShort(r.date)}</td>
                        <td>{fmtClock(r.clockInTime)}</td>
                        <td>{fmtClock(r.clockOutTime)}</td>
                        <td>{r.workType}</td>
                        <td>{fmtDuration(r.workDurationMinutes)}</td>
                        <td>
                          <Badge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <Pages page={page} total={data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  )
}
