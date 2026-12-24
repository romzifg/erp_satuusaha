import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Megaphone } from 'lucide-react'
import { Btn, Card } from '@/components/ui'
import { Retry } from '@/components/Records'
import { workplaceService } from '@/lib/services/workplaceService'
import { date } from '../operations/common'
import type { User } from '@/types'

export function WorkplacePage({ user, onNavigate }: { user: User; onNavigate: (id: string) => void }) {
  const events = useQuery({
    queryKey: ['agenda', user.id],
    queryFn: () => workplaceService.getEvents(),
    gcTime: 0,
  })
  const news = useQuery({
    queryKey: ['announcements', user.id],
    queryFn: () => workplaceService.getAnnouncements(),
    gcTime: 0,
  })
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Aktivitas Kantor</h1>
        <Btn onClick={() => onNavigate('mine')}>Lihat Jadwal Saya</Btn>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="min-w-0 space-y-4">
          <h2 className="flex items-center gap-2 font-bold">
            <CalendarDays className="text-indigo-600" size={20} />
            Agenda Mendatang
          </h2>
          {events.isError ? (
            <Retry label="Agenda gagal dimuat." retry={events.refetch} />
          ) : !events.data ? (
            <p>Memuat agenda…</p>
          ) : !events.data.length ? (
            <p>Belum ada agenda mendatang.</p>
          ) : (
            events.data.map((e) => (
              <article key={e.id} className="border-t border-slate-100 pt-3">
                <p className="text-sm font-semibold text-indigo-700">
                  {date(e.eventDate)}
                  {e.startTime &&
                    ' · ' +
                      e.startTime.slice(0, 5) +
                      (e.endTime ? ' – ' + e.endTime.slice(0, 5) : '') +
                      ' WIB'}
                </p>
                <h3 className="mt-1 font-bold">{e.title}</h3>
                <p className="text-sm text-slate-600">{e.location}</p>
              </article>
            ))
          )}
        </Card>
        <Card className="min-w-0 space-y-4">
          <h2 className="flex items-center gap-2 font-bold">
            <Megaphone className="text-indigo-600" size={20} />
            Kabar Perusahaan
          </h2>
          {news.isError ? (
            <Retry label="Pengumuman gagal dimuat." retry={news.refetch} />
          ) : !news.data ? (
            <p>Memuat pengumuman…</p>
          ) : !news.data.length ? (
            <p>Belum ada pengumuman.</p>
          ) : (
            news.data.map((n) => (
              <details key={n.id} className="border-t border-slate-100 text-sm">
                <summary className="cursor-pointer py-3 font-bold">
                  {n.title}
                  <span className="mt-1 block text-xs font-normal text-slate-600">
                    {n.category} · {date(n.publishedAt)}
                  </span>
                </summary>
                <p className="whitespace-pre-line leading-6">{n.body}</p>
              </details>
            ))
          )}
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        {(user.role === 'HR'
          ? [
              ['leave-mgmt', 'Persetujuan Cuti'],
              ['users-mgmt', 'Data Karyawan'],
              ['reports', 'Laporan SDM'],
            ]
          : [
              ['attendance', 'Absensi Saya'],
              ['leave', 'Cuti & Izin'],
              ['history', 'Riwayat Kehadiran'],
            ]
        ).map(([id, label]) => (
          <Btn key={id} variant="secondary" onClick={() => onNavigate(id)}>
            {label}
          </Btn>
        ))}
      </div>
    </div>
  )
}
