import { useState } from 'react'
import { ListSearch } from './common'
import { ExportCsv } from '@/components/Records'
import { Btn } from '@/components/ui'
import { money } from '../business/shared'
import { Card, List, Line, Print, date, today, type Choice, type Field, type Tools } from './common'

interface Assigned {
  id: number
  employee: number
  title: string
}
interface Claim extends Assigned {
  day: string
  kind: string
  note: string
  minutes: number
  amount: number
  status: string
  payslip_id: number | null
}
interface Shift extends Assigned {
  day: string
  start: string
  end: string
}
interface Task extends Assigned {
  project_id: number
  status: string
  due: string
}
interface Goal extends Assigned {
  actual: number
  target: number
  review: string
}
interface Asset extends Assigned {
  day: string
  code: string
  amount: number
}
const components = {
  base: 'Gaji pokok',
  allowance: 'Tunjangan',
  thr: 'THR',
  severance: 'Pesangon',
  tax: 'PPh 21',
  health: 'BPJS Kesehatan',
  social: 'BPJS Ketenagakerjaan',
  deduction: 'Potongan lain',
}
type Slip = Assigned &
  Record<keyof typeof components, number> & {
    period: string
    paid_at: string | null
    refund: number
    overtime: number
    net: number
    present: number
    leave_days: number
  }
interface Data {
  staff: { id: number; name: string; email: string }[]
  shifts: Shift[]
  claims: Claim[]
  slips: Slip[]
  profiles: (Omit<Pick<Slip, keyof typeof components>, 'thr' | 'severance'> & { employee: number })[]
  pending: number[]
  projects: { title: string; id: number; due: string }[]
  tasks: Task[]
  goals: Goal[]
  assets: Asset[]
}
function Breakdown({ s, name }: { s: Slip; name: string }) {
  return (
    <div>
      <b>
        {name} · {s.period}
      </b>
      <div className="mt-1 text-xs">
        {s.present} hari hadir · {s.leave_days} hari cuti disetujui
      </div>
      {Object.entries(components).map(([key, label]) => (
        <Line
          key={key}
          label={label}
          value={
            (['tax', 'health', 'social', 'deduction'].includes(key) ? '− ' : '') +
            money(s[key as keyof typeof components])
          }
        />
      ))}
      <Line label="Lembur" value={money(s.overtime)} />
      <Line label="Reimbursement" value={money(s.refund)} />
      <Line label="Diterima" value={money(s.net)} />
    </div>
  )
}
export function Work({ area, tab, data, period, user, open }: Tools & { data: Data }) {
  const mine = area === 'mine'
  const [selected, setSelected] = useState<number[]>([])
  const [status, setStatus] = useState('Semua')
  const [search, setSearch] = useState('')
  const match = (...parts: string[]) => parts.join(' ').toLowerCase().includes(search.toLowerCase().trim())
  const find = (label: string) => <ListSearch label={label} value={search} change={setSearch} />
  const staff: Choice[] = data.staff.map((u) => [u.id, u.name + ' · ' + u.email])
  const person = (id: number) =>
    mine ? user.name : (data.staff.find((u) => u.id === id)?.name ?? 'Karyawan #' + id)
  const employee: Field = ['employee', 'Karyawan', staff]
  const day: Field = ['day', 'Tanggal', 'date', today().startsWith(period) ? today() : period + '-01']
  const amount: Field = ['amount', 'Nominal (Rp)', 'number']
  const title: Field = ['title', 'Nama', 'text']
  const due: Field = ['due', 'Tenggat', 'date']
  if (tab === 'Jadwal')
    return (
      <>
        {!mine && (
          <Btn
            onClick={() =>
              open({
                label: 'Atur shift',
                path: 'shifts',
                fields: [
                  employee,
                  day,
                  ['start', 'Masuk (WIB)', 'time', '08:00'],
                  ['end', 'Pulang (WIB)', 'time', '17:00'],
                ],
                note: 'Satu shift per hari. Jadwal tanggal yang sama diganti jika belum ada absensi.',
              })
            }
          >
            Atur shift
          </Btn>
        )}
        <p className="notice">Toleransi masuk 10 menit. Tanpa jadwal khusus, batas masuk pukul 08.10 WIB.</p>
        <List>
          {data.shifts.map((s) => (
            <Card
              key={s.id}
              title={date(s.day)}
              detail={person(s.employee)}
              badge={s.start.slice(0, 5) + ' – ' + s.end.slice(0, 5) + ' WIB'}
            />
          ))}
        </List>
      </>
    )
  if (tab === 'Pengajuan')
    return (
      <>
        {mine && (
          <div className="actions">
            {['Lembur', 'Reimbursement'].map((kind) => (
              <Btn
                key={kind}
                onClick={() =>
                  open({
                    path: 'claims',
                    label: 'Ajukan ' + kind,
                    values: { kind },
                    fields: [
                      day,
                      ...(kind === 'Lembur' ? [['minutes', 'Durasi (menit)', 'number'] as Field] : []),
                      amount,
                      ['note', 'Keterangan', 'text'],
                    ],
                    note: 'Nominal yang disetujui masuk ke slip gaji bulan pengajuan sesuai tanggal kegiatan.',
                  })
                }
              >
                {kind}
              </Btn>
            ))}
          </div>
        )}
        <List>
          {data.claims.map((c) => (
            <Card
              key={c.id}
              title={c.kind + ' · ' + person(c.employee)}
              detail={date(c.day) + (c.minutes ? ' · ' + c.minutes + ' menit' : '')}
              badge={c.status}
            >
              <p>{c.note}</p>
              <b>{money(c.amount)}</b>
              {c.payslip_id && <p>Masuk slip #{c.payslip_id}</p>}
              {!mine && c.status === 'Menunggu' && c.employee !== user.id && (
                <div className="actions">
                  {['Disetujui', 'Ditolak'].map((status, i) => (
                    <Btn
                      variant={i ? 'secondary' : 'primary'}
                      key={status}
                      onClick={() =>
                        open({
                          label: i ? 'Tolak pengajuan' : 'Setujui pengajuan',
                          path: 'claims/' + c.id,
                          values: { status },
                          note: person(c.employee) + ' · ' + c.note + ' · ' + money(c.amount),
                        })
                      }
                    >
                      {i ? 'Tolak' : 'Setujui'}
                    </Btn>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </List>
      </>
    )
  if (tab === 'Master Gaji' && !mine) {
    const routine = ['base', 'allowance', 'tax', 'health', 'social', 'deduction'] as const
    const staff = data.staff.filter((u) => match(u.name, u.email))
    const eligible = (id: number) =>
      data.profiles.some((p) => p.employee === id) &&
      !data.pending.includes(id) &&
      !data.slips.some((s) => s.employee === id)
    const ids = selected.filter(eligible)
    return (
      <>
        <p>
          Gaji rutin berlaku untuk draf berikutnya. Slip yang sudah dibuat tetap sama. Gunakan draf satuan
          jika ada THR atau pesangon.
        </p>
        {find('Cari nama atau email karyawan')}
        <div className="actions">
          <Btn
            variant="secondary"
            onClick={() =>
              setSelected(
                staff
                  .filter((u) => eligible(u.id))
                  .slice(0, 100)
                  .map((u) => u.id),
              )
            }
          >
            Pilih yang siap (maks. 100)
          </Btn>
          <Btn variant="secondary" disabled={!ids.length} onClick={() => setSelected([])}>
            Batal pilih
          </Btn>
          <Btn
            disabled={!ids.length}
            onClick={() =>
              open({
                path: 'payroll/batch',
                label: 'Buat draf bersama',
                values: { period, employees: ids },
                note:
                  'Periode ' +
                  period +
                  ' untuk ' +
                  ids.length +
                  ' karyawan. Lembur dan penggantian biaya yang disetujui akan ditambahkan. Periksa hasil di Slip Gaji. ' +
                  ids.map(person).join(', '),
              })
            }
          >
            Buat {ids.length} draf
          </Btn>
        </div>
        <List filtered={!!search}>
          {staff.map((u) => {
            const profile = data.profiles.find((p) => p.employee === u.id)
            const slip = data.slips.find((s) => s.employee === u.id)
            const badge = slip
              ? slip.paid_at
                ? 'Dibayar'
                : 'Sudah ada draf'
              : data.pending.includes(u.id)
                ? 'Klaim menunggu'
                : profile
                  ? 'Siap'
                  : 'Belum diatur'
            return (
              <Card key={u.id} title={u.name} detail={u.email} badge={badge}>
                {profile && (
                  <>
                    <p>Gaji pokok {money(profile.base)}</p>
                    <strong>
                      Bersih rutin{' '}
                      {money(
                        profile.base +
                          profile.allowance -
                          profile.tax -
                          profile.health -
                          profile.social -
                          profile.deduction,
                      )}
                    </strong>
                  </>
                )}
                <div className="actions">
                  {eligible(u.id) && (
                    <Btn
                      variant="secondary"
                      aria-pressed={ids.includes(u.id)}
                      disabled={!ids.includes(u.id) && ids.length >= 100}
                      onClick={() =>
                        setSelected(ids.includes(u.id) ? ids.filter((id) => id !== u.id) : [...ids, u.id])
                      }
                    >
                      {ids.includes(u.id) ? 'Batalkan pilihan' : 'Pilih'}
                    </Btn>
                  )}
                  <Btn
                    onClick={() =>
                      open({
                        label: 'Gaji rutin · ' + u.name,
                        path: 'payroll/profile',
                        values: { employee: u.id },
                        note: 'Isi nominal bulanan dalam rupiah. Masukkan potongan pajak dan iuran sesuai perhitungan perusahaan.',
                        fields: routine.map(
                          (k) =>
                            [
                              k,
                              components[k] + ' (Rp)',
                              'number',
                              profile?.[k] ?? (k === 'base' ? '' : 0),
                            ] as Field,
                        ),
                      })
                    }
                  >
                    {profile ? 'Edit gaji' : 'Atur gaji'}
                  </Btn>
                </div>
              </Card>
            )
          })}
        </List>
      </>
    )
  }
  if (tab === 'Slip Gaji') {
    const visible = data.slips.filter(
      (s) => match(person(s.employee)) && (status === 'Semua' || (s.paid_at ? 'Dibayar' : 'Draf') === status),
    )
    const paid = data.slips.filter((s) => s.paid_at)
    const sum = (rows: Slip[]) => rows.reduce((v, s) => v + Number(s.net), 0)
    return (
      <>
        {!mine && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Card title="Total gaji bersih">
                <b>{money(sum(data.slips))}</b>
              </Card>
              <Card title={'Dibayar · ' + paid.length}>
                <b>{money(sum(paid))}</b>
              </Card>
              <Card title={'Draf · ' + (data.slips.length - paid.length)}>
                <b>{money(sum(data.slips) - sum(paid))}</b>
              </Card>
            </div>
            {find('Cari nama penerima slip')}
            <div className="actions">
              {['Semua', 'Draf', 'Dibayar'].map((v) => (
                <Btn
                  key={v}
                  aria-pressed={v === status}
                  variant={v === status ? 'primary' : 'secondary'}
                  onClick={() => setStatus(v)}
                >
                  {v}
                </Btn>
              ))}
              <ExportCsv
                name={'payroll-' + period}
                disabled={!visible.length}
                rows={() => [
                  [
                    'Periode',
                    'Karyawan',
                    'Status',
                    ...Object.values(components),
                    'Lembur',
                    'Reimbursement',
                    'Gaji bersih',
                    'Tanggal bayar',
                  ],
                  ...visible.map((s) => [
                    period,
                    person(s.employee),
                    s.paid_at ? 'Dibayar' : 'Draf',
                    ...Object.keys(components).map((k) => s[k as keyof typeof components]),
                    s.overtime,
                    s.refund,
                    s.net,
                    s.paid_at,
                  ]),
                ]}
              />
            </div>
            <Btn
              onClick={() =>
                open({
                  path: 'payroll',
                  label: 'Buat draf slip',
                  values: { period },
                  fields: [
                    employee,
                    ...Object.entries(components).map(([k, v]): Field => [
                      k,
                      v + ' (Rp)',
                      'number',
                      k === 'base' ? '' : 0,
                    ]),
                  ],
                  note:
                    'Periode ' +
                    period +
                    '. Isi nominal final termasuk pajak dan iuran secara manual. Lembur dan reimbursement yang disetujui ditambahkan otomatis. Kehadiran dan cuti hanya sebagai rekap.',
                })
              }
            >
              Buat draf slip
            </Btn>
            <p className="notice">
              Periksa draf sebelum pembayaran. PPh 21, BPJS, THR dan pesangon tidak dihitung otomatis.
              Konfirmasi setelah transfer dilakukan di luar aplikasi.
            </p>
          </>
        )}
        <List filtered={!!search || status !== 'Semua'}>
          {visible.map((s) => (
            <Card
              key={s.id}
              title={person(s.employee)}
              badge={s.paid_at ? 'Dibayar' : 'Draf'}
              detail={'Slip #' + s.id + ' · ' + s.period}
            >
              <p className="text-xl font-bold text-indigo-700">{money(s.net)}</p>
              <details>
                <summary className="cursor-pointer py-3 font-semibold">Rincian gaji</summary>
                <Breakdown s={s} name={person(s.employee)} />
              </details>
              <div className="actions">
                {s.paid_at ? (
                  <Print title={'Slip Gaji #' + s.id}>
                    <Breakdown s={s} name={person(s.employee)} />
                    <p>Dibayar {date(s.paid_at)}</p>
                  </Print>
                ) : (
                  <>
                    {s.employee !== user.id && (
                      <Btn
                        onClick={() =>
                          open({
                            label: 'Catat sudah dibayar',
                            path: 'payroll/' + s.id,
                            note:
                              'Konfirmasi pembayaran ' +
                              money(s.net) +
                              ' untuk ' +
                              person(s.employee) +
                              '. Slip akan dikunci dan dicatat sebagai beban hari ini.',
                          })
                        }
                      >
                        Catat sudah dibayar
                      </Btn>
                    )}
                    <Btn
                      variant="secondary"
                      onClick={() =>
                        open({
                          label: 'Batalkan draf',
                          remove: true,
                          path: 'payroll/' + s.id,
                          note: 'Hapus draf dan lepaskan pengajuan terkait agar dapat dihitung ulang?',
                        })
                      }
                    >
                      Batalkan draf
                    </Btn>
                  </>
                )}
              </div>
            </Card>
          ))}
        </List>
      </>
    )
  }
  if (tab === 'KPI')
    return (
      <>
        {!mine && (
          <Btn
            onClick={() =>
              open({
                path: 'goals',
                label: 'Tambah KPI',
                fields: [employee, ['title', 'Indikator dan satuan', 'text'], ['target', 'Target', 'number']],
                values: { period },
                note: 'Target periode ' + period,
              })
            }
          >
            Tambah KPI
          </Btn>
        )}
        <List>
          {data.goals.map((g) => (
            <Card
              key={g.id}
              title={g.title}
              detail={person(g.employee)}
              badge={Math.round((100 * g.actual) / g.target) + '%'}
            >
              <progress className="w-full accent-indigo-600" max={g.target} value={g.actual} />
              <p>
                {g.actual} dari {g.target} · {g.review ?? 'Belum dinilai'}
              </p>
              {!mine && g.employee !== user.id && (
                <Btn
                  variant="secondary"
                  onClick={() =>
                    open({
                      label: 'Nilai KPI',
                      path: 'goals/' + g.id,
                      fields: [
                        ['actual', 'Realisasi', 'number', g.actual],
                        ['review', 'Ulasan', 'text', g.review ?? ''],
                      ],
                    })
                  }
                >
                  Nilai KPI
                </Btn>
              )}
            </Card>
          ))}
        </List>
      </>
    )
  if (tab === 'Aset')
    return (
      <>
        {!mine && (
          <Btn
            onClick={() =>
              open({
                label: 'Tambah aset',
                path: 'assets',
                fields: [
                  ['code', 'Kode unik', 'text'],
                  title,
                  ['day', 'Tanggal perolehan', 'date', today()],
                  amount,
                ],
              })
            }
          >
            Tambah aset
          </Btn>
        )}
        {find('Cari kode, nama aset atau pemegang')}
        <List filtered={!!search}>
          {data.assets
            .filter((a) => match(a.code, a.title, a.employee ? person(a.employee) : 'Tersedia'))
            .map((a) => (
              <Card
                key={a.id}
                title={a.title}
                detail={a.code + ' · ' + date(a.day)}
                badge={a.employee ? person(a.employee) : 'Tersedia'}
              >
                {!mine && (
                  <>
                    <p>{money(a.amount)}</p>
                    <Btn
                      variant="secondary"
                      onClick={() =>
                        open({
                          label: 'Serah terima',
                          path: 'assets/' + a.id,
                          fields: [['employee', 'Pemegang aset', staff, a.employee ?? '', true]],
                          note: 'Kosongkan pilihan untuk mengembalikan aset.',
                        })
                      }
                    >
                      Serah terima
                    </Btn>
                  </>
                )}
              </Card>
            ))}
        </List>
      </>
    )
  const task = (id: number) =>
    open({
      label: 'Tambah tugas',
      path: 'tasks',
      values: { project_id: id },
      fields: [title, employee, due],
    })
  if (tab === 'Proyek')
    return (
      <>
        <Btn onClick={() => open({ label: 'Buat proyek', path: 'projects', fields: [title, due] })}>
          Buat proyek
        </Btn>
        {find('Cari proyek atau tugas')}
        <List filtered={!!search}>
          {data.projects
            .filter((p) => match(p.title) || data.tasks.some((t) => t.project_id === p.id && match(t.title)))
            .map((p) => {
              const tasks = data.tasks.filter((t) => t.project_id === p.id)
              const done = tasks.filter((t) => t.status === 'Selesai').length
              return (
                <Card
                  key={p.id}
                  title={p.title}
                  detail={'Tenggat ' + date(p.due)}
                  badge={done + '/' + tasks.length + ' selesai'}
                >
                  <progress className="w-full accent-indigo-600" value={done} max={tasks.length || 1} />
                  {tasks.map((t) => (
                    <Line key={t.id} label={t.title + ' · ' + person(t.employee)} value={t.status} />
                  ))}
                  <Btn variant="outline" onClick={() => task(p.id)}>
                    Tambah tugas
                  </Btn>
                </Card>
              )
            })}
        </List>
      </>
    )
  return (
    <>
      {find('Cari tugas, status atau penanggung jawab')}
      <List filtered={!!search}>
        {data.tasks
          .filter((t) => match(t.title, t.status, person(t.employee)))
          .map((t) => (
            <Card
              key={t.id}
              title={t.title}
              detail={data.projects.find((p) => p.id === t.project_id)?.title + ' · ' + person(t.employee)}
              badge={t.status}
            >
              <p className={t.due < today() && t.status !== 'Selesai' ? 'text-rose-700' : ''}>
                Tenggat {date(t.due)}
              </p>
              <Btn
                variant="secondary"
                onClick={() =>
                  open({
                    label: 'Ubah progres',
                    path: 'tasks/' + t.id,
                    fields: [
                      [
                        'status',
                        'Status tugas',
                        ['Baru', 'Dikerjakan', 'Selesai'].map((v) => [v, v]),
                        t.status,
                      ],
                    ],
                  })
                }
              >
                Ubah progres
              </Btn>
            </Card>
          ))}
      </List>
    </>
  )
}
