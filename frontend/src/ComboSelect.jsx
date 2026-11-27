import { Children, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './combo-select.css'

export default function ComboSelect({ id, name, value = '', onChange, children, className = '', optionLabels = {}, required = false, disabled = false, 'aria-label': ariaLabel }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const rootRef = useRef(null)
  const menuRef = useRef(null)
  const options = useMemo(() => Children.toArray(children).filter((child) => child?.type === 'option').map((child) => {
    const optionValue = String(child.props.value ?? child.props.children ?? '')
    return { value: optionValue, label: optionLabels[optionValue] ?? child.props.children, disabled: child.props.disabled }
  }), [children, optionLabels])
  const selected = options.find((option) => option.value === String(value)) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const placeMenu = () => {
      const rect = rootRef.current?.getBoundingClientRect()
      if (!rect) return
      const menuHeight = menuRef.current?.offsetHeight || Math.min(options.length, 6) * 38 + 12
      const width = Math.max(rect.width, 180)
      const above = window.innerHeight - rect.bottom < menuHeight + 10 && rect.top > menuHeight + 10
      setPosition({ top: above ? rect.top - menuHeight - 6 : rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)), width })
    }
    const closeOutside = (event) => { if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false) }
    const closeEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
    placeMenu()
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    window.addEventListener('resize', placeMenu)
    window.addEventListener('scroll', placeMenu, true)
    return () => { document.removeEventListener('mousedown', closeOutside); document.removeEventListener('keydown', closeEscape); window.removeEventListener('resize', placeMenu); window.removeEventListener('scroll', placeMenu, true) }
  }, [open, options.length])

  const choose = (option) => {
    if (option.disabled) return
    if (option.value !== String(value)) onChange?.({ target: { value: option.value } })
    setOpen(false)
  }
  const menu = open && position && <div ref={menuRef} className="combo-select-menu" role="listbox" aria-label={ariaLabel} style={{ position: 'fixed', top: position.top, left: position.left, width: position.width }}>
    {options.map((option, index) => <button key={`${option.value}-${index}`} type="button" role="option" aria-selected={option.value === String(value)} disabled={option.disabled} className={`combo-select-option${option.value === String(value) ? ' selected' : ''}`} onClick={() => choose(option)}>{option.label}</button>)}
  </div>

  return <div className={`combo-select${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`} ref={rootRef}>
    <select className="combo-select-native" name={name} value={value} required={required} disabled={disabled} aria-hidden="true" tabIndex={-1} onChange={onChange}>{children}</select>
    <button type="button" id={id} className="combo-select-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel} disabled={disabled} onClick={() => setOpen((current) => !current)}>
      <span>{selected?.label ?? 'Pilih'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    {menu && createPortal(menu, document.body)}
  </div>
}
