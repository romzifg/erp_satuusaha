export function showDialog(dialog: HTMLDialogElement) {
  const trigger = document.activeElement
  const overflow = document.body.style.overflow
  function cycle(event: KeyboardEvent) {
    if (event.key !== 'Tab') return
    const controls = Array.from(
      dialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]'),
    ).filter((el) => !el.matches(':disabled') && el.tabIndex >= 0 && el.getClientRects().length)
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (!first || !last) return
    if (document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    }
  }
  dialog.showModal()
  dialog.addEventListener('keydown', cycle)
  document.body.style.overflow = 'hidden'
  return () => {
    dialog.removeEventListener('keydown', cycle)
    dialog.close()
    document.body.style.overflow = overflow
    queueMicrotask(() => {
      if (trigger instanceof HTMLElement && trigger.isConnected && document.activeElement === document.body) {
        trigger.focus({ preventScroll: true })
      }
    })
  }
}
