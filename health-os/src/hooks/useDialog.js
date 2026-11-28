import { useEffect, useRef } from 'react'

/** Dialog-Verhalten: Fokus hinein, Tab bleibt im Dialog, Esc schließt, Fokus kehrt zurück. Ref auf den Dialog-Container setzen. */
export function useDialog(onClose) {
  const ref = useRef(null)
  useEffect(() => {
    const prev = document.activeElement
    const el = ref.current
    el?.focus()
    const key = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab' || !el) return
      const f = [...el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null)
      if (!f.length) return e.preventDefault()
      const first = f[0], last = f.at(-1)
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); prev?.focus?.() }
  }, [onClose])
  return ref
}
