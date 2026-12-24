import { useEffect, useState } from 'react'
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  Edit3,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  CalendarCheck,
  UserRound,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, Input, Modal } from '@/components/ui'
import { router } from '@inertiajs/react'
import { profileService } from '@/lib/services/profileService'
import { leaveService, type EligibleLeaveType } from '@/lib/services/leaveService'
import { cn, fmtShort } from '@/lib/utils'
import type { User } from '@/types'

export function ProfilePage({ user }: { user: User }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveErr, setSaveErr] = useState('')
  const [saveOk, setSaveOk] = useState(false)
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? '' })
  const [changingPw, setChangingPw] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwErr, setPwErr] = useState('')
  const [pwOk, setPwOk] = useState(false)
  const [pw, setPw] = useState({ cur: '', nw: '', cf: '' })
  const [leaveTypes, setLeaveTypes] = useState<EligibleLeaveType[]>([])
  const [loadingLeave, setLoadingLeave] = useState(true)
  const [quotaError, setQuotaError] = useState(false)
  function loadQuota() {
    setLoadingLeave(true)
    setQuotaError(false)
    leaveService
      .getEligibleTypes()
      .then(setLeaveTypes)
      .catch(() => setQuotaError(true))
      .finally(() => setLoadingLeave(false))
  }
  useEffect(loadQuota, [])

  const handleSaveProfile = async () => {
    setSaving(true)
    setSaveErr('')
    try {
      await profileService.updateProfile(user.id, { name: form.name, phone: form.phone || undefined })
      router.reload({ only: ['user'] })
      setSaveOk(true)
      setEditing(false)
      setTimeout(() => setSaveOk(false), 1500)
    } catch (error: any) {
      setSaveErr(error.response?.data?.message || 'Gagal menyimpan profil')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setPwErr('')
    if (!pw.cur || !pw.nw || !pw.cf) {
      setPwErr('Semua field wajib diisi')
      return
    }
    if (pw.nw.length < 8) {
      setPwErr('Password baru minimal 8 karakter')
      return
    }
    if (pw.nw !== pw.cf) {
      setPwErr('Konfirmasi password tidak cocok')
      return
    }
    setPwSaving(true)
    try {
      await profileService.changePassword(user.id, { currentPassword: pw.cur, newPassword: pw.nw })
      setPwOk(true)
      setPw({ cur: '', nw: '', cf: '' })
      setChangingPw(false)
      setTimeout(() => setPwOk(false), 1800)
    } catch (error: any) {
      setPwErr(error.response?.data?.message || 'Gagal mengganti password')
    } finally {
      setPwSaving(false)
    }
  }

  const cancelProfile = () => {
    setEditing(false)
    setSaveErr('')
    setForm({ name: user.name, phone: user.phone ?? '' })
  }
  const cancelPassword = () => {
    setChangingPw(false)
    setPwErr('')
    setPw({ cur: '', nw: '', cf: '' })
  }
  const details = [
    { label: 'Email kantor', value: user.email, icon: Mail },
    { label: 'Nomor telepon', value: user.phone ?? 'Belum dilengkapi', icon: Phone },
    { label: 'Divisi', value: user.division?.name ?? 'Belum ditentukan', icon: Building2 },
    { label: 'Jabatan', value: user.position?.name ?? 'Belum ditentukan', icon: BriefcaseBusiness },
    {
      label: 'Bergabung',
      value: user.joinDate ? fmtShort(user.joinDate) : 'Belum tersedia',
      icon: CalendarDays,
    },
  ]

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profil Saya</h1>
      </div>
      <section className="rounded-2xl bg-[#151936] p-4 text-white sm:p-6">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar
              initials={user.name.slice(0, 2).toUpperCase()}
              size="xl"
              color={user.role === 'HR' ? 'violet' : 'blue'}
              className="h-20 w-20 rounded-[24px] text-2xl ring-4 ring-white/15"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-2xl font-extrabold tracking-tight">{user.name}</h2>
                <Badge status="present">Aktif</Badge>
              </div>
              <p className="mt-1 text-sm font-semibold text-indigo-200">
                {user.position?.name ?? (user.role === 'HR' ? 'Superadmin' : 'Karyawan')}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {user.division?.name ?? 'Belum terhubung ke divisi'} · {user.email}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:min-w-[340px]">
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status akun</p>
              <p className="mt-2 flex items-center gap-2 text-sm font-bold">
                <ShieldCheck size={16} className="text-emerald-400" />
                Terverifikasi
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bergabung</p>
              <p className="mt-2 text-sm font-bold">{user.joinDate ? fmtShort(user.joinDate) : '—'}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,.65fr)]">
        <Card className="overflow-hidden p-0" noPad>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <p className="font-extrabold text-slate-900">Informasi pribadi</p>
              <p className="mt-1 text-xs text-slate-400">Data yang digunakan pada administrasi karyawan.</p>
            </div>
            <Btn
              variant="outline"
              size="sm"
              onClick={() => {
                setForm({ name: user.name, phone: user.phone ?? '' })
                setEditing(true)
              }}
            >
              <Edit3 size={15} />
              Edit profil
            </Btn>
          </div>
          <div className="p-5 sm:p-6">
            {saveOk && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                <Check size={16} />
                Profil berhasil diperbarui.
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {details.map(({ label, value, icon: Icon }, index) => (
                <div
                  key={label}
                  className={cn(
                    'flex min-w-0 items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4',
                    index === details.length - 1 && 'sm:col-span-2',
                  )}
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-400">{label}</p>
                    <p className="mt-1 truncate text-sm font-bold text-slate-800">{value}</p>
                  </div>
                </div>
              ))}
            </div>
            <Modal
              footer={
                <>
                  <Btn variant="secondary" className="sm:flex-1" disabled={saving} onClick={cancelProfile}>
                    Batal
                  </Btn>
                  <Btn
                    variant="primary"
                    className="flex-1"
                    disabled={saving || !form.name.trim()}
                    onClick={handleSaveProfile}
                  >
                    {saving ? 'Menyimpan...' : 'Simpan perubahan'}
                  </Btn>
                </>
              }
              open={editing}
              title="Edit Profil"
              busy={saving}
              onClose={cancelProfile}
            >
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Nama lengkap"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                  <Input
                    label="Nomor telepon"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    placeholder="+62 812 3456 7890"
                  />
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
                  Email, divisi, jabatan, dan tanggal bergabung dikelola oleh HR agar data administrasi tetap
                  konsisten.
                </div>
                {saveErr && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
                  >
                    {saveErr}
                  </div>
                )}
              </div>
            </Modal>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="font-extrabold text-slate-900">Hak cuti saya</p>
                <p className="mt-1 text-xs text-slate-400">Kuota aktif tahun {new Date().getFullYear()}</p>
              </div>
              <CalendarCheck size={20} className="text-indigo-600" />
            </div>
            {quotaError ? (
              <p role="alert">
                Saldo cuti gagal dimuat. <Btn onClick={loadQuota}>Coba Lagi</Btn>
              </p>
            ) : loadingLeave ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {leaveTypes.map((type, index) => (
                  <div
                    key={type.code}
                    className={cn(
                      'rounded-2xl border p-4',
                      index % 4 === 0
                        ? 'border-indigo-100 bg-indigo-50'
                        : index % 4 === 1
                          ? 'border-emerald-100 bg-emerald-50'
                          : index % 4 === 2
                            ? 'border-amber-100 bg-amber-50'
                            : 'border-cyan-100 bg-cyan-50',
                    )}
                  >
                    <p className="text-2xl font-extrabold text-slate-900">
                      {type.requiresQuota ? (type.balance?.remainingDays ?? 0) : '∞'}
                    </p>
                    <p className="mt-1 truncate text-xs font-bold text-slate-600">{type.name}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {type.requiresQuota ? `dari ${type.balance?.totalDays ?? 0} hari` : 'selalu tersedia'}
                    </p>
                  </div>
                ))}
                {leaveTypes.length === 0 && (
                  <div className="col-span-2 rounded-2xl bg-slate-50 p-5 text-center text-sm text-slate-500">
                    Belum ada hak cuti aktif.
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-600">
                <KeyRound size={20} />
              </div>
              <div>
                <p className="font-extrabold text-slate-900">Keamanan akun</p>
                <p className="text-xs text-slate-400">Perbarui password secara berkala.</p>
              </div>
            </div>
            {pwOk && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                <Check size={16} />
                Password berhasil diubah.
              </div>
            )}
            <Btn variant="secondary" full onClick={() => setChangingPw(true)}>
              <KeyRound size={15} />
              Ganti password
            </Btn>
            <Modal
              footer={
                <>
                  <Btn variant="secondary" className="sm:flex-1" disabled={pwSaving} onClick={cancelPassword}>
                    Batal
                  </Btn>
                  <Btn
                    variant="primary"
                    className="flex-1"
                    disabled={pwSaving || !pw.cur || !pw.nw || !pw.cf}
                    onClick={handleChangePassword}
                  >
                    {pwSaving ? 'Menyimpan...' : 'Simpan'}
                  </Btn>
                </>
              }
              open={changingPw}
              title="Ganti Password"
              busy={pwSaving}
              onClose={cancelPassword}
            >
              <div className="space-y-3">
                <Input
                  label="Password saat ini"
                  type="password"
                  value={pw.cur}
                  onChange={(event) => setPw({ ...pw, cur: event.target.value })}
                  placeholder="••••••••"
                />
                <Input
                  label="Password baru"
                  type="password"
                  value={pw.nw}
                  onChange={(event) => setPw({ ...pw, nw: event.target.value })}
                  placeholder="Minimal 8 karakter"
                />
                <Input
                  label="Konfirmasi password"
                  type="password"
                  value={pw.cf}
                  onChange={(event) => setPw({ ...pw, cf: event.target.value })}
                  placeholder="••••••••"
                  error={pw.cf && pw.nw !== pw.cf ? 'Password tidak cocok' : ''}
                />
                {pwErr && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
                  >
                    {pwErr}
                  </div>
                )}
              </div>
            </Modal>
          </Card>
        </div>
      </div>
    </div>
  )
}
