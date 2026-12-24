import { useState, useEffect, useCallback, useRef } from 'react'
import { ClipboardList } from 'lucide-react'
import { Pages, ExportCsv, Retry } from '@/components/Records'
import { allPages } from '@/lib/records'
import { Card, Avatar, Badge, Btn, EmptyState, Modal, Textarea } from '@/components/ui'
import { hrService, type HRLeave } from '@/lib/services/hrService'
import { fmtShort, LEAVE_LABELS, cn } from '@/lib/utils'
import { getInitials } from './shared'

export function HRLeaveMgmt() {
  const [error, setError] = useState('')
  const [leaves, setLeaves] = useState<HRLeave[]>([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending')
  const [rejectModal, setRejectModal] = useState<{ id: number; name: string } | null>(null)
  const [note, setNote] = useState('')
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const [counts, setCounts] = useState({ all: 0, pending: 0, approved: 0, rejected: 0 })

  const fetchCounts = useCallback(async () => {
    try {
      const [all, pending, approved, rejected] = await Promise.all([
        hrService.getLeaves({ limit: 1 }),
        hrService.getLeaves({ status: 'pending', limit: 1 }),
        hrService.getLeaves({ status: 'approved', limit: 1 }),
        hrService.getLeaves({ status: 'rejected', limit: 1 }),
      ])
      setCounts({
        all: all.meta.total,
        pending: pending.meta.total,
        approved: approved.meta.total,
        rejected: rejected.meta.total,
      })
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal memproses data cuti.')
    }
  }, [])

  const latest = useRef(0)
  const fetchLeaves = useCallback(async () => {
    const request = ++latest.current
    setLoading(true)
    try {
      const params = filter === 'all' ? {} : { status: filter }
      const res = await hrService.getLeaves({ ...params, page, limit: 20 })
      if (request !== latest.current) return
      setLeaves(res.data)
      setPages(res.meta.totalPages)
      if (page > 1 && !res.data.length) setPage(page - 1)
    } catch {
      if (request === latest.current) {
        setLeaves([])
        setPages(1)
        setError('Daftar cuti gagal dimuat.')
      }
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }, [filter, page])

  useEffect(() => {
    fetchCounts()
  }, [fetchCounts])
  useEffect(() => {
    fetchLeaves()
  }, [fetchLeaves])

  const handleApprove = async (id: number) => {
    setError('')
    setActionLoading(id)
    try {
      await hrService.approveLeave(id)
      await Promise.all([fetchLeaves(), fetchCounts()])
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal memproses data cuti.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectModal) return
    setError('')
    setActionLoading(rejectModal.id)
    try {
      await hrService.rejectLeave(rejectModal.id, note)
      await Promise.all([fetchLeaves(), fetchCounts()])
      setRejectModal(null)
      setNote('')
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal memproses data cuti.')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <Retry
          label={error}
          retry={() => {
            setError('')
            fetchCounts()
            fetchLeaves()
          }}
        />
      )}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">Persetujuan Cuti</h1>
        </div>
        <ExportCsv
          name={'cuti-' + filter}
          disabled={loading}
          rows={async () => {
            const data = await allPages((page) =>
              hrService.getLeaves({ status: filter === 'all' ? undefined : filter, page, limit: 200 }),
            )
            return [
              ['Karyawan', 'Divisi', 'Jenis', 'Mulai', 'Selesai', 'Hari', 'Status'],
              ...data.map((l) => [
                l.user?.name,
                l.user?.division?.name,
                l.type?.name ?? LEAVE_LABELS[l.leaveType] ?? l.leaveType,
                l.startDate,
                l.endDate,
                l.totalDays,
                { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak', cancelled: 'Dibatalkan' }[
                  l.status
                ],
              ]),
            ]
          }}
        />
      </div>

      <div className="flex flex-wrap gap-2 pb-1">
        {(
          [
            ['all', 'Semua', counts.all],
            ['pending', 'Menunggu', counts.pending],
            ['approved', 'Disetujui', counts.approved],
            ['rejected', 'Ditolak', counts.rejected],
          ] as const
        ).map(([v, l, count]) => (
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
            {l}{' '}
            <span className={cn('ml-1 text-xs', filter === v ? 'opacity-70' : 'text-gray-400')}>
              ({count})
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {!error && leaves.length === 0 && <EmptyState icon={<ClipboardList />} title="Tidak ada data" />}
          {leaves.map((l) => (
            <Card key={l.id} className="p-4">
              <div className="flex items-start gap-3">
                <Avatar initials={getInitials(l.user?.name ?? '?')} size="sm" color="blue" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-gray-900">{l.user?.name}</p>
                        <Badge status={l.status} />
                      </div>
                      <p className="text-sm text-gray-500">
                        {l.user?.division?.name ?? '—'} · {l.user?.position?.name ?? '—'}
                      </p>
                      <p className="text-sm text-gray-700 mt-1 font-medium">
                        {LEAVE_LABELS[l.leaveType] ?? l.leaveType} · {l.totalDays} hari
                      </p>
                      <p className="text-sm text-gray-500">
                        {fmtShort(l.startDate)} – {fmtShort(l.endDate)}
                      </p>
                      <p className="text-sm text-gray-400 italic mt-1">"{l.reason}"</p>
                      <p className="text-xs text-gray-400 mt-1">Diajukan {fmtShort(l.submittedAt)}</p>
                    </div>
                    {l.status === 'pending' && (
                      <div className="flex gap-2 flex-shrink-0">
                        <Btn
                          variant="success"
                          size="sm"
                          disabled={actionLoading === l.id}
                          onClick={() => handleApprove(l.id)}
                        >
                          {actionLoading === l.id ? '...' : '✓ Setuju'}
                        </Btn>
                        <Btn
                          variant="destructive"
                          size="sm"
                          disabled={actionLoading === l.id}
                          onClick={() => setRejectModal({ id: l.id, name: l.user?.name ?? '' })}
                        >
                          ✕ Tolak
                        </Btn>
                      </div>
                    )}
                  </div>
                  {l.approvals && l.approvals.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs text-gray-400 font-medium">Alur:</span>
                      {l.approvals.map((ap, i) => (
                        <div key={ap.id} className="flex items-center gap-1">
                          <span
                            className={cn(
                              'text-xs px-2 py-0.5 rounded-full border capitalize font-medium',
                              ap.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : ap.status === 'pending'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : ap.status === 'rejected'
                                    ? 'bg-red-50 text-red-600 border-red-200'
                                    : 'bg-gray-50 text-gray-400 border-gray-200',
                            )}
                          >
                            {ap.approvalRole}
                          </span>
                          {i < l.approvals!.length - 1 && <span className="text-gray-200 text-xs">→</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Pages page={page} total={pages} onChange={setPage} />
      <Modal
        footer={
          <>
            <Btn
              variant="secondary"
              className="sm:flex-1"
              disabled={actionLoading !== null}
              onClick={() => {
                setRejectModal(null)
                setNote('')
              }}
            >
              Batal
            </Btn>
            <Btn variant="danger" className="flex-1" disabled={actionLoading !== null} onClick={handleReject}>
              {actionLoading !== null ? 'Memproses...' : 'Tolak Pengajuan'}
            </Btn>
          </>
        }
        busy={actionLoading !== null}
        open={rejectModal !== null}
        onClose={() => {
          setRejectModal(null)
          setNote('')
        }}
        title="Tolak Pengajuan Cuti"
        sub={`Pengajuan dari ${rejectModal?.name}`}
      >
        <div className="space-y-4">
          <Textarea
            label="Catatan Penolakan (opsional)"
            rows={3}
            placeholder="Alasan penolakan..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  )
}
