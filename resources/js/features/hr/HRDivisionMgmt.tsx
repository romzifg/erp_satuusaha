import { useState, useEffect, useCallback } from 'react'
import { Card, Btn, Tabs, Modal, Input, Select } from '@/components/ui'
import { hrService, type Division, type Position } from '@/lib/services/hrService'

import { Retry } from '@/components/Records'
import { Building2, BriefcaseBusiness, Trash2 } from 'lucide-react'
export function HRDivisionMgmt() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [positions, setPositions] = useState<Position[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('div')
  const [showD, setShowD] = useState(false)
  const [showP, setShowP] = useState(false)
  const [saving, setSaving] = useState(false)
  const [df, setDf] = useState({ name: '', description: '' })
  const [pf, setPf] = useState({ name: '', divisionId: '' })
  const [error, setError] = useState('')
  const fetch = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [d, p] = await Promise.all([hrService.getDivisions(), hrService.getPositions()])
      setDivisions(d)
      setPositions(p)
    } catch {
      setError('Divisi dan jabatan gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch()
  }, [fetch])

  const saveDiv = async () => {
    setSaving(true)
    try {
      const d = await hrService.createDivision({ name: df.name, description: df.description || undefined })
      setDivisions((prev) => [...prev, d])
      setShowD(false)
      setDf({ name: '', description: '' })
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  const savePos = async () => {
    setSaving(true)
    try {
      const p = await hrService.createPosition({ name: pf.name, divisionId: Number(pf.divisionId) })
      setPositions((prev) => [...prev, p])
      setShowP(false)
      setPf({ name: '', divisionId: '' })
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  const deleteDiv = async (id: number) => {
    if (!confirm('Hapus divisi ini?')) return
    try {
      await hrService.deleteDivision(id)
      setDivisions((prev) => prev.filter((d) => d.id !== id))
    } catch {
      setError('Divisi gagal dihapus. Muat ulang daftar.')
    }
  }

  const deletePos = async (id: number) => {
    if (!confirm('Hapus jabatan ini?')) return
    try {
      await hrService.deletePosition(id)
      setPositions((prev) => prev.filter((p) => p.id !== id))
    } catch {
      setError('Jabatan gagal dihapus. Muat ulang daftar.')
    }
  }
  if (error) return <Retry label={error} retry={fetch} />
  if (loading) return <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Divisi & Jabatan</h1>
        <p className="text-gray-400 text-sm mt-0.5">Kelola struktur organisasi perusahaan</p>
      </div>

      <Tabs
        tabs={[
          { id: 'div', label: 'Divisi', icon: <Building2 size={16} /> },
          { id: 'pos', label: 'Jabatan', icon: <BriefcaseBusiness size={16} /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'div' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Btn variant="primary" size="sm" onClick={() => setShowD(true)}>
              + Tambah Divisi
            </Btn>
          </div>
          {divisions.map((d) => (
            <Card key={d.id} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{d.name}</p>
                  {d.description && <p className="text-sm text-gray-400">{d.description}</p>}
                  <p className="text-xs text-gray-300 mt-0.5">
                    {positions.filter((p) => p.divisionId === d.id).length} jabatan
                  </p>
                </div>
                <Btn variant="ghost" aria-label={'Hapus divisi ' + d.name} onClick={() => deleteDiv(d.id)}>
                  <Trash2 size={17} />
                </Btn>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'pos' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Btn variant="primary" size="sm" onClick={() => setShowP(true)}>
              + Tambah Jabatan
            </Btn>
          </div>
          {positions.map((p) => (
            <Card key={p.id} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{p.name}</p>
                  <p className="text-sm text-gray-400">
                    {divisions.find((d) => d.id === p.divisionId)?.name ?? '—'}
                  </p>
                </div>
                <Btn variant="ghost" aria-label={'Hapus jabatan ' + p.name} onClick={() => deletePos(p.id)}>
                  <Trash2 size={17} />
                </Btn>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        footer={
          <>
            <Btn variant="secondary" className="sm:flex-1" disabled={saving} onClick={() => setShowD(false)}>
              Batal
            </Btn>
            <Btn variant="primary" className="flex-1" disabled={!df.name || saving} onClick={saveDiv}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Btn>
          </>
        }
        busy={saving}
        open={showD}
        onClose={() => setShowD(false)}
        title="Tambah Divisi"
      >
        <div className="space-y-4">
          <Input
            label="Nama Divisi"
            value={df.name}
            onChange={(e) => setDf({ ...df, name: e.target.value })}
            placeholder="Engineering"
          />
          <Input
            label="Deskripsi (opsional)"
            value={df.description}
            onChange={(e) => setDf({ ...df, description: e.target.value })}
          />
        </div>
      </Modal>

      <Modal
        footer={
          <>
            <Btn variant="secondary" className="sm:flex-1" disabled={saving} onClick={() => setShowP(false)}>
              Batal
            </Btn>
            <Btn
              variant="primary"
              className="flex-1"
              disabled={!pf.name || !pf.divisionId || saving}
              onClick={savePos}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Btn>
          </>
        }
        busy={saving}
        open={showP}
        onClose={() => setShowP(false)}
        title="Tambah Jabatan"
      >
        <div className="space-y-4">
          <Select
            label="Divisi"
            value={pf.divisionId}
            onChange={(e) => setPf({ ...pf, divisionId: e.target.value })}
          >
            <option value="">Pilih Divisi</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Input
            label="Nama Jabatan"
            value={pf.name}
            onChange={(e) => setPf({ ...pf, name: e.target.value })}
            placeholder="Frontend Developer"
          />
        </div>
      </Modal>
    </div>
  )
}
