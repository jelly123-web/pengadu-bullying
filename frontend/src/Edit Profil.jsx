import { useState } from 'react'
import { Field } from './shared.jsx'
import ImageCropField from './ImageCropField.jsx'
import './edit-profil.css'

export default function EditProfil({ user, onSave, onChangePassword }) {
  const [profile, setProfile] = useState({ name: user.name, email: user.email })
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(user.avatarUrl || '')
  const [clearPhoto, setClearPhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [profileBusy, setProfileBusy] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)

  const choosePhoto = (file) => {
    setPhotoError('')
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { setPhotoFile(null); setPhotoError('Ukuran foto maksimal 2 MB.'); return }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setPhotoFile(null); setPhotoError('Foto harus JPG, PNG, atau WebP.'); return }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    setClearPhoto(false)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileBusy(true)
    setPhotoError('')
    try {
      let avatar
      if (photoFile) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(photoFile)
        })
        avatar = { type: photoFile.type, data: String(dataUrl).split(',')[1] }
      }
      const ok = await onSave({ ...profile, avatar, clearAvatar: clearPhoto })
      if (ok) { setPhotoFile(null); setClearPhoto(false) }
    } catch { setPhotoError('Foto tidak dapat dibaca. Silakan pilih file lain.') }
    finally { setProfileBusy(false) }
  }

  const savePassword = async (event) => {
    event.preventDefault()
    setPasswordBusy(true)
    const ok = await onChangePassword(passwords)
    setPasswordBusy(false)
    if (ok) setPasswords({ currentPassword: '', newPassword: '' })
  }

  return <section className="page-section profile-edit-page">
    <div className="page-title-row"><div><div className="eyebrow">AKUN {user.role === 'guru_bk' ? 'GURU BK' : 'SUPERADMIN'}</div><h1>Edit Profil</h1><p>Ubah foto, nama, email, dan kata sandi akun kamu.</p></div></div>
    <div className="profile-edit-layout">
      <form className="panel profile-edit-card" onSubmit={saveProfile}>
        <div className="profile-card-heading"><span className="profile-card-icon">01</span><div><h2>Profil akun</h2><p>Perbarui identitas dan foto profil kamu.</p></div></div>
        <div className="profile-photo-block"><ImageCropField label="Pilih foto" value={photoPreview} fallback={profile.name.slice(0, 1).toUpperCase()} onChange={choosePhoto}/>{photoPreview && <button type="button" className="profile-remove-photo" onClick={() => { setPhotoFile(null); setPhotoPreview(''); setClearPhoto(true); setPhotoError('') }}>Hapus foto</button>}</div>
        {photoError && <div className="login-error">{photoError}</div>}
        <Field label="Nama"><input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })}/></Field>
        <Field label="Email"><input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })}/></Field>
        <div className="profile-form-footer"><button className="primary-button" disabled={profileBusy}>{profileBusy ? 'Menyimpan...' : 'Simpan profil'}</button></div>
      </form>
      <form className="panel profile-edit-card password-edit-card" onSubmit={savePassword}>
        <div className="profile-card-heading"><span className="profile-card-icon password-icon">02</span><div><h2>Ubah kata sandi</h2><p>Gunakan kata sandi baru yang sulit ditebak.</p></div></div>
        <Field label="Kata sandi saat ini"><input required type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}/></Field>
        <Field label="Kata sandi baru"><input required minLength="8" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}/></Field>
        <div className="profile-form-footer"><button className="primary-button" disabled={passwordBusy}>{passwordBusy ? 'Memperbarui...' : 'Perbarui kata sandi'}</button></div>
      </form>
    </div>
  </section>
}
