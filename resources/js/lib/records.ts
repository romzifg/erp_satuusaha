export async function allPages<T>(
  fetch: (page: number) => Promise<{ data: T[]; meta: { totalPages: number } }>,
) {
  const first = await fetch(1)
  const rows = [...first.data]
  for (let page = 2; page <= first.meta.totalPages; page++) {
    rows.push(...(await fetch(page)).data)
  }
  return rows
}

export type Cells = (string | number | null | undefined)[]
export function downloadCsv(name: string, rows: Cells[]) {
  const encode = (value: Cells[number]) => {
    const text = String(value ?? '').replace(/[\r\n]+/g, ' ')
    const prefix = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" : ''
    return '"' + prefix + text.replace(/"/g, '""') + '"'
  }
  const csv = rows.map((row) => row.map(encode).join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
