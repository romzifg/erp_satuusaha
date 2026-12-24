export async function ready() {
  if (!window.isSecureContext || !('serviceWorker' in navigator))
    throw Error('Gunakan HTTPS atau localhost dan browser yang mendukung PWA.')
  const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
  if (!registration.active) {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(Error('Persiapan offline belum selesai. Periksa jaringan dan build.')),
          15000,
        ),
      ),
    ])
  }
}
if (import.meta.env.PROD) void ready().catch(() => {})
