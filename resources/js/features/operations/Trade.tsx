import { useState } from 'react'
import { Btn } from '@/components/ui'
import { money } from '../business/shared'
import {
  token,
  Card,
  List,
  ListSearch,
  Line,
  Print,
  date,
  today,
  type Choice,
  type Field,
  type Tools,
} from './common'

type Contact = { id: number; kind: string; name: string; email: string; phone: string }
type Deal = { id: number; contact_id: number; title: string; amount: number; due: string; status: string }
type Doc = Deal & { code: string; kind: string; paid: number; day: string }
type Payment = { id: number; day: string; document: number; amount: number }
type Data = { contacts: Contact[]; deals: Deal[]; documents: Doc[]; payments: Payment[] }

export function Trade({ data, area, tab, open }: Tools & { data: Data }) {
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const name = (id: number) => data.contacts.find((c) => c.id === id)?.name ?? ''
  const amount: Field = ['amount', 'Nominal (Rp)', 'number']
  const day: Field = ['day', 'Tanggal', 'date', today()]
  const title: Field = ['title', 'Uraian', 'text']
  const due: Field = ['due', 'Jatuh tempo', 'date']
  const contact = (clients = false): Field => [
    'contact_id',
    'Kontak',
    data.contacts
      .filter((c) => !clients || c.kind === 'Pelanggan')
      .map((c) => [c.id, c.name + ' · ' + c.kind + ' · ' + (c.phone || c.email || '#' + c.id)]),
  ]
  const addContact = () =>
    open({
      label: 'Tambah kontak',
      path: 'contacts',
      fields: [
        [
          'kind',
          'Jenis',
          [
            ['Pelanggan', 'Pelanggan'],
            ['Pemasok', 'Pemasok'],
          ],
        ],
        ['name', 'Nama', 'text'],
        ['phone', 'Telepon', 'tel'],
        ['email', 'Email (opsional)', 'email', '', true],
      ],
    })
  const searchBox = <ListSearch label="Cari nama atau telepon kontak" value={search} change={setSearch} />
  if (tab === 'Kontak')
    return (
      <>
        <Btn onClick={addContact}>Tambah kontak</Btn>
        {searchBox}
        <List filtered={!!search}>
          {data.contacts
            .filter((c) => (c.name + ' ' + c.phone).toLowerCase().includes(search.toLowerCase()))
            .map((c) => (
              <Card key={c.id} title={c.name} badge={c.kind} detail={c.phone}>
                <p>{c.email}</p>
              </Card>
            ))}
        </List>
      </>
    )
  if (area === 'crm') {
    const stages = ['Prospek', 'Penawaran', 'Negosiasi', 'Berhasil', 'Gagal']
    const options: Choice[] = stages.map((v) => [v, v])
    return (
      <>
        {!data.contacts.some((c) => c.kind === 'Pelanggan') && (
          <p className="notice">Tambahkan kontak berjenis Pelanggan untuk membuat peluang.</p>
        )}
        <div className="actions">
          <Btn
            disabled={!data.contacts.some((c) => c.kind === 'Pelanggan')}
            onClick={() =>
              open({
                label: 'Peluang baru',
                path: 'deals',
                fields: [contact(true), title, amount, ['due', 'Tindak lanjut', 'date']],
              })
            }
          >
            Peluang baru
          </Btn>
          <Btn variant="secondary" onClick={addContact}>
            Tambah kontak
          </Btn>
        </div>
        <div className="actions">
          {['', ...stages].map((v) => (
            <Btn key={v} variant={filter === v ? 'primary' : 'secondary'} onClick={() => setFilter(v)}>
              {v || 'Semua'} · {data.deals.filter((d) => !v || d.status === v).length}
            </Btn>
          ))}
        </div>
        <List>
          {data.deals
            .filter((d) => !filter || d.status === filter)
            .map((d) => (
              <Card key={d.id} title={d.title} detail={name(d.contact_id)} badge={d.status}>
                <Line label="Nilai" value={money(d.amount)} />
                <Line label="Tindak lanjut" value={date(d.due)} />
                <Btn
                  variant="secondary"
                  onClick={() =>
                    open({
                      label: 'Ubah tahap',
                      path: 'deals/' + d.id,
                      fields: [['status', 'Tahap penjualan', options, d.status]],
                      note: 'Peluang berhasil dapat dibuatkan invoice di menu Invoice & tagihan.',
                    })
                  }
                >
                  Ubah tahap
                </Btn>
              </Card>
            ))}
        </List>
      </>
    )
  }
  if (tab === 'Pembayaran')
    return (
      <List>
        {data.payments.map((p) => {
          const doc = data.documents.find((d) => d.id === p.document)!
          return (
            <Card
              key={p.id}
              title={doc.code + ' · ' + name(doc.contact_id)}
              detail={'#' + p.id + ' · ' + date(p.day)}
              badge={doc.kind === 'Utang' ? 'Keluar' : 'Masuk'}
            >
              <b>{money(p.amount)}</b>
            </Card>
          )
        })}
      </List>
    )
  const base: Field[] = [['code', 'Nomor dokumen', 'text'], day, due]
  const balance = (type: string) =>
    data.documents.reduce((a, d) => (d.kind === type ? a + d.amount - d.paid : a), 0)
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {['Piutang', 'Utang'].map((k) => (
          <Card key={k} title={k + ' tersisa'}>
            <b className="text-xl text-indigo-700">{money(balance(k))}</b>
          </Card>
        ))}
      </div>
      <div className="actions">
        <Btn
          disabled={!data.contacts.length}
          onClick={() =>
            open({
              label: 'Buat tagihan',
              path: 'documents',
              fields: [contact(), title, amount, ...base],
              note: 'Pelanggan menghasilkan piutang. Pemasok menghasilkan utang. Gunakan hanya untuk transaksi di luar POS.',
            })
          }
        >
          Buat tagihan
        </Btn>
        {!!data.deals.length && (
          <Btn
            variant="outline"
            onClick={() =>
              open({
                label: 'Invoice dari CRM',
                path: 'documents',
                fields: [
                  [
                    'deal_id',
                    'Peluang berhasil',
                    data.deals.map((d) => [
                      d.id,
                      d.title + ' · ' + name(d.contact_id) + ' · ' + money(d.amount),
                    ]),
                  ],
                  ...base,
                ],
              })
            }
          >
            Invoice dari CRM
          </Btn>
        )}
        <Btn variant="secondary" onClick={addContact}>
          Tambah kontak
        </Btn>
      </div>
      {!data.contacts.length && (
        <p className="notice">Tambahkan pelanggan atau pemasok sebelum membuat tagihan.</p>
      )}
      <p className="notice">
        Tagihan dicatat ke laba rugi saat pembayaran. Gunakan tagihan pemasok untuk beban operasional, bukan
        pembelian persediaan.
      </p>
      <ListSearch label="Cari nomor tagihan, kontak atau uraian" value={search} change={setSearch} />
      <List filtered={!!search}>
        {data.documents
          .filter((d) =>
            [d.code, name(d.contact_id), d.title]
              .join(' ')
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
          )
          .map((d) => {
            const left = d.amount - d.paid
            const label = d.kind === 'Utang' ? 'Tagihan pemasok' : 'Invoice'
            const lines = (
              <>
                <Line label="Kontak" value={name(d.contact_id)} />
                <Line label="Uraian" value={d.title} />
                <Line label="Tanggal" value={date(d.day)} />
                <Line label="Jatuh tempo" value={date(d.due)} />
                <Line label="Total" value={money(d.amount)} />
                <Line label="Dibayar" value={money(d.paid)} />
                <Line label="Sisa" value={money(left)} />
              </>
            )
            return (
              <Card
                key={d.id}
                title={label + ' · ' + d.code}
                badge={!left ? 'Lunas' : d.due < today() ? 'Lewat tempo' : d.paid ? 'Sebagian' : 'Terbuka'}
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>Sisa {money(left)}</strong>
                  <span>Tempo {date(d.due)}</span>
                </div>
                <details>
                  <summary className="cursor-pointer py-3 font-semibold text-indigo-700">
                    Rincian tagihan
                  </summary>
                  {lines}
                </details>
                <div className="actions">
                  {left > 0 && (
                    <Btn
                      onClick={() =>
                        open({
                          label: 'Catat pembayaran',
                          path: 'documents/' + d.id + '/pay',
                          values: { token: token() },
                          fields: [day, ['amount', 'Nominal (Rp)', 'number', left]],
                          note:
                            d.code +
                            ' · ' +
                            name(d.contact_id) +
                            '. Catat hanya dana yang sudah ' +
                            (d.kind === 'Utang' ? 'dibayarkan.' : 'diterima.'),
                        })
                      }
                    >
                      Catat pembayaran
                    </Btn>
                  )}
                  <Print title={label + ' · ' + d.code}>{lines}</Print>
                </div>
              </Card>
            )
          })}
      </List>
    </>
  )
}
