import { useState, useEffect, useCallback } from 'react'
import { Card, Btn, EmptyState, Modal, Input } from '@/components/ui'
import { hrService, type OfficeLocation } from '@/lib/services/hrService'
import { MapPin, Pencil } from 'lucide-react'
import { Retry } from '@/components/Records'

export function HRLocationSetting() {
  const [locations, setLocations] = useState<OfficeLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [editId, setEditId] = useState<number | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', lat: '', lng: '', radiusMeters: 100 })

  const [error, setError] = useState('')
  const fetch = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setLocations(await hrService.getLocations())
    } catch {
      setError('Lokasi gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch()
  }, [fetch])

  const openEdit = (loc: OfficeLocation) => {
    setEditId(loc.id)
    setForm({
      name: loc.name,
      lat: String(loc.latitude),
      lng: String(loc.longitude),
      radiusMeters: loc.radiusMeters,
    })
    setShowAdd(true)
  }

  const save = async () => {
    setSaving(true)
    try {
      const dto = {
        name: form.name,
        latitude: parseFloat(form.lat),
        longitude: parseFloat(form.lng),
        radiusMeters: Number(form.radiusMeters),
      }
      if (editId) {
        const updated = await hrService.updateLocation(editId, dto)
        setLocations((prev) => prev.map((l) => (l.id === editId ? updated : l)))
      } else {
        const loc = await hrService.createLocation(dto)
        setLocations((prev) => [...prev, loc])
      }
      setShowAdd(false)
      setEditId(null)
      setForm({ name: '', lat: '', lng: '', radiusMeters: 100 })
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menyimpan lokasi')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (loc: OfficeLocation) => {
    if (loc.isActive && !window.confirm('Nonaktifkan ' + loc.name + ' untuk absensi WFO?')) return
    setSaving(true)
    try {
      const updated = await hrService.updateLocation(loc.id, { isActive: !loc.isActive })
      setLocations((prev) => prev.map((l) => (l.id === loc.id ? updated : l)))
    } catch {
      setError('Perubahan status gagal. Muat ulang lokasi.')
    } finally {
      setSaving(false)
    }
  }
  if (error) return <Retry label={error} retry={fetch} />
  if (loading) return <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Lokasi Kantor</h1>
          <p className="text-gray-400 text-sm mt-0.5">Atur referensi lokasi untuk absensi WFO</p>
        </div>
        <Btn
          variant="primary"
          size="sm"
          onClick={() => {
            setEditId(null)
            setForm({ name: '', lat: '', lng: '', radiusMeters: 100 })
            setShowAdd(true)
          }}
        >
          + Tambah
        </Btn>
      </div>

      <div className="space-y-3">
        {!locations.length && <EmptyState icon={<MapPin />} title="Belum ada lokasi kantor" />}
        {locations.map((loc) => (
          <Card key={loc.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <MapPin className="mt-1 shrink-0 text-indigo-600" />
                <div>
                  <p className="font-semibold text-gray-900">{loc.name}</p>
                  <p className="text-sm text-gray-400">
                    {loc.latitude}, {loc.longitude}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full font-medium">
                      Radius: {loc.radiusMeters}m
                    </span>
                    <span className={loc.isActive ? 'text-sm text-emerald-800' : 'text-sm text-slate-600'}>
                      {loc.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn
                  disabled={saving}
                  variant="secondary"
                  aria-label={'Edit ' + loc.name}
                  onClick={() => openEdit(loc)}
                >
                  <Pencil size={16} />
                  Edit
                </Btn>
                <Btn
                  disabled={saving}
                  variant="outline"
                  aria-label={(loc.isActive ? 'Nonaktifkan ' : 'Aktifkan ') + loc.name}
                  onClick={() => toggleActive(loc)}
                >
                  {loc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        footer={
          <>
            <Btn
              variant="secondary"
              className="sm:flex-1"
              disabled={saving}
              onClick={() => {
                setShowAdd(false)
                setEditId(null)
              }}
            >
              Batal
            </Btn>
            <Btn
              variant="primary"
              className="flex-1"
              disabled={!form.name || !form.lat || !form.lng || saving}
              onClick={save}
            >
              {saving ? 'Menyimpan...' : 'Simpan Lokasi'}
            </Btn>
          </>
        }
        busy={saving}
        open={showAdd}
        onClose={() => {
          setShowAdd(false)
          setEditId(null)
        }}
        title={editId ? 'Edit Lokasi' : 'Tambah Lokasi Kantor'}
      >
        <div className="space-y-4">
          <Input
            label="Nama Lokasi"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Kantor Pusat Jakarta"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Latitude"
              type="number"
              step="0.0001"
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
              placeholder="-6.2088"
            />
            <Input
              label="Longitude"
              type="number"
              step="0.0001"
              value={form.lng}
              onChange={(e) => setForm({ ...form, lng: e.target.value })}
              placeholder="106.8456"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Radius: <span className="text-blue-600 font-bold">{form.radiusMeters} meter</span>
            </label>
            <input
              type="range"
              min={50}
              max={500}
              step={10}
              value={form.radiusMeters}
              onChange={(e) => setForm({ ...form, radiusMeters: Number(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>50m (ketat)</span>
              <span>500m (longgar)</span>
            </div>
          </div>
          <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
            Untuk absen WFO, karyawan harus berada dalam radius <strong>{form.radiusMeters} m</strong>.
          </div>
        </div>
      </Modal>
    </div>
  )
}
