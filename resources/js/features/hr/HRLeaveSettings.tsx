import { allPages } from '@/lib/records'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarRange,
  Check,
  CircleDollarSign,
  Info,
  LockKeyhole,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  UserRound,
  WalletCards,
} from 'lucide-react'
import { Btn, Card, EmptyState, Input, Modal, Select, Tabs } from '@/components/ui'
import { cn } from '@/lib/utils'
import {
  hrService,
  type EmployeeLeaveQuota,
  type HRUser,
  type LeaveTypeMaster,
} from '@/lib/services/hrService'

const currentYear = new Date().getFullYear()
const defaultForm = { code: '', name: '', description: '', requiresQuota: true, isPaid: true }

export function HRLeaveSettings() {
  const [tab, setTab] = useState('master')
  const [types, setTypes] = useState<LeaveTypeMaster[]>([])
  const [users, setUsers] = useState<HRUser[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LeaveTypeMaster | null>(null)
  const [form, setForm] = useState(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedUser, setSelectedUser] = useState('')
  const [year, setYear] = useState(currentYear)
  const [quotas, setQuotas] = useState<EmployeeLeaveQuota[]>([])
  const [quotaValues, setQuotaValues] = useState<Record<string, number>>({})
  const [quotaLoading, setQuotaLoading] = useState(false)
  const [savingCode, setSavingCode] = useState('')
  const [search, setSearch] = useState('')

  const loadBase = useCallback(async () => {
    setLoading(true)
    try {
      const [typeResult, userResult] = await Promise.all([
        hrService.getLeaveTypes(),
        allPages((page) => hrService.getUsers({ page, limit: 200 })),
      ])
      setTypes(typeResult)
      setUsers(userResult.filter((user) => user.role === 'USER' && user.isActive))
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal memuat pengaturan cuti')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadBase()
  }, [loadBase])

  const loadQuotas = useCallback(async () => {
    if (!selectedUser) {
      setQuotas([])
      setQuotaValues({})
      return
    }
    setQuotaLoading(true)
    setError('')
    try {
      const result = await hrService.getEmployeeLeaveQuotas(Number(selectedUser), year)
      setQuotas(result)
      setQuotaValues(Object.fromEntries(result.map((item) => [item.code, item.balance?.totalDays ?? 0])))
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal memuat kuota karyawan')
    } finally {
      setQuotaLoading(false)
    }
  }, [selectedUser, year])

  useEffect(() => {
    loadQuotas()
  }, [loadQuotas])

  const filteredTypes = useMemo(
    () =>
      types.filter((type) => {
        const keyword = search.toLowerCase()
        return type.name.toLowerCase().includes(keyword) || type.code.toLowerCase().includes(keyword)
      }),
    [types, search],
  )

  const openCreate = () => {
    setEditing(null)
    setForm(defaultForm)
    setError('')
    setModalOpen(true)
  }

  const openEdit = (type: LeaveTypeMaster) => {
    setEditing(type)
    setForm({
      code: type.code,
      name: type.name,
      description: type.description ?? '',
      requiresQuota: type.requiresQuota,
      isPaid: type.isPaid,
    })
    setError('')
    setModalOpen(true)
  }

  const saveType = async () => {
    if (!form.name.trim()) {
      setError('Nama jenis cuti wajib diisi.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (editing) await hrService.updateLeaveType(editing.code, form)
      else await hrService.createLeaveType(form)
      await loadBase()
      setModalOpen(false)
      setNotice(editing ? 'Jenis cuti berhasil diperbarui.' : 'Jenis cuti baru berhasil ditambahkan.')
      setTimeout(() => setNotice(''), 2500)
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal menyimpan jenis cuti')
    } finally {
      setSaving(false)
    }
  }

  const archiveType = async (type: LeaveTypeMaster) => {
    if (!window.confirm(`Nonaktifkan ${type.name}? Tipe ini tidak lagi muncul pada pengajuan baru.`)) return
    try {
      await hrService.archiveLeaveType(type.code)
      await loadBase()
      setNotice('Jenis cuti berhasil dinonaktifkan.')
      setTimeout(() => setNotice(''), 2500)
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal menonaktifkan jenis cuti')
    }
  }

  const saveQuota = async (item: EmployeeLeaveQuota) => {
    const value = Number(quotaValues[item.code] ?? 0)
    setSavingCode(item.code)
    setError('')
    try {
      await hrService.setEmployeeLeaveQuota(Number(selectedUser), item.code, year, value)
      await loadQuotas()
      setNotice(
        value === 0
          ? `${item.name} tidak dialokasikan untuk karyawan ini.`
          : `Kuota ${item.name} berhasil disimpan.`,
      )
      setTimeout(() => setNotice(''), 2500)
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Gagal menyimpan kuota')
    } finally {
      setSavingCode('')
    }
  }

  const selectedUserData = users.find((user) => user.id === Number(selectedUser))
  const quotaTypes = quotas.filter((type) => type.requiresQuota && type.isActive)

  if (loading)
    return (
      <div className="space-y-5">
        <div className="h-10 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-14 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-80 animate-pulse rounded-[24px] bg-slate-200/70" />
      </div>
    )

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-600">
            <ShieldCheck size={13} />
            HR policy control
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Master Cuti & Kuota</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Atur jenis cuti perusahaan dan alokasi kuota yang berbeda untuk setiap karyawan.
          </p>
        </div>
        {tab === 'master' && (
          <Btn variant="primary" size="sm" className="min-h-11" onClick={openCreate}>
            <Plus size={16} />
            Tambah Jenis Cuti
          </Btn>
        )}
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          <Check size={17} />
          {notice}
        </div>
      )}
      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <Info size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <Tabs
        className="max-w-xl"
        tabs={[
          { id: 'master', label: 'Master Jenis Cuti', icon: <CalendarRange size={16} /> },
          { id: 'quota', label: 'Kuota Karyawan', icon: <WalletCards size={16} /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'master' && (
        <div className="space-y-4">
          <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-slate-900">Kebijakan jenis cuti</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Tipe berkuota hanya muncul jika sudah dialokasikan. Sakit dan unpaid leave dikunci sebagai
                tipe sistem yang selalu tersedia.
              </p>
            </div>
            <div className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 sm:w-72">
              <Search size={16} className="text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                placeholder="Cari jenis cuti..."
              />
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredTypes.map((type) => (
              <Card key={type.code} className={cn('flex min-h-52 flex-col', !type.isActive && 'opacity-60')}>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={cn(
                      'grid h-11 w-11 place-items-center rounded-2xl',
                      type.alwaysAvailable
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-indigo-50 text-indigo-600',
                    )}
                  >
                    {type.alwaysAvailable ? <ShieldCheck size={20} /> : <CalendarRange size={20} />}
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {type.isSystem && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">
                        <LockKeyhole size={10} />
                        SISTEM
                      </span>
                    )}
                    <span
                      className={cn(
                        'rounded-full px-2 py-1 text-[10px] font-bold',
                        type.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600',
                      )}
                    >
                      {type.isActive ? 'AKTIF' : 'NONAKTIF'}
                    </span>
                  </div>
                </div>
                <p className="mt-4 font-extrabold text-slate-900">{type.name}</p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {type.code}
                </p>
                <p className="mt-2 flex-1 text-sm leading-5 text-slate-500">
                  {type.description || 'Belum ada deskripsi kebijakan.'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-[11px] font-semibold',
                      type.requiresQuota ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700',
                    )}
                  >
                    {type.requiresQuota ? 'Perlu alokasi kuota' : 'Selalu tersedia'}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold',
                      type.isPaid ? 'bg-cyan-50 text-cyan-700' : 'bg-amber-50 text-amber-700',
                    )}
                  >
                    <CircleDollarSign size={12} />
                    {type.isPaid ? 'Berbayar' : 'Tidak berbayar'}
                  </span>
                </div>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <Btn variant="secondary" size="xs" className="flex-1" onClick={() => openEdit(type)}>
                    <Pencil size={13} />
                    Edit
                  </Btn>
                  {!type.isSystem && type.isActive && (
                    <Btn variant="destructive" size="xs" className="flex-1" onClick={() => archiveType(type)}>
                      Nonaktifkan
                    </Btn>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'quota' && (
        <div className="grid items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
          <Card className="xl:sticky xl:top-[98px]">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <UserRound size={20} />
              </div>
              <div>
                <p className="font-bold text-slate-900">Pilih karyawan</p>
                <p className="text-xs text-slate-400">Atur kuota per tahun</p>
              </div>
            </div>
            <div className="space-y-4">
              <Select
                label="Karyawan"
                value={selectedUser}
                onChange={(event) => setSelectedUser(event.target.value)}
              >
                <option value="">Pilih karyawan...</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} · {user.division?.name ?? 'Tanpa divisi'}
                  </option>
                ))}
              </Select>
              <Input
                label="Tahun kuota"
                type="number"
                min={currentYear - 2}
                max={currentYear + 5}
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
              />
            </div>
            <div className="mt-5 rounded-2xl border border-cyan-100 bg-cyan-50 p-4">
              <div className="flex gap-2 text-xs leading-5 text-cyan-800">
                <Info size={16} className="mt-0.5 shrink-0" />
                <p>
                  Isi <strong>0 hari</strong> untuk menghapus alokasi. Jenis tersebut otomatis hilang dari
                  pilihan cuti karyawan.
                </p>
              </div>
            </div>
          </Card>

          <div className="min-w-0">
            {!selectedUser ? (
              <Card>
                <EmptyState
                  icon={<WalletCards size={40} className="mx-auto text-indigo-300" />}
                  title="Pilih karyawan terlebih dahulu"
                  desc="Kuota individual akan tampil dan dapat diatur di sini."
                />
              </Card>
            ) : quotaLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-28 animate-pulse rounded-[22px] bg-slate-200/70" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <Card className="overflow-hidden bg-gradient-to-r from-[#151936] to-indigo-900 text-white">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-200">
                    Alokasi {year}
                  </p>
                  <p className="mt-2 text-xl font-extrabold">{selectedUserData?.name}</p>
                  <p className="mt-1 text-sm text-indigo-200">
                    {selectedUserData?.position?.name ?? 'Karyawan'} ·{' '}
                    {selectedUserData?.division?.name ?? 'Tanpa divisi'}
                  </p>
                </Card>
                <div className="grid gap-3 lg:grid-cols-2">
                  {quotaTypes.map((item) => (
                    <Card key={item.code}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-900">{item.name}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            Terpakai {item.balance?.usedDays ?? 0} hari · Sisa{' '}
                            {item.balance?.remainingDays ?? 0} hari
                          </p>
                        </div>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1 text-[10px] font-bold',
                            item.balance ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          {item.balance ? 'DIALOKASIKAN' : 'BELUM DISET'}
                        </span>
                      </div>
                      <div className="mt-4 flex items-end gap-2">
                        <div className="flex-1">
                          <Input
                            label="Total kuota (hari)"
                            type="number"
                            min={0}
                            max={365}
                            value={quotaValues[item.code] ?? 0}
                            onChange={(event) =>
                              setQuotaValues((values) => ({
                                ...values,
                                [item.code]: Number(event.target.value),
                              }))
                            }
                          />
                        </div>
                        <Btn
                          variant="primary"
                          className="mb-0.5 h-11 shrink-0"
                          disabled={savingCode === item.code}
                          onClick={() => saveQuota(item)}
                        >
                          <Save size={15} />
                          {savingCode === item.code ? 'Menyimpan' : 'Simpan'}
                        </Btn>
                      </div>
                    </Card>
                  ))}
                </div>
                <Card className="border-emerald-200 bg-emerald-50/70">
                  <div className="flex items-start gap-3">
                    <ShieldCheck size={20} className="mt-0.5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-bold text-emerald-900">Cuti Sakit & Unpaid Leave</p>
                      <p className="mt-1 text-sm leading-6 text-emerald-700">
                        Keduanya selalu tersedia untuk semua karyawan, sehingga tidak membutuhkan pengaturan
                        kuota individual.
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        footer={
          <>
            <Btn
              variant="secondary"
              className="sm:flex-1"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Btn>
            <Btn variant="primary" className="flex-1" disabled={saving} onClick={saveType}>
              {saving ? 'Menyimpan...' : 'Simpan Jenis Cuti'}
            </Btn>
          </>
        }
        busy={saving}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Jenis Cuti' : 'Tambah Jenis Cuti'}
        sub="Definisikan kebijakan yang akan digunakan pada form pengajuan."
        size="md"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Nama jenis cuti"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Contoh: Cuti Menikah"
            />
            <Input
              label="Kode"
              value={form.code}
              disabled={Boolean(editing)}
              onChange={(event) =>
                setForm({ ...form, code: event.target.value.toLowerCase().replace(/\s+/g, '_') })
              }
              placeholder="Otomatis dari nama"
              hint="Huruf kecil, angka, dan underscore"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Deskripsi kebijakan</label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100/70"
              placeholder="Jelaskan kegunaan dan ketentuan singkat..."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-2xl border p-4',
                form.requiresQuota ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200',
              )}
            >
              <input
                type="checkbox"
                checked={form.requiresQuota}
                disabled={editing?.isSystem}
                onChange={(event) => setForm({ ...form, requiresQuota: event.target.checked })}
                className="mt-1 h-4 w-4 accent-indigo-600"
              />
              <div>
                <p className="text-sm font-bold text-slate-800">Memerlukan kuota</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Hanya muncul jika dialokasikan ke karyawan.
                </p>
              </div>
            </label>
            <label
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-2xl border p-4',
                form.isPaid ? 'border-cyan-200 bg-cyan-50' : 'border-slate-200',
              )}
            >
              <input
                type="checkbox"
                checked={form.isPaid}
                disabled={editing?.isSystem}
                onChange={(event) => setForm({ ...form, isPaid: event.target.checked })}
                className="mt-1 h-4 w-4 accent-cyan-600"
              />
              <div>
                <p className="text-sm font-bold text-slate-800">Cuti berbayar</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Hari cuti tetap dihitung sebagai hari berbayar.
                </p>
              </div>
            </label>
          </div>
          {editing?.isSystem && (
            <div className="flex gap-2 rounded-xl bg-slate-100 p-3 text-xs leading-5 text-slate-600">
              <LockKeyhole size={15} className="mt-0.5 shrink-0" />
              Aturan kuota dan pembayaran tipe sistem dikunci untuk menjaga konsistensi proses.
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <Info size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
