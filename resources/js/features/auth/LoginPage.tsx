import { lazy, Suspense, useState } from 'react'
import { ArrowRight, ChartColumn, Eye, EyeOff, Fingerprint, ShieldCheck, ShoppingCart } from 'lucide-react'
import { Btn, Input } from '@/components/ui'
import { BrandMark } from '@/components/BrandMark'
import { useAuthStore } from '@/stores/authStore'

const DemoLogin =
  import.meta.env.DEV && import.meta.env.MODE === 'development' ? lazy(() => import('./DemoLogin')) : null

export function LoginPage({ demo }: { demo: boolean }) {
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [showPw, setShowPw] = useState(false)

  const handleLogin = async () => {
    if (isLoading) return
    if (!email || !pw) {
      setErr('Mohon isi email dan password')
      return
    }
    setErr('')
    try {
      await login(email, pw)
    } catch (error: any) {
      setErr(error.message || 'Email atau password tidak sesuai')
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.08fr_.92fr]">
      <section className="relative hidden overflow-hidden bg-[#11142d] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 h-[440px] w-[440px] rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative">
          <BrandMark inverse />
        </div>

        <div className="relative max-w-xl py-12">
          <h2 className="text-balance text-4xl font-bold">Kelola tim dan penjualan di SatuUsaha</h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300 xl:text-base">
            Atur jadwal dan cuti karyawan, layani pembeli, lalu lihat pengaruh setiap penjualan pada stok dan
            laba.
          </p>
          <div className="mt-9 grid gap-3 sm:grid-cols-2">
            {[
              { icon: Fingerprint, title: 'Absensi pintar', sub: 'GPS dan bukti kehadiran' },
              { icon: ShoppingCart, title: 'Kasir & stok', sub: 'Resep dan stok bahan' },
              { icon: ChartColumn, title: 'Laporan laba rugi', sub: 'Pendapatan dan beban' },
              { icon: ShieldCheck, title: 'Data lebih aman', sub: 'Akses sesuai peran' },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] p-3.5 backdrop-blur"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500/20 text-indigo-200">
                  <item.icon size={19} />
                </div>
                <div>
                  <p className="text-xs font-bold">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-300">© {new Date().getFullYear()} SatuUsaha</p>
      </section>

      <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f9fc] px-5 py-10 sm:px-8">
        <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-indigo-100/60 blur-3xl" />
        <div className="relative w-full max-w-[430px]">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>
          <div className="mb-6">
            <h1 className="text-3xl font-bold">Masuk ke SatuUsaha</h1>
            <p className="mt-2 text-sm text-slate-600">Gunakan akun perusahaan Anda.</p>
          </div>

          <div className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.09)] sm:p-7">
            <div className="space-y-4">
              <Input
                label="Email perusahaan"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="nama@perusahaan.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                  Kata sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 pr-12 text-base"
                  />
                  <button
                    type="button"
                    aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-0 top-0 grid size-11 place-items-center text-slate-600"
                  >
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <details className="text-sm text-slate-600">
                  <summary className="py-3 font-semibold text-indigo-700">Lupa kata sandi?</summary>Hubungi
                  admin perusahaan atau HR untuk memulihkan akses. Sebutkan email perusahaan Anda dan jangan
                  bagikan kata sandi.
                </details>
              </div>
              {err && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700"
                >
                  <span className="mt-0.5">●</span>
                  {err}
                </div>
              )}
              <Btn
                variant="primary"
                full
                onClick={handleLogin}
                disabled={isLoading}
                className="min-h-12 rounded-xl"
              >
                {isLoading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <ArrowRight size={17} />
                )}
                {isLoading ? 'Memeriksa akun...' : 'Masuk ke SatuUsaha'}
              </Btn>
              <a
                href="/kasir"
                className="flex min-h-11 items-center justify-center font-semibold text-indigo-700"
              >
                Buka Kasir Offline
              </a>
              {demo && DemoLogin && (
                <Suspense fallback={null}>
                  <DemoLogin onOpen={() => setErr('')} />
                </Suspense>
              )}
            </div>
          </div>
          <p className="mt-6 text-center text-xs leading-5 text-slate-400">
            <ShieldCheck size={14} className="mr-1 inline text-emerald-500" />
            Sesi Anda dilindungi dan akan keluar otomatis saat tidak aktif.
          </p>
        </div>
      </section>
    </main>
  )
}
