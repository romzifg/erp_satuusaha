import { useState, useEffect, useCallback } from 'react'
import { Card, Btn, Modal } from '@/components/ui'
import { hrService, type Division } from '@/lib/services/hrService'
import { cn } from '@/lib/utils'
const ALL_LEVELS = [
  { id: 'responsible', label: 'Responsible', desc: 'Atasan langsung, selalu wajib ada' },
  { id: 'manager', label: 'Manager', desc: 'Manajer divisi' },
  { id: 'vp', label: 'VP / Head', desc: 'Vice President atau Head of Dept' },
  { id: 'director', label: 'Director', desc: 'Direktur' },
  { id: 'hr', label: 'HR', desc: 'HR Admin / HR Manager' },
]

export function HRApprovalSetting() {
  const [failed, setFailed] = useState(false)
  const [configs, setConfigs] = useState<(Division & { approvalConfigs: any[] })[]>([])
  const [loading, setLoading] = useState(true)
  const [editDivId, setEditDivId] = useState<number | null>(null)
  const [draft, setDraft] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      setConfigs(await hrService.getApprovalConfigs())
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    fetch()
  }, [fetch])
  if (failed)
    return (
      <div role="alert">
        Alur persetujuan gagal dimuat. <Btn onClick={fetch}>Coba Lagi</Btn>
      </div>
    )

  const open = (div: Division & { approvalConfigs: any[] }) => {
    setEditDivId(div.id)
    const sorted = [...(div.approvalConfigs ?? [])].sort((a, b) => a.levelOrder - b.levelOrder)
    setDraft(sorted.length > 0 ? sorted.map((l) => l.roleLabel) : ['responsible'])
  }

  const toggle = (id: string) => {
    if (id === 'responsible') return
    setDraft((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]))
  }

  const save = async () => {
    if (!editDivId) return
    setSaving(true)
    try {
      const levels = draft.map((roleLabel, i) => ({ levelOrder: i + 1, roleLabel, approverUserId: null }))
      await hrService.updateApprovalConfig(editDivId, levels)
      setConfigs((prev) =>
        prev.map((c) =>
          c.id === editDivId ? { ...c, approvalConfigs: levels.map((l) => ({ ...l, isActive: true })) } : c,
        ),
      )
      setEditDivId(null)
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  const editDiv = configs.find((c) => c.id === editDivId)
  if (loading) return <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Alur Persetujuan</h1>
        <p className="text-gray-400 text-sm mt-0.5">
          Konfigurasi alur persetujuan cuti per divisi.{' '}
          <span className="text-blue-600 font-medium">Responsible</span> selalu menjadi yang pertama.
        </p>
      </div>

      <div className="space-y-3">
        {configs.map((div) => {
          const levels = [...(div.approvalConfigs ?? [])].sort((a, b) => a.levelOrder - b.levelOrder)
          return (
            <Card key={div.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-900">{div.name}</p>
                  <p className="text-xs text-gray-400 mb-2">{levels.length} tahap persetujuan</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {levels.length === 0 && (
                      <span className="text-xs text-gray-400">Belum dikonfigurasi</span>
                    )}
                    {levels.map((l, i) => (
                      <div key={l.levelOrder} className="flex items-center gap-1.5">
                        <span className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-full font-medium capitalize">
                          {l.roleLabel}
                        </span>
                        {i < levels.length - 1 && <span className="text-gray-200 text-xs">→</span>}
                      </div>
                    ))}
                  </div>
                </div>
                <Btn variant="outline" aria-label={'Edit alur ' + div.name} onClick={() => open(div)}>
                  Edit
                </Btn>
              </div>
            </Card>
          )
        })}
      </div>

      <Modal
        footer={
          <>
            <Btn
              variant="secondary"
              className="sm:flex-1"
              disabled={saving}
              onClick={() => setEditDivId(null)}
            >
              Batal
            </Btn>
            <Btn variant="primary" className="flex-1" disabled={saving} onClick={save}>
              {saving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </Btn>
          </>
        }
        busy={saving}
        open={editDivId !== null}
        onClose={() => setEditDivId(null)}
        title={'Alur Persetujuan · ' + editDiv?.name}
        sub="Atur urutan persetujuan divisi ini"
      >
        <div className="space-y-3">
          {ALL_LEVELS.map((lvl) => {
            const isRequired = lvl.id === 'responsible'
            const isSelected = draft.includes(lvl.id)
            const order = draft.indexOf(lvl.id) + 1
            return (
              <div
                key={lvl.id}
                onClick={() => !isRequired && toggle(lvl.id)}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-xl border transition-all',
                  isRequired ? 'cursor-default' : 'cursor-pointer hover:border-blue-200',
                  isSelected ? 'border-blue-200 bg-blue-50' : 'border-gray-100 hover:bg-gray-50',
                )}
              >
                <div
                  className={cn(
                    'w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold flex-shrink-0',
                    isSelected
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-gray-200 text-transparent',
                  )}
                >
                  {isSelected ? order : ''}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm font-semibold', isSelected ? 'text-blue-800' : 'text-gray-600')}>
                    {lvl.label}
                  </p>
                  <p className="text-xs text-gray-400">{lvl.desc}</p>
                  {isRequired && (
                    <p className="text-xs text-blue-500 font-medium">Wajib — selalu level pertama</p>
                  )}
                </div>
                {!isRequired && (
                  <span
                    className={cn(
                      'text-xs font-medium px-2 py-1 rounded-lg border flex-shrink-0',
                      isSelected ? 'border-red-200 text-red-500' : 'border-emerald-200 text-emerald-600',
                    )}
                  >
                    {isSelected ? 'Hapus' : 'Tambah'}
                  </span>
                )}
              </div>
            )
          })}

          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Preview Alur</p>
            <div className="flex items-center gap-1.5 flex-wrap">
              {draft.map((l, i) => (
                <div key={l} className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 px-2.5 py-1 bg-white border border-blue-200 rounded-full text-xs text-blue-700 font-medium">
                    <span className="w-4 h-4 bg-blue-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold">
                      {i + 1}
                    </span>
                    <span className="capitalize">{l}</span>
                  </div>
                  {i < draft.length - 1 && <span className="text-gray-200">→</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
