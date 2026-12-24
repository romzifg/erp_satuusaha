export function fmtClock(iso: string | null) {
    if (!iso) return '—'
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

export function fmtDuration(minutes: number | null) {
    if (!minutes) return '—'
    return `${Math.floor(minutes / 60)}j ${minutes % 60}m`
}

export function getInitials(name: string) {
    return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}