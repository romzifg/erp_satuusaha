import { router, usePoll } from '@inertiajs/react'
import type { User } from '@/types'
import { lazy, Suspense, useEffect, useLayoutEffect, useState, useRef } from 'react'
import { showDialog } from '@/lib/dialog'
import { cn } from '@/lib/utils'
import { Sidebar } from '@/components/Sidebar'
import { TopBar } from '@/components/TopBar'
import { MobileNav } from '@/components/MobileNav'

const Operations = lazy(() => import('./features/operations/Operations'))
const AccessPage = lazy(() => import('@/features/access/AccessPage'))
const Business = lazy(() => import('@/features/business/Business'))
const UserDashboard = lazy(() =>
  import('@/features/attendance/UserDashboard').then((module) => ({ default: module.UserDashboard })),
)
const AttendancePage = lazy(() =>
  import('@/features/attendance/AttendancePage').then((module) => ({ default: module.AttendancePage })),
)
const AttendanceHistory = lazy(() =>
  import('@/features/attendance/AttendancePage').then((module) => ({ default: module.AttendanceHistory })),
)
const LeavePage = lazy(() =>
  import('@/features/leave/LeavePage').then((module) => ({ default: module.LeavePage })),
)
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })),
)
const WorkplacePage = lazy(() =>
  import('@/features/workplace/WorkplacePage').then((module) => ({ default: module.WorkplacePage })),
)
const HRDashboard = lazy(() =>
  import('@/features/hr/HRDashboard').then((module) => ({ default: module.HRDashboard })),
)
const HRAttendanceMgmt = lazy(() =>
  import('@/features/hr/HRAttendanceMgmt').then((module) => ({ default: module.HRAttendanceMgmt })),
)
const HRLeaveMgmt = lazy(() =>
  import('@/features/hr/HRLeaveMgmt').then((module) => ({ default: module.HRLeaveMgmt })),
)
const HRUsersMgmt = lazy(() =>
  import('@/features/hr/HRUserMgmt').then((module) => ({ default: module.HRUsersMgmt })),
)
const HRDivisionMgmt = lazy(() =>
  import('@/features/hr/HRDivisionMgmt').then((module) => ({ default: module.HRDivisionMgmt })),
)
const HRLocationSetting = lazy(() =>
  import('@/features/hr/HRLocationSetting').then((module) => ({ default: module.HRLocationSetting })),
)
const HRApprovalSetting = lazy(() =>
  import('@/features/hr/HRApprovalSetting').then((module) => ({ default: module.HRApprovalSetting })),
)
const HRReports = lazy(() =>
  import('@/features/hr/HRReports').then((module) => ({ default: module.HRReports })),
)
const HRLeaveSettings = lazy(() =>
  import('@/features/hr/HRLeaveSettings').then((module) => ({ default: module.HRLeaveSettings })),
)

function PageLoader() {
  return (
    <div className="space-y-4">
      <div className="h-44 animate-pulse rounded-[28px] bg-slate-200/70" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-[22px] bg-slate-200/70" />
        ))}
      </div>
    </div>
  )
}

interface WorkspaceProps {
  user: User
  menu: string
  access: { admin: boolean; permissions: string[]; roles: string[] }
}

export default function Workspace({ user, menu, access }: WorkspaceProps) {
  const [accessSearch, setAccessSearch] = useState('')
  const [collapsed, setCollapsed] = useState(
    () => window.matchMedia('(min-width: 1024px) and (max-width: 1279px)').matches,
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const [employeeQuery, setEmployeeQuery] = useState('')
  const logout = () => {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('su-lock')
      channel.postMessage('lock')
      channel.close()
    }
    router.post('/logout')
  }
  usePoll(30000, { only: ['access', 'user'] })
  useEffect(() => setMobileOpen(false), [menu])
  useLayoutEffect(() => {
    if (!mobileOpen) return
    const dialog = drawer.current!
    const restore = showDialog(dialog)
    dialog.querySelector<HTMLButtonElement>('aside button')?.focus({ preventScroll: true })
    const desktop = window.matchMedia('(min-width: 1024px)')
    const close = () => setMobileOpen(false)
    desktop.addEventListener('change', close)
    return () => {
      restore()
      desktop.removeEventListener('change', close)
    }
  }, [mobileOpen])
  const { admin, permissions } = access
  const roleLabel = access.roles.join(' · ') || 'Karyawan'
  const allowed = (id: string) =>
    ['mine', 'profile', 'workplace', 'dashboard'].includes(id) ||
    (!admin && ['attendance', 'history', 'leave'].includes(id)) ||
    (admin && id === 'access') ||
    permissions.includes(id)

  const handleMenuChange = (id: string, query = '') => {
    if (!allowed(id)) return
    setEmployeeQuery(id === 'users-mgmt' ? query : '')
    if (id !== 'access') setAccessSearch('')
    router.get('/' + id, {}, { preserveState: true })
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const renderPage = () => {
    if (!allowed(menu))
      return (
        <div className="rounded-2xl bg-white p-6">
          Akses halaman ini telah berubah.{' '}
          <button className="font-semibold text-indigo-700" onClick={() => handleMenuChange('dashboard')}>
            Kembali ke beranda
          </button>
        </div>
      )
    if (
      ['mine', 'team', 'payroll', 'assets', 'projects', 'crm', 'billing', 'ledger', 'warehouses'].includes(
        menu,
      )
    )
      return <Operations area={menu} user={user} />
    if (menu === 'access' && admin) return <AccessPage currentId={user.id} initialSearch={accessSearch} />
    if (['pos', 'inventory', 'settings', 'accounting'].includes(menu))
      return <Business page={menu} permissions={permissions} admin={admin} navigate={handleMenuChange} />
    if (menu === 'profile') return <ProfilePage user={user} />
    if (menu === 'workplace') return <WorkplacePage user={user} onNavigate={handleMenuChange} />

    if (user.role === 'USER') {
      switch (menu) {
        case 'dashboard':
          return <UserDashboard user={user} onNavigate={handleMenuChange} />
        case 'attendance':
          return <AttendancePage />
        case 'history':
          return <AttendanceHistory user={user} />
        case 'leave':
          return <LeavePage user={user} />
      }
    }

    switch (menu) {
      case 'dashboard':
        return <HRDashboard onNavigate={handleMenuChange} />
      case 'att-mgmt':
        return <HRAttendanceMgmt />
      case 'leave-mgmt':
        return <HRLeaveMgmt />
      case 'leave-settings':
        return <HRLeaveSettings />
      case 'users-mgmt':
        return (
          <HRUsersMgmt
            key={employeeQuery}
            initialSearch={employeeQuery}
            admin={admin}
            currentId={user.id}
            openAccess={(email = '') => {
              setAccessSearch(email)
              handleMenuChange('access')
            }}
          />
        )
      case 'division-mgmt':
        return <HRDivisionMgmt />
      case 'loc-setting':
        return <HRLocationSetting />
      case 'approval-setting':
        return <HRApprovalSetting />
      case 'reports':
        return <HRReports />
      default:
        return <HRDashboard onNavigate={handleMenuChange} />
    }
  }

  return (
    <div className="min-h-screen bg-app text-slate-900">
      <div className="hidden lg:block">
        <Sidebar
          allowed={allowed}
          roleLabel={roleLabel}
          user={user}
          active={menu}
          onChange={handleMenuChange}
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
      </div>

      {mobileOpen && (
        <dialog
          ref={drawer}
          aria-label="Menu utama"
          onCancel={() => setMobileOpen(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false)
          }}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[300px] max-w-[92vw] overflow-hidden bg-transparent p-0 backdrop:bg-slate-950/50"
        >
          <div className="relative h-full w-full animate-slide-right">
            <Sidebar
              allowed={allowed}
              roleLabel={roleLabel}
              user={user}
              active={menu}
              onChange={handleMenuChange}
              mobile
              collapsed={false}
              onToggle={() => setMobileOpen(false)}
            />
          </div>
        </dialog>
      )}

      <div
        className={cn(
          'min-h-screen transition-[margin] duration-300',
          collapsed ? 'lg:ml-[88px]' : 'lg:ml-[272px]',
        )}
      >
        <TopBar
          allowed={allowed}
          navigate={handleMenuChange}
          roleLabel={roleLabel}
          user={user}
          activeMenu={menu}
          onMenu={() => setMobileOpen(true)}
          onProfile={() => handleMenuChange('profile')}
          onLogout={logout}
        />
        <main className="mx-auto w-full max-w-[1480px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10">
          <div key={[user.id, menu, admin, ...permissions].join(':')} className="animate-page-in">
            <Suspense fallback={<PageLoader />}>{renderPage()}</Suspense>
          </div>
        </main>
      </div>

      <MobileNav
        permissions={permissions}
        user={user}
        active={menu}
        onChange={handleMenuChange}
        onMore={() => setMobileOpen(true)}
      />
    </div>
  )
}
