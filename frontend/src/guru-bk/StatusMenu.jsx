import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { reportStatusLabel } from '../utils.js'
import './status-menu.css'

export default function StatusMenu({ value, statuses, label, onChange }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState('')
  const [position, setPosition] = useState(null)
  const rootRef = useRef(null)
  const menuRef = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const placeMenu = () => {
      const rect = rootRef.current?.getBoundingClientRect()
      if (!rect) return
      const menuHeight = menuRef.current?.offsetHeight || statuses.length * 34 + 10
      const openAbove = window.innerHeight - rect.bottom < menuHeight + 12 && rect.top > menuHeight + 12
      const menuWidth = Math.max(rect.width, 160)
      setPosition({ top: openAbove ? rect.top - menuHeight - 6 : rect.bottom + 6, left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)), width: menuWidth })
    }
    const closeOutside = (event) => { if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false) }
    const closeEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
    placeMenu()
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    window.addEventListener('resize', placeMenu)
    window.addEventListener('scroll', placeMenu, true)
    return () => { document.removeEventListener('mousedown', closeOutside); document.removeEventListener('keydown', closeEscape); window.removeEventListener('resize', placeMenu); window.removeEventListener('scroll', placeMenu, true) }
  }, [open, statuses.length])
  const chooseStatus = async (status) => {
    if (saving) return
    if (status === value) { setOpen(false); return }
    setSaving(status)
    try {
      const saved = await onChange(status)
      if (saved !== false) setOpen(false)
    } finally { setSaving('') }
  }
  const optionsMenu = open && position && <div ref={menuRef} className="guru-status-options" role="listbox" aria-label={label} style={{ position: 'fixed', top: position.top, left: position.left, width: position.width }}>
    {statuses.map((status) => <button type="button" role="option" aria-selected={status === value} disabled={Boolean(saving)} className={`guru-status-option${status === value ? ' selected' : ''}`} key={status} onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); chooseStatus(status) }} onClick={(event) => { if (event.detail === 0) chooseStatus(status) }}>{saving === status ? 'Menyimpan...' : reportStatusLabel(status)}</button>)}
  </div>
  return <div className={`guru-status-menu${open ? ' is-open' : ''}`} ref={rootRef}>
    <button type="button" className="guru-status-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen((current) => !current)}>
      <span>{reportStatusLabel(value)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    {optionsMenu && createPortal(optionsMenu, document.body)}
  </div>
}
