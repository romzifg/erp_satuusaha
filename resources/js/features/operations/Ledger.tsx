import { useState } from 'react'
import { Btn } from '@/components/ui'
import { money } from '../business/shared'
import { Card, Line, List, date, today, type Tools } from './common'
interface Data {
  categories: string[]
  capital: Record<string, string>
  accounts: Record<string, string>
  opening: Record<string, number>
  closing: Record<string, number>
  journal: { title: string; day: string; amount: number; debit: number; credit: number }[]
  flow: { in: number; out: number }
  budget: { category: string; amount: number; actual: number }[]
  assets: number
  equity: number
  liability: number
  earnings: number
}
export function Ledger({ period, tab, data: d, open }: Tools & { data: Data }) {
  const [account, setAccount] = useState('100')
  const accounts = Object.entries(d.capital)
  const names = (key: number) => key + ' · ' + d.accounts[key]
  const warning = (
    <p className="notice">
      Ringkasan internal berbasis pembayaran. POS tunai masuk kas, QRIS dan transfer masuk bank. Catatan lain
      masuk atau keluar kas. Input saldo awal dan mutasi persediaan secara manual. Tagihan terbuka belum masuk
      neraca.
    </p>
  )
  if (tab === 'Anggaran')
    return (
      <>
        <Btn
          onClick={() =>
            open({
              label: 'Atur anggaran',
              path: 'budgets',
              values: { period },
              categories: d.categories,
              note:
                'Periode ' +
                period +
                '. Pilih kategori yang tersedia atau masukkan nama baru. Menyimpan kategori yang sama akan mengganti batas periode ini.',
              fields: [
                ['category', 'Kategori beban', 'text'],
                ['amount', 'Batas (Rp)', 'number'],
              ],
            })
          }
        >
          Atur anggaran
        </Btn>
        <List>
          {d.budget.map((b) => (
            <Card
              key={b.category}
              title={b.category}
              badge={
                !b.amount ? 'Belum diatur' : b.actual > b.amount ? 'Melebihi anggaran' : 'Dalam anggaran'
              }
            >
              <Line label="Anggaran" value={money(b.amount)} />
              <Line label="Realisasi" value={money(b.actual)} />
              {!!b.amount && (
                <progress className="w-full accent-indigo-600" max={b.amount} value={b.actual} />
              )}
            </Card>
          ))}
        </List>
      </>
    )
  if (tab === 'Neraca')
    return (
      <>
        {warning}
        <div className="grid gap-3 md:grid-cols-2">
          <Card title="Aset">
            {[100, 110, 120, 130].map((id) => (
              <Line key={id} label={names(id)} value={money(d.closing[id])} />
            ))}
            <Line label="Total aset" value={money(d.assets)} />
          </Card>
          <Card title="Kewajiban & ekuitas">
            <Line label="Pinjaman" value={money(d.liability)} />
            <Line label="Modal" value={money(d.equity)} />
            <Line label="Laba kumulatif" value={money(d.earnings)} />
            <Line label="Total" value={money(d.equity + d.liability + d.earnings)} />
          </Card>
        </div>
      </>
    )
  if (tab === 'Ringkasan')
    return (
      <>
        {warning}
        <Card title="Arus kas & bank" detail={period}>
          <Line label="Saldo awal" value={money(d.opening[100] + d.opening[110])} />
          <Line label="Masuk" value={money(d.flow.in)} />
          <Line label="Keluar" value={money(d.flow.out)} />
          <Line label="Saldo akhir" value={money(d.closing[100] + d.closing[110])} />
        </Card>
        <Card title="Daftar akun" detail="Saldo kumulatif, debit positif dan kredit negatif">
          {Object.entries(d.accounts).map(([id, title]) => (
            <Line key={id} label={id + ' · ' + title} value={money(d.closing[id])} />
          ))}
        </Card>
      </>
    )
  const book = tab === 'Buku Besar'
  const items = d.journal.filter((j) => !book || [j.debit, j.credit].includes(Number(account)))
  return (
    <>
      {book ? (
        <Card title="Akun">
          <select aria-label="Akun" value={account} onChange={(e) => setAccount(e.target.value)}>
            {Object.keys(d.accounts).map((key) => (
              <option key={key} value={key}>
                {names(Number(key))}
              </option>
            ))}
          </select>
          <Line label="Saldo awal" value={money(d.opening[account])} />
          <Line label="Saldo akhir" value={money(d.closing[account])} />
        </Card>
      ) : (
        <>
          <Btn
            onClick={() =>
              open({
                label: 'Jurnal penyesuaian',
                path: 'journals',
                note: 'Untuk saldo awal, transfer kas/bank dan transaksi neraca. Gunakan jurnal kebalikan untuk koreksi.',
                fields: [
                  ['day', 'Tanggal', 'date', today()],
                  ['title', 'Uraian', 'text'],
                  ['debit', 'Debit', accounts],
                  ['credit', 'Kredit', accounts],
                  ['amount', 'Jumlah (Rp)', 'number'],
                ],
              })
            }
          >
            Jurnal penyesuaian
          </Btn>
          <p className="notice">
            POS dikelompokkan per hari dan metode bayar. Catatan lainnya dikelompokkan per hari dan kategori.
          </p>
        </>
      )}
      <List>
        {items.map((j, i) => (
          <Card key={i} title={j.title} detail={date(j.day)} badge={money(j.amount)}>
            <Line label="Debit" value={names(j.debit)} />
            <Line label="Kredit" value={names(j.credit)} />
          </Card>
        ))}
      </List>
    </>
  )
}
