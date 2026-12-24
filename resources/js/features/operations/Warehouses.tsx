import { useState } from 'react'
import { Btn } from '@/components/ui'
import { Card, List, Line, token, type Tools, type Choice } from './common'
type Data = {
  warehouses: { id: number; name: string }[]
  materials: { id: number; name: string; unit: string; stock: string }[]
  stock: { warehouse: number; material: number; qty: string }[]
  moves: {
    id: number
    source: number
    destination: number
    operator: string
    note: string
    material: number
    qty: string
    created: string
  }[]
}
export function Warehouses({ data, tab, open }: Tools & { data: Data }) {
  const [filter, setFilter] = useState('')
  const places: Choice[] = data.warehouses.map((w) => [w.id, w.name])
  const name = (id: number) => data.warehouses.find((w) => w.id === id)?.name
  if (tab === 'Riwayat')
    return (
      <>
        <p className="notice">100 transfer terakhir</p>
        <List>
          {data.moves.map((m) => {
            const item = data.materials.find((i) => i.id === m.material)
            return (
              <Card
                key={m.id}
                title={'#' + m.id + ' · ' + item?.name}
                detail={m.created + ' WIB · ' + m.operator}
                badge={Number(m.qty).toLocaleString('id-ID') + ' ' + item?.unit}
              >
                <b>
                  {name(m.source)} → {name(m.destination)}
                </b>
                <p>{m.note}</p>
              </Card>
            )
          })}
        </List>
      </>
    )
  return (
    <>
      <Btn
        onClick={() =>
          open({
            label: 'Tambah gudang',
            path: 'warehouses',
            fields: [['name', 'Nama gudang', 'text']],
          })
        }
      >
        Tambah gudang
      </Btn>
      {places.length < 2 && (
        <p className="notice">Tambahkan gudang kedua untuk mengaktifkan transfer stok.</p>
      )}
      <label className="block font-semibold">
        Cari bahan
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      {filter && (
        <Btn variant="secondary" onClick={() => setFilter('')}>
          Hapus Pencarian
        </Btn>
      )}
      <List filtered={!!filter}>
        {data.materials
          .filter((m) => m.name.toLowerCase().includes(filter.toLowerCase()))
          .map((m) => {
            const balance = (id: number) =>
              Number(
                id === 1
                  ? m.stock
                  : (data.stock.find((b) => b.material === m.id && b.warehouse === id)?.qty ?? 0),
              )
            const total = data.warehouses.reduce((a, w) => a + balance(w.id), 0)
            return (
              <Card key={m.id} title={m.name} badge={total.toLocaleString('id-ID') + ' ' + m.unit}>
                {data.warehouses.map((w) => (
                  <Line
                    key={w.id}
                    label={w.name}
                    value={balance(w.id).toLocaleString('id-ID') + ' ' + m.unit}
                  />
                ))}
                {!total && <p className="notice">Belum ada stok yang bisa ditransfer.</p>}
                <Btn
                  variant="outline"
                  disabled={!total || places.length < 2}
                  onClick={() =>
                    open({
                      label: 'Transfer ' + m.name,
                      path: 'transfers',
                      values: { material: m.id, token: token() },
                      fields: [
                        ['source', 'Dari gudang', places.filter(([id]) => balance(Number(id)) > 0)],
                        ['destination', 'Ke gudang', places],
                        ['qty', 'Jumlah (' + m.unit + ')', 'number'],
                        ['note', 'Keterangan', 'text'],
                      ],
                    })
                  }
                >
                  Transfer stok
                </Btn>
              </Card>
            )
          })}
      </List>
    </>
  )
}
