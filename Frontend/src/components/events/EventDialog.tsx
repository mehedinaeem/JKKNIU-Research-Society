import { ReactNode, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import './scheduled-events.css'

export default function EventDialog({ title, onClose, children, registration = false }: { title: string; onClose: () => void; children: ReactNode; registration?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [closing, setClosing] = useState(false)
  const close = () => setClosing(true)
  useEffect(() => {
    const node = ref.current
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    node?.showModal()
    document.body.style.overflow = 'hidden'
    return () => { node?.close(); document.body.style.overflow = overflow; if (previous?.isConnected) previous.focus() }
  }, [])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClose, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180)
    return () => clearTimeout(timer)
  }, [closing, onClose])
  return createPortal(<dialog ref={ref} className={`se-dialog ${registration ? 'se-registration-dialog' : ''} ${closing ? 'se-closing' : ''}`} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <header className="se-dialog-header"><h2 id={titleId}>{title}</h2><button autoFocus onClick={close} aria-label="Close dialog"><X /></button></header>
    <div className="se-dialog-content">{children}</div>
  </dialog>, document.body)
}
