import { useState } from 'react'
import { UsersRound } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pages, Retry } from '@/components/Records'
import { Card, Avatar, Badge, Btn, EmptyState, Modal, Input, Select } from '@/components/ui'
import { hrService, type HRUser } from '@/lib/services/hrService'
import { getInitials } from './shared'

type FormState = {
  name: string
  email: string
  password: string
  divisionId: string
  positionId: string
}

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  password: '',
  divisionId: '',
  positionId: '',
}
export function HRUsersMgmt({
  admin,
  openAccess,
  currentId,
  initialSearch,
}: {
  admin: boolean
  openAccess: (email?: string) => void
  currentId: number
  initialSearch: string
}) {
  const [page, setPage] = useState(1)
  const client = useQueryClient()
  const [search, setSearch] = useState(initialSearch)
  const [saving, setSaving] = useState(false)

  // ── Modal state ────────────────────────────────────────────────────────────
  const [showAdd, setShowAdd] = useState(false)
  const [editUser, setEditUser] = useState<HRUser | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)

  const users = useQuery({
    queryKey: ['employees', search, page],
    queryFn: () => hrService.getUsers({ search: search.trim(), page, limit: 20 }),
    gcTime: 0,
  })
  const lookup = useQuery({
    queryKey: ['employee-options'],
    queryFn: () => Promise.all([hrService.getDivisions(), hrService.getPositions()]),
    gcTime: 0,
  })
  const [divisions, positions] = lookup.data ?? [[], []]
  const loading = users.isLoading || lookup.isLoading
  const filtered = users.data?.data ?? []
  const reload = () => client.invalidateQueries({ queryKey: ['employees'] })

  const divPositions = positions.filter((p) => p.divisionId === Number(form.divisionId))

  // ── Open edit modal ────────────────────────────────────────────────────────
  const openEdit = (u: HRUser) => {
    setEditUser(u)
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      divisionId: u.division?.id?.toString() ?? '',
      positionId: u.position?.id?.toString() ?? '',
    })
  }

  const closeAdd = () => {
    setShowAdd(false)
    setForm(EMPTY_FORM)
  }

  const closeEdit = () => {
    setEditUser(null)
    setForm(EMPTY_FORM)
  }

  // ── Create ─────────────────────────────────────────────────────────────────
  const save = async () => {
    setSaving(true)
    try {
      await hrService.createUser({
        name: form.name,
        email: form.email,
        password: form.password,
        divisionId: form.divisionId ? Number(form.divisionId) : undefined,
        positionId: form.positionId ? Number(form.positionId) : undefined,
      })
      setSearch('')
      setPage(1)
      reload()
      closeAdd()
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menambah karyawan')
    } finally {
      setSaving(false)
    }
  }

  // ── Update ─────────────────────────────────────────────────────────────────
  const update = async () => {
    if (!editUser) return
    setSaving(true)
    try {
      const payload: any = {
        name: form.name,
        email: form.email,
        divisionId: form.divisionId ? Number(form.divisionId) : undefined,
        positionId: form.positionId ? Number(form.positionId) : undefined,
      }

      await hrService.updateUser(editUser.id, payload)
      reload()
      closeEdit()
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal memperbarui karyawan')
    } finally {
      setSaving(false)
    }
  }

  // ── Shared form fields ─────────────────────────────────────────────────────
  const renderFormFields = (isEdit = false) => (
    <div className="space-y-4">
      <Input
        label="Nama Lengkap"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="Budi Santoso"
      />
      <Input
        label="Email"
        type="email"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        placeholder="budi@company.com"
      />
      {!isEdit && (
        <Input
          label="Password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          hint="Min. 8 karakter"
        />
      )}
      <Select
        label="Divisi"
        value={form.divisionId}
        onChange={(e) => setForm({ ...form, divisionId: e.target.value, positionId: '' })}
      >
        <option value="">Pilih Divisi</option>
        {divisions.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </Select>
      <Select
        label="Jabatan"
        value={form.positionId}
        onChange={(e) => setForm({ ...form, positionId: e.target.value })}
        disabled={!form.divisionId}
      >
        <option value="">Pilih Jabatan</option>
        {divPositions.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      {admin && <p className="text-xs text-slate-500">Atur peran dan status akun melalui Peran & Akses.</p>}
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Data Karyawan</h1>
          <p className="text-gray-400 text-sm mt-0.5">Kelola akun dan data karyawan</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {admin && (
            <Btn variant="secondary" size="sm" onClick={() => openAccess()}>
              Peran & Akses
            </Btn>
          )}
          <Btn variant="primary" size="sm" onClick={() => setShowAdd(true)}>
            + Tambah Karyawan
          </Btn>
        </div>
      </div>

      {/* Search */}
      <Input
        label="Cari nama atau email"
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
      />

      {/* List */}
      {users.isError || lookup.isError ? (
        <Retry
          label="Data karyawan gagal dimuat."
          retry={() => {
            users.refetch()
            lookup.refetch()
          }}
        />
      ) : loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.length === 0 && <EmptyState icon={<UsersRound />} title="Tidak ada karyawan" />}
          {filtered.map((u) => (
            <Card key={u.id} className="p-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                <Avatar
                  initials={u.avatarUrl ?? getInitials(u.name)}
                  size="md"
                  color={u.role === 'HR' ? 'violet' : 'blue'}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-gray-900">{u.name}</p>
                    <Badge status={u.role}>{u.role === 'HR' ? 'Superadmin' : 'Karyawan'}</Badge>
                    {!u.isActive && (
                      <span className="text-xs text-red-500 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 [overflow-wrap:anywhere]">{u.email}</p>
                  <p className="text-xs text-gray-400">
                    {u.position?.name ?? '—'} · {u.division?.name ?? '—'}
                  </p>
                </div>
                {/* Action buttons */}
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1 [&_button]:min-h-11 [&_button]:flex-1">
                  {admin && currentId !== u.id && (
                    <Btn
                      variant="outline"
                      size="xs"
                      aria-label={'Akses ' + u.name}
                      onClick={() => openAccess(u.email)}
                    >
                      Akses
                    </Btn>
                  )}
                  {(admin || u.role !== 'HR') && (
                    <Btn variant="secondary" size="xs" onClick={() => openEdit(u)}>
                      Edit
                    </Btn>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Pages page={page} total={users.data?.meta.totalPages ?? 0} onChange={setPage} />
      {/* ── Modal Tambah ──────────────────────────────────────────────────── */}
      <Modal
        footer={
          <>
            <Btn variant="secondary" className="sm:flex-1" disabled={saving} onClick={closeAdd}>
              Batal
            </Btn>
            <Btn
              variant="primary"
              className="flex-1"
              disabled={!form.name || !form.email || !form.password || saving}
              onClick={save}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Btn>
          </>
        }
        busy={saving}
        open={showAdd}
        onClose={closeAdd}
        title="Tambah Karyawan"
        sub="Buat akun untuk karyawan baru"
      >
        <div className="space-y-4">{renderFormFields(false)}</div>
      </Modal>

      {/* ── Modal Edit ────────────────────────────────────────────────────── */}
      <Modal
        footer={
          <>
            <Btn variant="secondary" className="sm:flex-1" disabled={saving} onClick={closeEdit}>
              Batal
            </Btn>
            <Btn
              variant="primary"
              className="flex-1"
              disabled={!form.name || !form.email || saving}
              onClick={update}
            >
              {saving ? 'Menyimpan...' : 'Perbarui'}
            </Btn>
          </>
        }
        busy={saving}
        open={!!editUser}
        onClose={closeEdit}
        title="Edit Karyawan"
        sub={`Perbarui data untuk ${editUser?.name ?? ''}`}
      >
        <div className="space-y-4">{renderFormFields(true)}</div>
      </Modal>
    </div>
  )
}
