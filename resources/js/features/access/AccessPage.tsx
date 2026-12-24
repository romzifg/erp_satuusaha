import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { CircleCheck, Copy, History, Pencil, Plus, Search, ShieldCheck, Users, X } from 'lucide-react'
import { Btn, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Role {
    id: string
    name: string
    permissions: string[]
    builtin: boolean
}
interface Member {
    id: number
    name: string
    email: string
    division: string | null
    active: boolean
    roles: string[]
}
interface Snapshot {
    titles?: string[]
    active?: boolean
    roles?: string[]
    name?: string
    permissions?: string[]
}
interface Event {
    id: number
    created: string
    operator: string
    action: string
    subject: string
    before_state: Snapshot | null
    after_state: Snapshot | null
}
interface Directory {
    members: Member[]
    roles: Role[]
    permissions: Record<string, [string, string]>
    history: Event[]
}
type Editor = { member: Member } | { role: Role }
type Change = { path: string; method: 'post' | 'put' | 'delete'; data?: unknown }
const field = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900'
const box = 'rounded-2xl border border-slate-200 bg-white shadow-sm'
const checkStyle = 'size-4 shrink-0 accent-indigo-600'
const blank: Role = { id: '', name: '', builtin: false, permissions: [] }

function EditorForm({
    directory,
    editor,
    close,
    save,
    busy,
    error,
}: {
    directory: Directory
    editor: Editor
    close: () => void
    save: (c: Change) => void
    busy: boolean
    error: string
}) {
    const member = 'member' in editor ? editor.member : null
    const role = 'role' in editor ? editor.role : null
    const [name, setName] = useState(role?.name ?? '')
    const [active, setActive] = useState(member?.active ?? true)
    const [keys, setKeys] = useState<string[]>(member?.roles ?? role?.permissions ?? [])
    const [confirm, setConfirm] = useState(false)
    const { roles, permissions, members } = directory
    const count = role ? members.filter((m) => m.roles.includes(role.id)).length : 0
    const ids = new Set(keys)
    const effective = roles.filter((r) => ids.has(r.id)).flatMap((r) => r.permissions)
    const affected =
        !!member && (member.active !== active || member.roles.includes('admin') !== ids.has('admin'))
    const needsConfirmation = affected || count > 0
    const title = member ? 'Atur akses karyawan' : role?.id ? 'Edit peran' : 'Buat peran'
    function toggle(key: string, enabled: boolean) {
        setConfirm(false)
        if (member) {
            if (key === 'admin') setKeys(enabled ? ['admin'] : [])
            else
                setKeys(enabled ? [...keys.filter((k) => k !== 'admin'), key] : keys.filter((k) => k !== key))
            return
        }
        if (enabled) ids.add(key)
        else ids.delete(key)
        for (const [extra, base] of [
            ['all-sales', 'pos'],
            ['entries', 'accounting'],
        ]) {
            if (!enabled && key === base) ids.delete(extra)
            if (ids.has(extra)) ids.add(base)
        }
        setKeys([...ids])
    }
    function submit() {
        if (needsConfirmation && !confirm) {
            setConfirm(true)
            return
        }
        if (member) save({ path: '/members/' + member.id, method: 'put', data: { roles: keys, active } })
        else
            save({
                path: '/roles',
                method: 'post',
                data: { id: role?.id || undefined, name: name.trim(), permissions: keys },
            })
    }
    return (
        <Modal open noPad size="lg" title={title} onClose={close} busy={busy}>
            <form
                onSubmit={(e) => {
                    e.preventDefault()
                    submit()
                }}
                className="flex flex-col"
            >
                <fieldset disabled={busy} className="min-w-0 flex-1 space-y-5 p-5 text-sm">
                    {member ? (
                        <>
                            <div className="break-words">
                                <strong className="text-base">{member.name}</strong>
                                <p className="text-slate-500">{member.email}</p>
                            </div>
                            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-slate-50 p-3">
                                <span>
                                    <b>Akun aktif</b>
                                    <span className="mt-1 block text-xs text-slate-600">
                                        {active
                                            ? 'Pengguna dapat masuk ke aplikasi.'
                                            : 'Semua akses diblokir. Pilihan peran disimpan.'}
                                    </span>
                                </span>
                                <input
                                    type="checkbox"
                                    className={checkStyle}
                                    checked={active}
                                    onChange={(e) => {
                                        setActive(e.target.checked)
                                        setConfirm(false)
                                    }}
                                />
                            </label>
                            <div>
                                <h3 className="font-bold">Peran tambahan</h3>
                                <p className="mt-1 text-xs leading-5 text-slate-600">
                                    Tanpa peran tambahan, karyawan tetap dapat mengakses absensi pribadi, cuti
                                    dan aktivitas kantor. Superadmin memiliki akses penuh.
                                </p>
                                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                    {roles.map((r) => (
                                        <label
                                            key={r.id}
                                            className={cn(
                                                'flex cursor-pointer items-center gap-2 rounded-xl border p-3 break-words',
                                                ids.has(r.id)
                                                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                                                    : 'border-slate-200',
                                            )}
                                        >
                                            <input
                                                className={checkStyle}
                                                type="checkbox"
                                                checked={ids.has(r.id)}
                                                onChange={(e) => toggle(r.id, e.target.checked)}
                                            />
                                            <span className="min-w-0 break-words">{r.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="rounded-xl bg-slate-50 p-4">
                                <b>{active ? 'Akses tambahan' : 'Akses saat diaktifkan kembali'}</b>
                                <p className="mt-2 text-xs leading-5 text-slate-600">
                                    {ids.has('admin')
                                        ? 'Seluruh modul, pengaturan akun dan pengelolaan peran.'
                                        : Object.keys(permissions)
                                              .filter((k) => effective.includes(k))
                                              .map((k) => permissions[k][1])
                                              .join(' · ') || 'Tidak ada'}
                                </p>
                            </div>
                        </>
                    ) : (
                        <>
                            <label className="block font-semibold">
                                Nama peran
                                <input
                                    required
                                    maxLength={64}
                                    className={field + ' mt-2 font-normal'}
                                    placeholder="Contoh: Supervisor toko"
                                    value={name}
                                    onChange={(e) => {
                                        setName(e.target.value)
                                        setConfirm(false)
                                    }}
                                />
                            </label>
                            {Array.from(new Set(Object.values(permissions).map((p) => p[0]))).map((group) => (
                                <div key={group}>
                                    <h3 className="mb-2 font-bold">{group}</h3>
                                    {Object.entries(permissions)
                                        .filter(([, p]) => p[0] === group)
                                        .map(([key, [, caption]]) => (
                                            <label
                                                key={key}
                                                className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-slate-100 py-2"
                                            >
                                                <input
                                                    className={checkStyle}
                                                    type="checkbox"
                                                    checked={ids.has(key)}
                                                    onChange={(e) => toggle(key, e.target.checked)}
                                                />
                                                {caption}
                                            </label>
                                        ))}
                                </div>
                            ))}
                            <p className="text-xs leading-5 text-slate-600">
                                Hanya Superadmin yang dapat mengatur akses. Izin tambah catatan dan riwayat
                                semua struk otomatis menyertakan izin baca yang diperlukan.
                            </p>
                            {role?.id && !count && (
                                <Btn
                                    variant="destructive"
                                    type="button"
                                    onClick={() => {
                                        if (window.confirm('Hapus peran ' + role.name + '?'))
                                            save({ path: '/roles/' + role.id, method: 'delete' })
                                    }}
                                >
                                    Hapus peran
                                </Btn>
                            )}
                            {!!count && (
                                <p className="text-sm text-amber-800">
                                    Peran ini digunakan oleh {count} akun. Lepaskan dari semua akun sebelum
                                    menghapusnya.
                                </p>
                            )}
                        </>
                    )}
                </fieldset>
                <div className="sticky bottom-0 space-y-3 border-t border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    {error && (
                        <p role="alert" className="text-sm text-rose-700">
                            {error}
                        </p>
                    )}
                    {confirm && (
                        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                            {member
                                ? [
                                      member.active !== active
                                          ? active
                                              ? 'Aktifkan kembali akun ini?'
                                              : 'Nonaktifkan akun ini?'
                                          : '',
                                      member.roles.includes('admin') !== ids.has('admin')
                                          ? ids.has('admin')
                                              ? 'Berikan akses Superadmin penuh?'
                                              : 'Cabut akses Superadmin?'
                                          : '',
                                  ].join(' ')
                                : 'Perubahan ini berlaku untuk ' + count + ' akun. Lanjutkan?'}
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        <Btn type="button" variant="secondary" disabled={busy} onClick={close}>
                            Batal
                        </Btn>
                        <Btn type="submit" disabled={busy || (!!role && (!keys.length || !name.trim()))}>
                            {busy
                                ? 'Menyimpan…'
                                : confirm
                                  ? 'Konfirmasi perubahan'
                                  : member
                                    ? 'Simpan akses'
                                    : 'Simpan peran'}
                        </Btn>
                    </div>
                </div>
            </form>
        </Modal>
    )
}

function describe(state: Snapshot | null, directory: Directory) {
    if (!state) return '—'
    if (state.roles)
        return (
            (state.active ? 'Aktif' : 'Nonaktif') +
            ' · ' +
            ((
                state.titles ?? state.roles.map((id) => directory.roles.find((r) => r.id === id)?.name ?? id)
            ).join(', ') || 'Karyawan')
        )
    return (
        state.name + ' · ' + state.permissions?.map((id) => directory.permissions[id]?.[1] ?? id).join(', ')
    )
}

export default function AccessPage({
    currentId,
    initialSearch,
}: {
    currentId: number
    initialSearch: string
}) {
    const [tab, setTab] = useState('Karyawan')
    const [search, setSearch] = useState(initialSearch)
    const [filter, setFilter] = useState('')
    const [status, setStatus] = useState('')
    const [permission, setPermission] = useState('')
    const [selected, setSelected] = useState<number[]>([])
    const [batch, setBatch] = useState(false)
    const [action, setAction] = useState('add')
    const [target, setTarget] = useState('')
    const [editor, setEditor] = useState<Editor>()
    const [message, setMessage] = useState('')
    const directory = useQuery({
        queryKey: ['access-directory', currentId],
        queryFn: async () => (await api.get<Directory>('/access')).data,
        staleTime: 0,
        gcTime: 0,
    })
    const change = useMutation({
        mutationFn: ({ path, method, data }: Change) => api.request({ url: '/access' + path, method, data }),
        onSuccess: async (response, change) => {
            await directory.refetch()
            setEditor(undefined)
            setBatch(false)
            setSelected([])
            setMessage(
                change.path === '/batch'
                    ? 'Peran diperbarui untuk ' + response.data.changed + ' akun.'
                    : 'Perubahan akses tersimpan.',
            )
        },
    })
    function open(value: Editor) {
        change.reset()
        setMessage('')
        setEditor(value)
    }
    if (directory.isError)
        return (
            <div role="alert">
                Gagal memuat akses. <button onClick={() => directory.refetch()}>Coba lagi</button>
            </div>
        )
    if (!directory.data) return <p>Memuat akses…</p>
    const data = directory.data
    const { members, roles, history } = data
    const filtered = members.filter(
        (m) =>
            (!status || m.active === (status === 'active')) &&
            (!permission ||
                (m.active &&
                    roles.some((r) => m.roles.includes(r.id) && r.permissions.includes(permission)))) &&
            (!filter || (filter === 'base' ? !m.roles.length : m.roles.includes(filter))) &&
            [m.name, m.email, m.division].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
    )
    const eligible = (m: Member) => m.id !== currentId && !m.roles.includes('admin')
    const visible = filtered.filter(eligible)
    const chosen = members.filter((m) => selected.includes(m.id) && eligible(m))
    const affected = chosen.filter((m) => m.roles.includes(target) !== (action === 'add'))
    const targetRole = roles.find((r) => r.id === target && r.id !== 'admin')
    const error = change.isError
        ? ((change.error as any).response?.data?.message ?? 'Gagal menyimpan. Coba lagi.')
        : ''
    return (
        <div className="space-y-4 text-sm [overflow-wrap:anywhere] [&_button]:min-h-11 [&_input:not([type=checkbox])]:text-base [&_select]:text-base">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Peran & Akses</h1>
                    <p className="mt-1 text-slate-600">Atur izin karyawan untuk setiap modul perusahaan.</p>
                </div>
                <Btn onClick={() => open({ role: blank })}>
                    <Plus size={17} />
                    Buat peran
                </Btn>
            </header>
            <nav
                className="flex justify-between gap-2 sm:justify-start sm:gap-6 border-b border-slate-200"
                aria-label="Pengaturan akses"
            >
                {(
                    [
                        ['Karyawan', Users],
                        ['Peran', ShieldCheck],
                        ['Riwayat', History],
                    ] as const
                ).map(([text, Icon]) => (
                    <button
                        key={String(text)}
                        aria-pressed={tab === text}
                        onClick={() => {
                            setTab(String(text))
                            setSelected([])
                            setMessage('')
                        }}
                        className={cn(
                            'flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm font-semibold',
                            tab === text
                                ? 'border-indigo-600 text-indigo-700'
                                : 'border-transparent text-slate-500',
                        )}
                    >
                        <Icon className="hidden min-[355px]:block" size={16} />
                        {String(text)}
                    </button>
                ))}
            </nav>
            {message && (
                <p role="status" className="flex items-center gap-2 text-emerald-700">
                    <CircleCheck size={16} />
                    {message}
                </p>
            )}
            {tab === 'Karyawan' ? (
                <section className={box}>
                    <div className="grid grid-cols-2 gap-2 p-3 sm:p-4 xl:grid-cols-4">
                        <label className="relative col-span-2 min-w-0 xl:col-span-1">
                            <Search size={17} className="absolute left-3 top-3.5 text-slate-400" />
                            <input
                                type="search"
                                aria-label="Cari karyawan"
                                placeholder="Cari nama, email, atau divisi"
                                className={field + ' pl-10'}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </label>
                        <select
                            aria-label="Filter peran"
                            className={field}
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                        >
                            <option value="">Semua peran</option>
                            <option value="base">Karyawan tanpa tambahan</option>
                            {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.name}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Status akun"
                            className={field}
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                        >
                            <option value="">Semua status</option>
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                        </select>
                        <select
                            aria-label="Filter izin"
                            className={field + ' col-span-2 xl:col-span-1'}
                            value={permission}
                            onChange={(e) => setPermission(e.target.value)}
                        >
                            <option value="">Semua izin</option>
                            {Object.entries(data.permissions).map(([key, [group, label]]) => (
                                <option key={key} value={key}>
                                    {group} · {label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-4 pb-2">
                        <button
                            className="font-semibold text-indigo-700 disabled:text-slate-400"
                            disabled={!visible.length}
                            onClick={() => {
                                setMessage('')
                                setSelected(visible.slice(0, 100).map((m) => m.id))
                            }}
                        >
                            {visible.length > 100 ? 'Pilih 100 pertama' : 'Pilih semua hasil'}
                        </button>
                        <span className="ml-auto text-xs text-slate-500">
                            {filtered.length} dari {members.length} akun
                        </span>
                    </div>
                    {chosen.length > 0 && (
                        <div className="sticky top-[74px] z-20 flex flex-wrap items-center justify-between gap-1 border-y border-indigo-100 bg-indigo-50 px-3 py-2">
                            <button
                                className="flex items-center gap-1 font-semibold text-indigo-900"
                                aria-label="Batalkan pilihan"
                                onClick={() => setSelected([])}
                            >
                                <X size={16} /> {chosen.length} dipilih
                            </button>
                            <Btn
                                onClick={() => {
                                    change.reset()
                                    setTarget('')
                                    setAction('add')
                                    setBatch(true)
                                }}
                            >
                                Atur peran
                            </Btn>
                        </div>
                    )}
                    {filtered.length === 0 && (
                        <p className="p-6 text-center text-slate-500">Tidak ada akun yang cocok.</p>
                    )}
                    {filtered.map((m) => (
                        <div
                            key={m.id}
                            className={cn(
                                'grid grid-cols-[44px_minmax(0,1fr)] items-center gap-y-1 border-t border-slate-100 py-3 pl-1 pr-3 sm:grid-cols-[44px_minmax(0,1.25fr)_minmax(0,1fr)_110px] sm:gap-x-2',
                                selected.includes(m.id) && 'bg-indigo-50/50',
                            )}
                        >
                            <div className="row-span-3 self-start sm:row-span-1 sm:self-center">
                                {eligible(m) ? (
                                    <label className="grid size-11 cursor-pointer place-items-center">
                                        <input
                                            type="checkbox"
                                            className="size-5 accent-indigo-600"
                                            aria-label={'Pilih ' + m.name}
                                            checked={selected.includes(m.id)}
                                            disabled={selected.length >= 100 && !selected.includes(m.id)}
                                            onChange={(e) => {
                                                setMessage('')
                                                setSelected(
                                                    e.target.checked
                                                        ? [...selected, m.id]
                                                        : selected.filter((id) => id !== m.id),
                                                )
                                            }}
                                        />
                                    </label>
                                ) : (
                                    <ShieldCheck className="m-3 text-indigo-600" size={20} />
                                )}
                            </div>
                            <div className="min-w-0 break-words">
                                <strong>{m.name}</strong>
                                <span
                                    className={cn(
                                        'ml-2 text-xs',
                                        m.active ? 'text-emerald-700' : 'text-rose-700',
                                    )}
                                >
                                    {m.active ? 'Aktif' : 'Nonaktif'}
                                </span>
                                <p className="mt-1 text-xs text-slate-500">
                                    {m.email} · {m.division ?? 'Tanpa divisi'}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {m.roles.length ? (
                                    m.roles.map((id) => (
                                        <span
                                            key={id}
                                            className="max-w-full break-words rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700"
                                        >
                                            {roles.find((r) => r.id === id)?.name}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-slate-600">Karyawan</span>
                                )}
                            </div>
                            {m.id === currentId ? (
                                <span className="text-xs text-slate-500">Akun Anda</span>
                            ) : (
                                <Btn
                                    variant="secondary"
                                    size="sm"
                                    aria-label={'Atur akses ' + m.name}
                                    onClick={() => open({ member: m })}
                                >
                                    Atur akses
                                </Btn>
                            )}
                        </div>
                    ))}
                </section>
            ) : tab === 'Peran' ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {roles.map((r) => (
                        <section key={r.id} className={box + ' flex min-w-0 flex-col gap-3 p-5'}>
                            <h2 className="break-words text-base font-bold">{r.name}</h2>
                            <p className="text-xs font-medium text-slate-500">
                                {r.builtin ? 'Bawaan' : 'Kustom'} ·{' '}
                                {members.filter((m) => m.roles.includes(r.id)).length} akun
                            </p>
                            <p className="flex-1 leading-6 text-slate-600">
                                {r.id === 'admin'
                                    ? 'Akses penuh ke semua modul, akun, dan peran.'
                                    : r.permissions.map((k) => data.permissions[k][1]).join(' · ')}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {!r.builtin && (
                                    <Btn size="sm" variant="secondary" onClick={() => open({ role: r })}>
                                        <Pencil size={14} />
                                        Edit
                                    </Btn>
                                )}
                                {r.id !== 'admin' && (
                                    <Btn
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            open({ role: { ...blank, permissions: r.permissions } })
                                        }
                                    >
                                        <Copy size={14} />
                                        Salin izin
                                    </Btn>
                                )}
                                <button
                                    className="px-2 text-xs font-semibold text-indigo-700"
                                    onClick={() => {
                                        setPermission('')
                                        setStatus('')
                                        setFilter(r.id)
                                        setSearch('')
                                        setTab('Karyawan')
                                    }}
                                >
                                    Lihat akun
                                </button>
                            </div>
                        </section>
                    ))}
                </div>
            ) : (
                <section className={box + ' divide-y divide-slate-100'}>
                    <h2 className="p-4 font-bold">50 perubahan terakhir</h2>
                    {!history.length && <p className="p-4 text-slate-600">Belum ada perubahan akses.</p>}
                    {history.map((h) => (
                        <details className="break-words p-4" key={h.id}>
                            <summary className="cursor-pointer font-semibold">
                                {h.action} · {h.subject}
                                <span className="mt-1 block text-xs font-normal text-slate-500">
                                    {h.operator ?? 'Superadmin'} ·{' '}
                                    {new Date(h.created).toLocaleString('id-ID', {
                                        timeZone: 'Asia/Jakarta',
                                    })}{' '}
                                    WIB
                                </span>
                            </summary>
                            <p className="mt-3">
                                <b>Sebelum</b> · {describe(h.before_state, data)}
                            </p>
                            <p>
                                <b>Sesudah</b> · {describe(h.after_state, data)}
                            </p>
                        </details>
                    ))}
                </section>
            )}
            {batch && (
                <Modal open noPad size="lg"
                    title="Atur peran bersama"
                    busy={change.isPending}
                    onClose={() => {
                        if (!change.isPending) setBatch(false)
                    }}
                >
                    <div className="space-y-4 p-5">
                        <div className="grid grid-cols-2 gap-2">
                            {['add', 'remove'].map((a) => (
                                <button
                                    key={a}
                                    disabled={change.isPending}
                                    aria-pressed={action === a}
                                    className={cn(
                                        'rounded-xl border font-semibold',
                                        action === a
                                            ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                            : 'border-slate-200',
                                    )}
                                    onClick={() => setAction(a)}
                                >
                                    {a === 'add' ? 'Tambahkan' : 'Cabut'}
                                </button>
                            ))}
                        </div>
                        <select
                            disabled={change.isPending}
                            aria-label="Peran bersama"
                            className={field}
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                        >
                            <option value="">Pilih peran</option>
                            {roles
                                .filter((r) => r.id !== 'admin')
                                .map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name}
                                    </option>
                                ))}
                        </select>
                        {targetRole && (
                            <p className="leading-6 text-slate-600">
                                {targetRole.permissions.map((k) => data.permissions[k][1]).join(' · ')}
                            </p>
                        )}
                        <p>
                            Peran lain dan status akun tetap sama. Akses Superadmin hanya dapat diubah satu
                            per satu.
                        </p>
                        <h3 className="font-bold">
                            {targetRole
                                ? affected.length + ' dari ' + chosen.length + ' akun akan berubah'
                                : chosen.length + ' akun dipilih'}
                        </h3>
                        {chosen.map((m) => (
                            <div key={m.id} className="border-t border-slate-100 pt-2">
                                <strong>{m.name}</strong> · {m.email}
                                <p className="text-xs text-slate-500">
                                    {!m.active && 'Nonaktif · '}
                                    {targetRole &&
                                        (affected.includes(m)
                                            ? (action === 'add' ? 'Tambah ' : 'Cabut ') + targetRole.name
                                            : 'Tidak berubah')}
                                </p>
                            </div>
                        ))}
                    </div>
                    <div className="sticky bottom-0 space-y-2 border-t border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                        {error && (
                            <p role="alert" className="text-rose-700">
                                {error}
                            </p>
                        )}
                        <Btn
                            className="w-full"
                            disabled={!targetRole || !affected.length || change.isPending}
                            onClick={() =>
                                change.mutate({
                                    path: '/batch',
                                    method: 'post',
                                    data: { users: affected.map((m) => m.id), role: target, action },
                                })
                            }
                        >
                            {change.isPending ? 'Menyimpan…' : 'Konfirmasi perubahan'}
                        </Btn>
                    </div>
                </Modal>
            )}
            {editor && (
                <EditorForm
                    editor={editor}
                    directory={data}
                    busy={change.isPending}
                    error={error}
                    close={() => {
                        if (!change.isPending) setEditor(undefined)
                    }}
                    save={(c) => change.mutate(c)}
                />
            )}
        </div>
    )
}
