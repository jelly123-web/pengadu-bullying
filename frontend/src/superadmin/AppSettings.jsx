import { useEffect, useState } from 'react'
import { Field } from '../shared.jsx'
import ImageCropField from '../ImageCropField.jsx'
import './app-settings.css'

export default function AppSettings({ settings, onSave, onPreview }) {
  const [values, setValues] = useState({
    ...settings,
    app_name: settings.app_name || 'Ruang Aman — Ngadu Buli',
    logo_data_url: settings.logo_data_url || '',
    banner_image_data_url: settings.banner_image_data_url || '',
    background_color: settings.background_color || '#f7f9f7',
    primary_color: settings.primary_color || '#287a62',
    sidebar_color: settings.sidebar_color || '#ffffff',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (settings.banner_image_data_url !== undefined) {
      setValues((current) => ({ ...current, banner_image_data_url: settings.banner_image_data_url || '' }))
    }
  }, [settings.banner_image_data_url])

  const chooseLogo = (file) => {
    setError('')
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { setError('Ukuran logo maksimal 2 MB.'); return }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('Logo harus berformat PNG, JPG, atau WebP.'); return }
    const reader = new FileReader()
    reader.onload = () => setValues((current) => ({ ...current, logo_data_url: String(reader.result) }))
    reader.onerror = () => setError('Logo tidak dapat dibaca. Silakan pilih file lain.')
    reader.readAsDataURL(file)
  }

  const chooseBannerPhoto = (file) => {
    setError('')
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { setError('Ukuran foto banner maksimal 2 MB.'); return }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('Foto banner harus PNG, JPG, atau WebP.'); return }
    const reader = new FileReader()
    reader.onload = () => setValues((current) => ({ ...current, banner_image_data_url: String(reader.result) }))
    reader.onerror = () => setError('Foto tidak dapat dibaca. Silakan pilih file lain.')
    reader.readAsDataURL(file)
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const saved = await onSave(values)
    if (!saved) setError('Pengaturan belum berhasil disimpan. Periksa pesan di bagian atas halaman.')
    setBusy(false)
  }

  return <section className="page-section settings-page app-settings-page">
    <div className="settings-banner"><div><span className="settings-banner-eyebrow">KUSTOMISASI</span><h3>Pengaturan Aplikasi</h3><p>Atur identitas visual dan informasi layanan aplikasi.</p></div></div>
    <form className="panel settings-card" onSubmit={submit}>
      <h3 className="settings-section-title">Identitas aplikasi</h3>
      <div className="app-logo-editor settings-logo-area">
        <ImageCropField label="Pilih logo" value={values.logo_data_url} fallback="N" onChange={chooseLogo}/>
        <div><label className="subtle-button photo-picker">Pilih logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => chooseLogo(event.target.files?.[0])}/></label>{values.logo_data_url && <button type="button" className="row-open danger-action" onClick={() => setValues({ ...values, logo_data_url: '' })}>Hapus logo</button>}<small>PNG, JPG, WebP · Maksimal 2 MB</small></div>
      </div>
      <div className="settings-banner-photo-field">
        <Field label="Foto banner dashboard siswa">
          {values.banner_image_data_url && <img className="settings-banner-photo-preview" src={values.banner_image_data_url} alt="Pratinjau foto banner siswa"/>}
          <div className="settings-banner-photo-actions">
            <label className="subtle-button photo-picker">{values.banner_image_data_url ? 'Ganti foto banner' : 'Pilih foto banner'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => chooseBannerPhoto(event.target.files?.[0])}/></label>
            {values.banner_image_data_url && <button type="button" className="row-open danger-action" onClick={() => setValues((current) => ({ ...current, banner_image_data_url: '' }))}>Hapus foto</button>}
          </div>
          <small>Foto ini tampil untuk semua siswa. PNG, JPG, atau WebP Â· Maksimal 2 MB.</small>
        </Field>
      </div>
      <Field label="Nama aplikasi"><input required maxLength="120" value={values.app_name} onChange={(event) => setValues({ ...values, app_name: event.target.value })}/></Field>
      <Field label="Nama sekolah"><input required maxLength="120" value={values.school_name || ''} onChange={(event) => setValues({ ...values, school_name: event.target.value })}/></Field>
      <div className="settings-color-row">
        <Field label="Ubah warna sidebar saja"><span className="app-color-control settings-color-area"><input type="color" value={values.sidebar_color} onChange={(event) => { const sidebar_color = event.target.value; setValues((current) => ({ ...current, sidebar_color })); onPreview?.({ sidebar_color }) }}/><code className="settings-color-info">{values.sidebar_color}</code></span></Field>
        <Field label="Warna latar aplikasi"><span className="app-color-control settings-color-area"><input type="color" value={values.background_color} onChange={(event) => { const background_color = event.target.value; setValues((current) => ({ ...current, background_color })); onPreview?.({ background_color }) }}/><code className="settings-color-info">{values.background_color}</code></span></Field>
      </div>
      <div className="settings-service"><h3>Informasi layanan</h3></div>
      <div className="settings-grid">
        <Field label="Email Guru BK"><input required type="email" maxLength="180" value={values.bk_email || ''} onChange={(event) => setValues({ ...values, bk_email: event.target.value })}/></Field>
        <Field label="Jam layanan BK"><input required maxLength="120" value={values.bk_hours || ''} onChange={(event) => setValues({ ...values, bk_hours: event.target.value })}/></Field>
      </div>
      {error && <div className="login-error">{error}</div>}
      <div className="settings-form-footer"><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan pengaturan aplikasi'}</button></div>
    </form>
  </section>
}
