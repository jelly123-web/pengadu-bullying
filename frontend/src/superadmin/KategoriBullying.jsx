import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Field } from '../shared.jsx'
import './kategori-bullying.css'

const CATEGORY_IMAGE_ASPECT = 2.16

export default function KategoriBullying({ categories, onCreate, onEdit, onDelete }) {
  const blank = { name: '', description: '', image_data_url: '' }
  const [form, setForm] = useState(false); const [editing, setEditing] = useState(null); const [values, setValues] = useState(blank)
  const [cropOpen, setCropOpen] = useState(false); const [cropSource, setCropSource] = useState(''); const [cropZoom, setCropZoom] = useState(1)
  const [cropPan, setCropPan] = useState({ x: 0, y: 0 }); const cropFrameRef = useRef(null); const cropImageRef = useRef(null); const dragRef = useRef(null)
  const submit = async (event) => { event.preventDefault(); if (!values.image_data_url) return; const ok = editing ? await onEdit(editing, values) : await onCreate(values); if (ok) { setForm(false); setEditing(null); setValues(blank) } }
  const edit = (item) => { setEditing(item); setValues({ name: item.name, description: item.description || '', image_data_url: item.image_data_url || '' }); setForm(true) }
  const chooseImage = (file) => {
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return window.alert('Ukuran foto maksimal 2 MB.')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return window.alert('Foto harus PNG, JPG, atau WebP.')
    const reader = new FileReader()
    reader.onload = () => { const imageData = String(reader.result); setValues((current) => ({ ...current, image_data_url: imageData })); setCropSource(imageData); setCropZoom(1); setCropPan({ x: 0, y: 0 }); setCropOpen(true) }
    reader.onerror = () => window.alert('Foto tidak dapat dibaca. Silakan pilih file lain.')
    reader.readAsDataURL(file)
  }
  const openCrop = () => { setCropSource(values.image_data_url); setCropZoom(1); setCropPan({ x: 0, y: 0 }); setCropOpen(true) }
  const cropImageSize = () => {
    const frameWidth = cropFrameRef.current?.clientWidth || 420
    const frameHeight = cropFrameRef.current?.clientHeight || frameWidth / CATEGORY_IMAGE_ASPECT
    const naturalWidth = cropImageRef.current?.naturalWidth || frameWidth
    const naturalHeight = cropImageRef.current?.naturalHeight || frameHeight
    const scale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight)
    return { width: naturalWidth * scale, height: naturalHeight * scale }
  }
  const cropBounds = () => {
    const frameWidth = cropFrameRef.current?.clientWidth || 420
    const frameHeight = cropFrameRef.current?.clientHeight || frameWidth / CATEGORY_IMAGE_ASPECT
    const size = cropImageSize()
    return { x: Math.max(0, (size.width * cropZoom - frameWidth) / 2), y: Math.max(0, (size.height * cropZoom - frameHeight) / 2) }
  }
  const saveCrop = async () => {
    const image = new Image(); image.src = cropSource
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
    const baseWidth = Math.min(image.naturalWidth, image.naturalHeight * CATEGORY_IMAGE_ASPECT)
    const baseHeight = baseWidth / CATEGORY_IMAGE_ASPECT
    const sourceWidth = baseWidth / cropZoom
    const sourceHeight = baseHeight / cropZoom
    const sourceX = Math.max(0, Math.min(image.naturalWidth - sourceWidth, (image.naturalWidth - sourceWidth) / 2 - cropPan.x * (image.naturalWidth - sourceWidth) / 2))
    const sourceY = Math.max(0, Math.min(image.naturalHeight - sourceHeight, (image.naturalHeight - sourceHeight) / 2 - cropPan.y * (image.naturalHeight - sourceHeight) / 2))
    const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = Math.round(1200 / CATEGORY_IMAGE_ASPECT)
    canvas.getContext('2d').drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height)
    setValues((current) => ({ ...current, image_data_url: canvas.toDataURL('image/jpeg', .9) }))
    setCropOpen(false)
  }
  const modal = form && createPortal(<div className="kategori-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setForm(false)}><section className="modal-card kategori-modal-card" role="dialog" aria-modal="true" aria-labelledby="category-modal-title"><div className="modal-head"><div><div className="eyebrow">KATEGORI LAPORAN</div><h2 id="category-modal-title">{editing ? 'Edit kategori' : 'Tambah kategori'}</h2><p>Atur kategori dan fotonya untuk kartu yang tampil kepada siswa.</p></div><button type="button" className="close-button" aria-label="Tutup popup" onClick={() => setForm(false)}>&times;</button></div><form onSubmit={submit}><Field label="Nama kategori"><input required maxLength="80" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })}/></Field><Field label="Contoh tindakan"><textarea rows="3" maxLength="300" value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })}/></Field><Field label="Foto kategori (wajib)"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => chooseImage(e.target.files?.[0])}/>{values.image_data_url && <><button type="button" className="category-crop-preview" onClick={openCrop} aria-label="Klik untuk edit crop foto kategori"><img className="category-photo-preview" src={values.image_data_url} alt="Pratinjau foto kategori"/><span>Edit crop</span></button><small>Klik foto untuk mengatur crop.</small></>}<small>PNG, JPG, atau WebP · Maksimal 2 MB.</small></Field><div className="modal-actions"><button type="button" className="subtle-button" onClick={() => setForm(false)}>Batal</button><button className="primary-button" disabled={!values.image_data_url}>{editing ? 'Simpan perubahan' : 'Simpan kategori'}</button></div></form></section></div>, document.body)
  const cropModal = cropOpen && createPortal(<div className="kategori-crop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCropOpen(false)}><section className="kategori-crop-card" role="dialog" aria-modal="true" aria-label="Edit crop foto kategori"><h3>Atur crop foto</h3><div ref={cropFrameRef} className="kategori-crop-window" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { x: event.clientX, y: event.clientY, pan: cropPan } }} onPointerMove={(event) => { if (!dragRef.current) return; const bounds = cropBounds(); setCropPan({ x: bounds.x ? Math.max(-1, Math.min(1, dragRef.current.pan.x + (event.clientX - dragRef.current.x) / bounds.x)) : 0, y: bounds.y ? Math.max(-1, Math.min(1, dragRef.current.pan.y + (event.clientY - dragRef.current.y) / bounds.y)) : 0 }) }} onPointerUp={() => { dragRef.current = null }} onPointerCancel={() => { dragRef.current = null }}><img ref={cropImageRef} src={cropSource} alt="Pratinjau crop foto kategori" draggable="false" onLoad={() => setCropPan((current) => ({ ...current }))} style={{ width: `${cropImageSize().width}px`, height: `${cropImageSize().height}px`, transform: `translate(${cropPan.x * cropBounds().x}px, ${cropPan.y * cropBounds().y}px) scale(${cropZoom})` }}/></div><small className="kategori-crop-hint">Geser foto untuk mengatur posisinya.</small><label>Perbesar foto<input type="range" min="1" max="2.5" step="0.05" value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))}/></label><div className="kategori-crop-actions"><button type="button" onClick={() => setCropOpen(false)}>Batal</button><button type="button" onClick={saveCrop}>Simpan crop</button></div></section></div>, document.body)
  return <section className="page-section kategori-bullying-page"><div className="page-title-row"><div><div className="eyebrow">KATEGORI LAPORAN</div><h1>Kategori Bullying</h1><p>Kelola kategori aktif yang dapat dipilih saat siswa membuat laporan.</p></div><button className="primary-button" onClick={() => { setForm(!form); setEditing(null); setValues(blank) }}>{form ? 'Tutup formulir' : <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Tambah kategori</>}</button></div>
    {modal}{cropModal}
    <div className="category-admin-list">{categories.length ? categories.map((item) => <article className="panel category-admin-card" key={item.id}>{item.image_data_url ? <img className="category-admin-photo" src={item.image_data_url} alt={`Foto kategori ${item.name}`} loading="lazy"/> : <div className="category-admin-photo-placeholder">Foto belum tersedia</div>}<div className="category-admin-copy"><div className="announcement-card-heading"><h3>{item.name}</h3><span className={item.active ? 'announcement-state is-active' : 'announcement-state is-inactive'}>{item.active ? 'Aktif' : 'Nonaktif'}</span></div><p>{item.description || 'Belum ada keterangan.'}</p></div><div className="announcement-actions"><button className="row-open" onClick={() => edit(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z"/></svg>Edit</button><button className="row-open" onClick={() => onEdit(item, { active: !item.active })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.4-3"/></svg>{item.active ? 'Nonaktifkan' : 'Aktifkan'}</button><button className="row-open danger-action" onClick={() => onDelete(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg>Hapus</button></div></article>) : <div className="panel empty-state"><b>Belum ada kategori</b></div>}</div>
  </section>
}
