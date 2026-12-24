import { Inventory } from './Inventory'
import { Register } from './Register'
import { Settings } from './Receipt'
import { Accounting } from './Accounting'
import './business.css'

export default function Business({
  page,
  permissions,
  admin,
  navigate,
}: {
  permissions: string[]
  page: string
  admin: boolean
  navigate: (id: string) => void
}) {
  return (
    <div className="business space-y-4 text-sm">
      <h1 className="text-xl font-bold sm:sr-only">
        {
          {
            pos: 'Kasir',
            inventory: 'Stok & Produk',
            settings: 'Format Struk',
            accounting: 'Laba Rugi & Catatan',
          }[page]
        }
      </h1>
      {page === 'pos' ? (
        <Register admin={permissions.includes('inventory')} navigate={navigate} />
      ) : page === 'inventory' ? (
        <Inventory />
      ) : page === 'settings' ? (
        <Settings openAccess={admin ? () => navigate('access') : undefined} />
      ) : (
        <Accounting canPost={permissions.includes('entries')} />
      )}
    </div>
  )
}
