import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Field } from './shared.jsx'
import ComboSelect from './ComboSelect.jsx'

export default function StudentReportForm({ categories, classes, initialCategory = '', onClose, onSubmit }) {
  const availableCategories = categories.length ? categories : ['Fisik', 'Verbal', 'Sosial', 'Cyberbullying'].map((name) => ({ id: name, name }))
  const selectedCategory = availableCategories.find((item) => item.name.trim().toLocaleLowerCase('id-ID') === initialCategory.trim().toLocaleLowerCase('id-ID'))?.name || ''
  const [values, setValues] = useState({ category: selectedCategory, incidentDate: '', incidentTime: '', location: '', victimName: '', victimClass: '', reportedPerson: '', description: '', isAnonymous: false })
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [evidencePreview, setEvidencePreview] = useState('')
  const [cropZoom, setCropZoom] = useState(1)
  const [draftCropZoom, setDraftCropZoom] = useState(1)
  const [cropOpen, setCropOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const chooseEvidence = (file) => {
    setFormError('')
    if (evidencePreview) URL.revokeObjectURL(evidencePreview)
    if (file && file.size > 5 * 1024 * 1024) { setEvidenceFile(null); setEvidencePreview(''); setFormError('Ukuran lampiran maksimal 5 MB.'); return }
    if (file && !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setEvidenceFile(null); setEvidencePreview(''); setFormError('Lampiran harus PDF, JPG, PNG, atau WebP.'); return }
    setEvidenceFile(file)
    setEvidencePreview(file?.type.startsWith('image/') ? URL.createObjectURL(file) : '')
    setCropZoom(1); setDraftCropZoom(1); setCropOpen(Boolean(file?.type.startsWith('image/')))
  }

  const removeEvidence = () => {
    if (evidencePreview) URL.revokeObjectURL(evidencePreview)
    setEvidenceFile(null); setEvidencePreview(''); setCropZoom(1)
    const input = document.querySelector('.report-compose-modal input[type=file]')
    if (input) input.value = ''
  }

  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setFormError('')
    try {
      let evidence
      if (evidenceFile) {
        let fileToSend = evidenceFile
        if (evidenceFile.type.startsWith('image/')) {
          const image = new Image(); image.src = evidencePreview
          await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
          const side = Math.min(image.naturalWidth, image.naturalHeight) / cropZoom
          const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512
          canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512)
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .9))
          fileToSend = new File([blob], evidenceFile.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
        }
        const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(fileToSend) })
        evidence = { name: fileToSend.name, type: fileToSend.type, data: String(dataUrl).split(',')[1] }
      }
      const ok = await onSubmit({ ...values, title: `${values.category} - ${values.victimName}`.slice(0, 140), evidence })
      if (ok) onClose()
      else setFormError('Pengaduan belum berhasil dikirim. Periksa koneksi lalu coba lagi.')
    } catch { setFormError('Lampiran tidak dapat dibaca. Coba pilih file lain.') }
    finally { setBusy(false) }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal-card report-compose-modal"><div className="modal-head"><div><div className="eyebrow">FORMULIR PENGADUAN</div><h2>Buat Pengaduan</h2><p>Isi informasi kejadian agar Guru BK dapat membantu.</p></div><button type="button" className="close-button" aria-label="Tutup formulir" onClick={onClose}>&times;</button></div><form onSubmit={submit}><div className="form-grid"><Field label="Kategori bullying"><ComboSelect required value={values.category} onChange={(event) => setValues({ ...values, category: event.target.value })}><option value="">Pilih kategori</option>{availableCategories.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</ComboSelect></Field><Field label="Tanggal kejadian"><input required type="date" value={values.incidentDate} onChange={(event) => setValues({ ...values, incidentDate: event.target.value })}/></Field><Field label="Nama korban"><input required maxLength="180" placeholder="Nama siswa yang menjadi korban" value={values.victimName} onChange={(event) => setValues({ ...values, victimName: event.target.value })}/></Field><Field label="Kelas korban"><ComboSelect required value={values.victimClass} onChange={(event) => setValues({ ...values, victimClass: event.target.value })}><option value="">Pilih kelas</option>{classes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</ComboSelect></Field><Field label="Nama pelaku (jika diketahui)"><input maxLength="180" placeholder="Boleh dikosongkan jika tidak diketahui" value={values.reportedPerson} onChange={(event) => setValues({ ...values, reportedPerson: event.target.value })}/></Field><Field label="Lokasi kejadian"><input required maxLength="140" placeholder="Contoh: Koridor lantai 2" value={values.location} onChange={(event) => setValues({ ...values, location: event.target.value })}/></Field></div><Field label="Kronologi"><textarea required rows="5" maxLength="5000" placeholder="Ceritakan kejadian secara lengkap..." value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })}/></Field><Field label="Bukti foto atau dokumen (opsional, maks. 5 MB)"><input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(event) => chooseEvidence(event.target.files?.[0] || null)}/>{evidenceFile && (evidencePreview ? <div className="evidence-preview-wrap"><div className="evidence-thumb"><button type="button" className="evidence-thumb-open" aria-label="Edit crop foto" onClick={() => { setDraftCropZoom(cropZoom); setCropOpen(true) }}><img src={evidencePreview} alt="Pratinjau foto bukti" style={{ transform: `scale(${cropZoom})` }}/></button><button type="button" aria-label="Hapus foto" onClick={removeEvidence}>×</button></div><span className="evidence-file-name">{evidenceFile.name}</span></div> : <div className="evidence-document">{evidenceFile.name}<button type="button" onClick={removeEvidence}>×</button></div>)}</Field>{formError && <div className="login-error">{formError}</div>}<div className="modal-actions"><button type="button" className="subtle-button" onClick={onClose}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Pengaduan'} <span>&rarr;</span></button></div></form></section>{cropOpen && createPortal(<div className="evidence-crop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCropOpen(false)}><section className="evidence-crop-modal" role="dialog" aria-modal="true" aria-label="Edit crop foto"><h3>Atur crop foto</h3><div className="evidence-crop-large"><img src={evidencePreview} alt="Crop foto bukti" style={{ transform: `scale(${draftCropZoom})` }}/></div><label>Perbesar foto <input type="range" min="1" max="2.5" step="0.05" value={draftCropZoom} onChange={(event) => setDraftCropZoom(Number(event.target.value))}/></label><div className="evidence-crop-actions"><button type="button" onClick={() => setCropOpen(false)}>Batal</button><button type="button" onClick={() => { setCropZoom(draftCropZoom); setCropOpen(false) }}>Simpan crop</button></div></section></div>, document.body)}</div>
}

