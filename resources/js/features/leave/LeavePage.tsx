import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Info,
  MapPin,
  Palmtree,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { Badge, Btn, Card, EmptyState, Input, Modal, Select, StatCard, Tabs, Textarea } from '@/components/ui'
import {
  leaveService,
  type EligibleLeaveType,
  type LeaveBalance,
  type LeaveRequest,
} from '@/lib/services/leaveService'
import { cn, fmtShort, LEAVE_LABELS } from '@/lib/utils'
import type { User } from '@/types'

function getBalance(balances: LeaveBalance[], type: string): number {
  const balance = balances.find((item) => item.leaveType === type)
  return balance ? balance.totalDays - balance.usedDays : 0
}

import { allPages } from '@/lib/records'
import { Pages, Retry } from '@/components/Records'
export function LeavePage({ user }: { user: User }) {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([])
  const [balances, setBalances] = useState<LeaveBalance[]>([])
  const [eligibleTypes, setEligibleTypes] = useState<EligibleLeaveType[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('list')
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cancelingId, setCancelingId] = useState<number | null>(null)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ leaveType: '', startDate: '', endDate: '', reason: '' })
  const [page, setPage] = useState(1)
  const [failed, setFailed] = useState<string[]>([])
  const fetchData = useCallback(async () => {
    setLoading(true)
    const [history, quota, types] = await Promise.allSettled([
      allPages((page) => leaveService.getMyLeaves({ page, limit: 100 })),
      leaveService.getBalances(),
      leaveService.getEligibleTypes(),
    ])
    const errors: string[] = []
    if (history.status === 'fulfilled') setLeaves(history.value)
    else errors.push('riwayat')
    if (quota.status === 'fulfilled') setBalances(quota.value)
    else errors.push('saldo')
    if (types.status === 'fulfilled') {
      setEligibleTypes(types.value)
      setForm((current) => ({
        ...current,
        leaveType: types.value.some((t) => t.code === current.leaveType)
          ? current.leaveType
          : (types.value[0]?.code ?? ''),
      }))
    } else errors.push('jenis cuti')
    setFailed(errors)
    setLoading(false)
  }, [])
  const canApply = !failed.includes('jenis cuti') && !failed.includes('saldo') && !!eligibleTypes.length
  const visible = tab === 'list' ? leaves : leaves.filter((l) => l.status !== 'cancelled')
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visible.length / 10)))
  const shown = visible.slice((currentPage - 1) * 10, currentPage * 10)

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const estimatedDays = useMemo(() => {
    if (!form.startDate || !form.endDate) return 0
    const start = new Date(`${form.startDate}T00:00:00`)
    const end = new Date(`${form.endDate}T00:00:00`)
    if (end < start) return 0
    return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1
  }, [form.startDate, form.endDate])

  const closeForm = () => {
    if (success) setTab('list')
    setShowForm(false)
    setSuccess(false)
    setError('')
    setForm({ leaveType: eligibleTypes[0]?.code ?? '', startDate: '', endDate: '', reason: '' })
  }

  const handleSubmit = async () => {
    if (!form.startDate || !form.endDate) {
      setError('Lengkapi tanggal mulai dan tanggal selesai.')
      return
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.')
      return
    }
    if (form.reason.trim().length < 10) {
      setError('Tuliskan alasan minimal 10 karakter agar mudah diproses.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const newLeave = await leaveService.create(form)
      setPage(1)
      setLeaves((items) => [newLeave, ...items])
      setSuccess(true)
      await Promise.all([leaveService.getBalances(), leaveService.getEligibleTypes()])
        .then(([updated, types]) => {
          setBalances(updated)
          setEligibleTypes(types)
        })
        .catch(() => setError('Pengajuan sudah terkirim. Muat ulang halaman untuk memperbarui saldo cuti.'))
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal mengirim pengajuan cuti')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = async (id: number) => {
    setCancelingId(id)
    try {
      const updated = await leaveService.cancel(id)
      setLeaves((items) => items.map((item) => (item.id === id ? updated : item)))
      setBalances(await leaveService.getBalances())
    } catch (requestError: any) {
      window.alert(requestError.response?.data?.message || 'Gagal membatalkan cuti')
    } finally {
      setCancelingId(null)
    }
  }

  const pendingCount = leaves.filter((item) => item.status === 'pending').length
  const typeName = (leave: LeaveRequest) =>
    leave.type?.name ?? LEAVE_LABELS[leave.leaveType] ?? leave.leaveType
  const selectedType = eligibleTypes.find((type) => type.code === form.leaveType)
  const summaryTypes = eligibleTypes.filter((type) => type.requiresQuota).slice(0, 3)
  const statColors = ['blue', 'emerald', 'amber'] as const

  if (loading)
    return (
      <div className="space-y-5">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-[22px] bg-slate-200/70" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-[22px] bg-slate-200/70" />
      </div>
    )

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Cuti & Izin</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola saldo, ajukan cuti, dan pantau proses persetujuan.
          </p>
        </div>
        <Btn
          size="sm"
          disabled={!canApply}
          onClick={() => setShowForm(true)}
          aria-haspopup="dialog"
          className="min-h-11 sm:min-w-36"
        >
          <Plus size={16} />
          Ajukan Cuti
        </Btn>
      </div>
      {!!failed.length && <Retry label={'Gagal memuat ' + failed.join(', ') + '.'} retry={fetchData} />}
      {!failed.length && !eligibleTypes.length && <p>Belum ada jenis cuti yang tersedia. Hubungi HR.</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {summaryTypes.map((type, index) => (
          <StatCard
            key={type.code}
            label={type.name}
            value={failed.includes('saldo') ? 'N/A' : getBalance(balances, type.code)}
            sub="hari tersisa"
            icon={<Palmtree size={18} />}
            color={statColors[index]}
          />
        ))}
        {eligibleTypes.some((t) => t.alwaysAvailable) && (
          <StatCard
            label="Tanpa kuota"
            value={eligibleTypes.filter((t) => t.alwaysAvailable).length}
            sub="jenis cuti"
            icon={<ShieldCheck size={18} />}
            color="emerald"
          />
        )}
        <StatCard
          label="Menunggu"
          value={failed.includes('riwayat') ? 'N/A' : pendingCount}
          sub="permintaan aktif"
          icon={<Clock size={18} />}
          color="violet"
        />
      </div>

      <div className="min-w-0 space-y-4">
        <Tabs
          tabs={[
            { id: 'list', label: 'Daftar Cuti', icon: <ClipboardList size={16} /> },
            { id: 'track', label: 'Alur Persetujuan', icon: <MapPin size={16} /> },
          ]}
          active={tab}
          onChange={(id) => {
            setTab(id)
            setPage(1)
          }}
        />

        {!failed.includes('riwayat') && tab === 'list' && (
          <div className="space-y-3">
            {leaves.length === 0 && (
              <Card>
                <EmptyState
                  icon={<Palmtree size={38} className="text-indigo-300" />}
                  title="Belum ada pengajuan cuti"
                  desc="Pengajuan yang Anda buat akan tampil di sini."
                  action={
                    <Btn disabled={!canApply} variant="primary" size="sm" onClick={() => setShowForm(true)}>
                      <Plus size={15} />
                      Ajukan Cuti
                    </Btn>
                  }
                />
              </Card>
            )}
            {shown.map((leave) => (
              <Card key={leave.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                      <CalendarDays size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900">{typeName(leave)}</p>
                        <Badge status={leave.status} />
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-600">
                        {fmtShort(leave.startDate)} – {fmtShort(leave.endDate)} · {leave.totalDays} hari kerja
                      </p>
                      <p className="mt-2 text-sm leading-5 text-slate-500">{leave.reason}</p>
                      <p className="mt-2 text-[11px] text-slate-400">
                        Diajukan {fmtShort(leave.submittedAt)}
                      </p>
                    </div>
                  </div>
                  {leave.status === 'pending' && (
                    <button
                      disabled={cancelingId === leave.id}
                      onClick={() => handleCancel(leave.id)}
                      className="min-h-10 shrink-0 rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
                    >
                      {cancelingId === leave.id ? 'Membatalkan...' : 'Batalkan pengajuan'}
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

        {!failed.includes('riwayat') && tab === 'track' && (
          <div className="space-y-3">
            {leaves.filter((item) => item.status !== 'cancelled').length === 0 && (
              <Card>
                <EmptyState
                  icon={<MapPin size={38} className="text-slate-300" />}
                  title="Tidak ada cuti untuk dilacak"
                />
              </Card>
            )}
            {shown.map((leave) => (
              <Card key={leave.id} className="p-4 sm:p-5">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">{typeName(leave)}</p>
                    <p className="mt-1 text-sm text-slate-400">
                      {fmtShort(leave.startDate)} – {fmtShort(leave.endDate)} · {leave.totalDays} hari
                    </p>
                  </div>
                  <Badge status={leave.status} />
                </div>
                <div className="space-y-1">
                  {leave.approvals.length === 0 && (
                    <p className="text-sm text-slate-600">Belum ada data persetujuan</p>
                  )}
                  {[...leave.approvals]
                    .sort((a, b) => a.approvalLevel - b.approvalLevel)
                    .map((approval, index, items) => (
                      <div key={approval.id} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold',
                              approval.status === 'approved'
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : approval.status === 'pending'
                                  ? 'border-amber-400 bg-amber-400 text-white'
                                  : approval.status === 'rejected'
                                    ? 'border-rose-500 bg-rose-500 text-white'
                                    : 'border-slate-200 bg-white text-slate-300',
                            )}
                          >
                            {approval.status === 'approved'
                              ? '✓'
                              : approval.status === 'rejected'
                                ? '✕'
                                : approval.approvalLevel}
                          </div>
                          {index < items.length - 1 && (
                            <div
                              className={cn(
                                'mt-1 h-7 w-0.5',
                                approval.status === 'approved' ? 'bg-emerald-200' : 'bg-slate-100',
                              )}
                            />
                          )}
                        </div>
                        <div className="flex-1 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold capitalize text-slate-800">
                              {approval.approvalRole}
                            </p>
                            <Badge status={approval.status} />
                          </div>
                          {approval.approver && (
                            <p className="mt-0.5 text-xs text-slate-400">{approval.approver.name}</p>
                          )}
                          {approval.actedAt && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              {new Date(approval.actedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          )}
                          {approval.notes && (
                            <p className="mt-1 text-xs italic text-slate-500">“{approval.notes}”</p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            ))}
          </div>
        )}
        <Pages page={currentPage} total={Math.ceil(visible.length / 10)} onChange={setPage} />
      </div>

      <Modal
        footer={
          !success && (
            <>
              <Btn variant="secondary" className="sm:flex-1" disabled={submitting} onClick={closeForm}>
                Batal
              </Btn>
              <Btn
                variant="primary"
                className="flex-1"
                onClick={handleSubmit}
                disabled={submitting || !selectedType}
              >
                {submitting && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                )}
                {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
              </Btn>
            </>
          )
        }
        open={showForm}
        title="Form Pengajuan Cuti"
        onClose={closeForm}
        busy={submitting}
        size="lg"
      >
        {success ? (
          <div className="p-6 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={32} />
            </div>
            <p className="mt-4 font-extrabold text-slate-900">Pengajuan berhasil dikirim</p>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Pantau permintaan Anda di tab Alur Persetujuan.
            </p>
            {error && (
              <p role="alert" className="mt-2 text-sm text-amber-800">
                {error}
              </p>
            )}
            <Btn variant="primary" full className="mt-5" disabled={submitting} onClick={closeForm}>
              Kembali ke daftar cuti
            </Btn>
          </div>
        ) : (
          <div className="space-y-4">
            <Select
              label="Jenis Cuti"
              value={form.leaveType}
              onChange={(event) => {
                setError('')
                setForm({ ...form, leaveType: event.target.value })
              }}
            >
              {eligibleTypes.map((type) => (
                <option key={type.code} value={type.code}>
                  {type.name}
                  {type.requiresQuota
                    ? ` · sisa ${type.balance?.remainingDays ?? 0} hari`
                    : ' · selalu tersedia'}
                </option>
              ))}
            </Select>
            {selectedType && (
              <div
                className={cn(
                  'flex items-start gap-2 rounded-xl border p-3 text-xs leading-5',
                  selectedType.alwaysAvailable
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700',
                )}
              >
                <Info size={16} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">
                    {selectedType.alwaysAvailable
                      ? 'Tidak memerlukan kuota'
                      : `Sisa kuota ${selectedType.balance?.remainingDays ?? 0} hari`}
                  </p>
                  {selectedType.description && (
                    <p className="mt-0.5 opacity-80">{selectedType.description}</p>
                  )}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Tanggal Mulai"
                type="date"
                value={form.startDate}
                onChange={(event) => {
                  setError('')
                  setForm({ ...form, startDate: event.target.value })
                }}
                min={new Date().toISOString().slice(0, 10)}
              />
              <Input
                label="Tanggal Selesai"
                type="date"
                value={form.endDate}
                onChange={(event) => {
                  setError('')
                  setForm({ ...form, endDate: event.target.value })
                }}
                min={form.startDate || new Date().toISOString().slice(0, 10)}
              />
            </div>
            {estimatedDays > 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-700">
                <CalendarCheck size={15} />
                Perkiraan durasi: {estimatedDays} hari kalender
              </div>
            )}
            <Textarea
              label="Alasan Pengajuan"
              rows={4}
              placeholder="Contoh: Keperluan keluarga di luar kota..."
              value={form.reason}
              onChange={(event) => {
                setError('')
                setForm({ ...form, reason: event.target.value })
              }}
              hint="Minimal 10 karakter"
            />
            {(form.leaveType === 'sick' || form.leaveType === 'emergency') && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-700">
                <Info size={16} className="mt-0.5 shrink-0" />
                Simpan dokumen pendukung. HR dapat memintanya saat proses verifikasi.
              </div>
            )}
            {form.leaveType === 'unpaid' && (
              <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs leading-5 text-orange-700">
                <Info size={16} className="mt-0.5 shrink-0" />
                Unpaid leave selalu tersedia, namun hari yang disetujui dapat memengaruhi perhitungan gaji.
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium leading-5 text-rose-700"
              >
                <Info size={16} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <p className="text-center text-[10px] leading-4 text-slate-400">
              Pengajuan mengikuti alur persetujuan divisi {user.division?.name ?? 'Anda'}.
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}
