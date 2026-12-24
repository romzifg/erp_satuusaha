import { useState, useEffect, useRef } from 'react'
import { Card, Btn } from '@/components/ui'
import { Retry } from './Records'
import { attendanceService, type AttendanceRecord } from '@/lib/services/attendanceService'
import { fmtTime, fmtDate, fmtElapsed, cn } from '@/lib/utils'
import { AlertTriangle, Building2, Camera, Home, RotateCcw } from 'lucide-react'

interface ClockWidgetProps {
  onClockAction?: () => void
}

const BASE_URL = ''

export function ClockWidget({ onClockAction }: ClockWidgetProps) {
  const [now, setNow] = useState(new Date())
  const [workType, setWorkType] = useState<'WFO' | 'WFA'>('WFO')
  const [loading, setLoading] = useState(false)
  const [locStatus, setLocStatus] = useState<'idle' | 'checking' | 'verified' | 'error'>('idle')
  const [locError, setLocError] = useState('')
  const [today, setToday] = useState<AttendanceRecord | null>(null)
  const [fetchingToday, setFetchingToday] = useState(true)
  const [apiError, setApiError] = useState('')

  const [photoMode, setPhotoMode] = useState<'idle' | 'preview'>('idle')
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState('')
  const [isCameraOpen, setIsCameraOpen] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    attendanceService
      .getToday()
      .then((record) => {
        if (active) setToday(record)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
      .finally(() => {
        if (active) setFetchingToday(false)
      })
    return () => {
      active = false
    }
  }, [attempt])

  // ✅ Assign srcObject setelah isCameraOpen = true dan video element ada di DOM
  useEffect(() => {
    if (isCameraOpen && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(console.error)
    }
  }, [isCameraOpen])

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const isClockedIn = !!today?.clockInTime && !today?.clockOutTime
  const clockInTime = today?.clockInTime ? new Date(today.clockInTime) : null
  const elapsed = isClockedIn && clockInTime ? Math.floor((now.getTime() - clockInTime.getTime()) / 1000) : 0

  const startCamera = async () => {
    setCameraError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      streamRef.current = stream
      setIsCameraOpen(true) // → re-render → video di DOM → useEffect assign srcObject
    } catch {
      setCameraError('Tidak dapat mengakses kamera. Pastikan izin kamera diaktifkan.')
    }
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setIsCameraOpen(false)
  }

  const takePhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        setPhotoBlob(blob)
        setPhotoUrl(URL.createObjectURL(blob))
        setPhotoMode('preview')
        stopCamera()
      },
      'image/jpeg',
      0.85,
    )
  }

  const retakePhoto = async () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    setPhotoBlob(null)
    setPhotoUrl(null)
    setPhotoMode('idle')
    await startCamera()
  }

  const clearPhoto = () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    setPhotoBlob(null)
    setPhotoUrl(null)
    setPhotoMode('idle')
    setCameraError('')
    stopCamera()
  }

  const getCoords = (): Promise<{ lat: number; lng: number }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation tidak didukung'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => reject(new Error('Izin lokasi ditolak. Mohon aktifkan lokasi di browser.')),
        { timeout: 10000, enableHighAccuracy: true },
      )
    })

  const handleClockIn = async () => {
    setLoading(true)
    setApiError('')
    setLocError('')
    try {
      const fd = new FormData()
      fd.append('workType', workType)
      if (workType === 'WFO') {
        setLocStatus('checking')
        const c = await getCoords()
        setLocStatus('verified')
        fd.append('lat', String(c.lat))
        fd.append('lng', String(c.lng))
      }
      if (photoBlob) fd.append('photo', photoBlob, `clock-in-${Date.now()}.jpg`)
      const record = await attendanceService.clockIn(fd)
      setToday(record)
      setLocStatus('idle')
      clearPhoto()
      onClockAction?.()
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Gagal clock in'
      if (msg.includes('lokasi') || msg.includes('radius') || msg.includes('Izin')) {
        setLocError(msg)
        setLocStatus('error')
      } else setApiError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleClockOut = async () => {
    setLoading(true)
    setApiError('')
    try {
      const fd = new FormData()
      if (today?.workType === 'WFO') {
        try {
          const c = await getCoords()
          fd.append('lat', String(c.lat))
          fd.append('lng', String(c.lng))
        } catch {
          /* GPS opsional */
        }
      }
      if (photoBlob) fd.append('photo', photoBlob, `clock-out-${Date.now()}.jpg`)
      const record = await attendanceService.clockOut(fd)
      setToday(record)
      clearPhoto()
      onClockAction?.()
    } catch (err: any) {
      setApiError(err.response?.data?.message || err.message || 'Gagal clock out')
    } finally {
      setLoading(false)
    }
  }

  const fmtClock = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—'

  if (failed)
    return (
      <Retry
        label="Status absensi hari ini gagal dimuat."
        retry={() => {
          setFailed(false)
          setFetchingToday(true)
          retry((n) => n + 1)
        }}
      />
    )
  if (fetchingToday) {
    return (
      <Card className="overflow-hidden">
        <div className="h-48 flex items-center justify-center gap-2 text-gray-400">
          <span className="w-4 h-4 border-2 border-gray-200 border-t-gray-400 rounded-full animate-spin" />
          <span className="text-sm">Memuat data absensi...</span>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      {/* Jam */}
      <div className="relative mb-5 overflow-hidden rounded-2xl bg-[#11142d] p-5 text-center sm:p-6">
        <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-indigo-500/30 blur-2xl" />
        <p className="relative font-mono text-[42px] font-bold leading-none tracking-tight text-white sm:text-5xl">
          {fmtTime(now)}
        </p>
        <p className="relative mt-2 text-sm capitalize text-slate-300">{fmtDate(now)}</p>
      </div>

      {/* Summary setelah clock out */}
      {today?.clockOutTime && (
        <div className="mb-4 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <p className="text-sm font-semibold text-blue-800 mb-1">✅ Absensi hari ini selesai</p>
          <div className="flex items-center gap-4 text-xs text-blue-600 mb-2">
            <span>
              Masuk: <strong>{fmtClock(today.clockInTime)}</strong>
            </span>
            <span>
              Keluar: <strong>{fmtClock(today.clockOutTime)}</strong>
            </span>
            {today.workDurationMinutes && (
              <span>
                Durasi:{' '}
                <strong>
                  {Math.floor(today.workDurationMinutes / 60)}j {today.workDurationMinutes % 60}m
                </strong>
              </span>
            )}
          </div>
          {(today.clockInPhoto || today.clockOutPhoto) && (
            <div className="flex gap-2 mt-2">
              {today.clockInPhoto && (
                <div className="flex-1">
                  <p className="text-xs text-blue-500 mb-1">Foto Masuk</p>
                  <img
                    src={BASE_URL + today.clockInPhoto}
                    alt="Foto masuk"
                    className="w-full aspect-[4/3] object-cover rounded-lg scale-x-[-1]"
                    onError={(e) => {
                      e.currentTarget.style.transform = 'none'
                      e.currentTarget.style.scale = 'none'
                      e.currentTarget.alt = 'Foto masuk gagal dimuat'
                    }}
                  />
                </div>
              )}
              {today.clockOutPhoto && (
                <div className="flex-1">
                  <p className="text-xs text-blue-500 mb-1">Foto Keluar</p>
                  <img
                    src={BASE_URL + today.clockOutPhoto}
                    alt="Foto keluar"
                    className="w-full aspect-[4/3] object-cover rounded-lg scale-x-[-1]"
                    onError={(e) => {
                      e.currentTarget.style.transform = 'none'
                      e.currentTarget.style.scale = 'none'
                      e.currentTarget.alt = 'Foto keluar gagal dimuat'
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Timer aktif */}
      {isClockedIn && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-800">Sedang Bekerja · {today?.workType}</p>
              <p className="text-xs text-emerald-600">Mulai {fmtClock(today?.clockInTime ?? null)}</p>
            </div>
          </div>
          <span className="font-mono font-bold text-emerald-700 text-sm">{fmtElapsed(elapsed)}</span>
        </div>
      )}

      {/* Mode kerja */}
      {!isClockedIn && !today?.clockOutTime && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">Mode Kerja</label>
          <div className="grid grid-cols-2 gap-2">
            {(['WFO', 'WFA'] as const).map((id) => (
              <button
                key={id}
                onClick={() => {
                  setWorkType(id)
                  setLocError('')
                  setLocStatus('idle')
                }}
                className={cn(
                  'p-3 rounded-xl border text-left transition-all',
                  workType === id
                    ? 'border-indigo-400 bg-indigo-50 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                <span className="flex justify-center mb-1">
                  {id === 'WFO' ? (
                    <Building2 size={22} className="text-indigo-500" />
                  ) : (
                    <Home size={22} className="text-violet-500" />
                  )}
                </span>
                <span
                  className={cn(
                    'block text-sm font-semibold',
                    workType === id ? 'text-indigo-700' : 'text-slate-700',
                  )}
                >
                  {id}
                </span>
                <span className="block text-xs text-gray-400">
                  {id === 'WFO' ? 'Work from Office' : 'Work from Anywhere'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!today?.clockOutTime && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700">
              Foto Selfie{' '}
              {isClockedIn ? (
                <span className="text-gray-400 font-normal">(opsional)</span>
              ) : (
                <span className="text-red-500 font-normal text-xs">* required</span>
              )}
            </label>
            {(photoUrl || isCameraOpen) && (
              <button
                onClick={clearPhoto}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors"
              >
                ✕ Hapus
              </button>
            )}
          </div>

          {/* Tombol buka kamera */}
          {!photoUrl && !isCameraOpen && (
            <button
              onClick={startCamera}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 py-8 text-slate-400 transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white shadow-sm">
                <Camera size={21} />
              </span>
              <span className="text-sm font-medium">Buka Kamera</span>
              <span className="text-xs">Selfie untuk bukti kehadiran</span>
            </button>
          )}

          {cameraError && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-2">
              <AlertTriangle size={15} className="shrink-0" />
              {cameraError}
            </div>
          )}

          <div
            className={isCameraOpen && !photoUrl ? 'relative rounded-xl overflow-hidden bg-black' : 'hidden'}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-[4/3] object-cover scale-x-[-1]"
            />
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-32 h-32 rounded-full border-2 border-white/60 border-dashed" />
            </div>
            <button
              onClick={takePhoto}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 w-14 h-14 bg-white rounded-full shadow-lg border-4 border-gray-200 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
            >
              <span className="w-10 h-10 bg-red-500 rounded-full block" />
            </button>
          </div>

          {/* Preview foto */}
          {photoUrl && photoMode === 'preview' && (
            <div className="relative rounded-xl overflow-hidden bg-black">
              <img
                src={photoUrl}
                alt="Foto selfie"
                className="w-full aspect-[4/3] object-cover scale-x-[-1]"
              />
              <div className="absolute bottom-2 right-2">
                <button
                  onClick={retakePhoto}
                  className="bg-black/60 text-white text-xs px-3 py-1.5 rounded-lg backdrop-blur-sm hover:bg-black/80 transition-colors"
                >
                  <RotateCcw size={13} /> Ulangi
                </button>
              </div>
              <div className="absolute top-2 left-2 bg-emerald-500 text-white text-xs px-2 py-1 rounded-lg font-medium">
                ✓ Siap
              </div>
            </div>
          )}

          {/* Canvas untuk capture — selalu hidden */}
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Location status */}
      {locStatus === 'checking' && (
        <div className="mb-3 flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          <span className="w-3.5 h-3.5 border-2 border-amber-300 border-t-amber-500 rounded-full animate-spin flex-shrink-0" />
          Mendapatkan lokasi GPS...
        </div>
      )}
      {locStatus === 'verified' && (
        <div className="mb-3 flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          ✓ Lokasi terverifikasi
        </div>
      )}
      {locStatus === 'error' && locError && (
        <div className="mb-3 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <AlertTriangle size={15} className="shrink-0" /> {locError}
        </div>
      )}
      {apiError && (
        <div className="mb-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <AlertTriangle size={15} className="shrink-0" /> {apiError}
        </div>
      )}

      {/* Tombol aksi */}
      {!today?.clockOutTime && (
        <Btn
          variant={isClockedIn ? 'danger' : 'primary'}
          full
          className="py-3"
          onClick={isClockedIn ? handleClockOut : handleClockIn}
          disabled={loading || (isCameraOpen && !photoUrl) || (!isClockedIn && !photoUrl)}
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <span>{isClockedIn ? '⏹' : '▶'}</span>
          )}
          {loading
            ? 'Memproses...'
            : isClockedIn
              ? `Clock Out${photoUrl ? ' + Foto ✓' : ''}`
              : `Clock In · ${workType}${photoUrl ? ' + Foto ✓' : ''}`}
        </Btn>
      )}

      {!isClockedIn && !today?.clockOutTime && workType === 'WFO' && !isCameraOpen && (
        <p className="text-xs text-gray-400 text-center mt-2">
          Lokasi GPS Anda akan diverifikasi dengan radius kantor
        </p>
      )}
      {isCameraOpen && !photoUrl && (
        <p className="text-xs text-amber-500 text-center mt-2">
          <Camera size={15} className="shrink-0" /> Ambil foto terlebih dahulu sebelum melanjutkan
        </p>
      )}
    </Card>
  )
}
