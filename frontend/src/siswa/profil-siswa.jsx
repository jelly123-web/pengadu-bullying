import { useEffect, useState } from 'react'
import ImageCropField from '../ImageCropField.jsx'
import { Field } from '../shared.jsx'
import './profil-siswa.css'

export default function ProfilSiswa({ user, onSave, onChangePassword }) {
  const [profile, setProfile] = useState({ name: user.name || '', email: user.email || '', nisn: user.nisn || '', className: user.className || '' })
  const [photoPreview, setPhotoPreview] = useState(user.avatarUrl || '')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [passwordBusy, setPasswordBusy] = useState(false)

  useEffect(() => {
    if (!photoFile) setPhotoPreview(user.avatarUrl || '')
  }, [user.avatarUrl, photoFile])

  useEffect(() => {
    setProfile({ name: user.name || '', email: user.email || '', nisn: user.nisn || '', className: user.className || '' })
  }, [user.name, user.email, user.nisn, user.className])

  const choosePhoto = (file) => {
    if (!file) return
    setPhotoError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setPhotoError('Gunakan foto JPG, PNG, atau WebP.'); return }
    if (file.size > 2 * 1024 * 1024) { setPhotoError('Ukuran foto maksimal 2 MB.'); return }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setPhotoBusy(true)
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
      const ok = await onSave({ ...profile, avatar })
      if (ok) setPhotoFile(null)
    } catch { setPhotoError('Foto tidak dapat dibaca. Silakan pilih gambar lain.') }
    finally { setPhotoBusy(false) }
  }

  const cancelProfile = () => {
    setProfile({ name: user.name || '', email: user.email || '', nisn: user.nisn || '', className: user.className || '' })
    setPhotoPreview(user.avatarUrl || '')
    setPhotoFile(null)
    setPhotoError('')
  }

  const savePassword = async (event) => {
    event.preventDefault()
    setPasswordBusy(true)
    const ok = await onChangePassword(passwords)
    setPasswordBusy(false)
    if (ok) setPasswords({ currentPassword: '', newPassword: '' })
  }

  return <section className="page-section student-profile-page">
    <header className="student-profile-hero"><span className="student-profile-eyebrow">AKUN SISWA</span><h1>Profil</h1><p>Lihat identitas akun dan kelola foto profil serta kata sandimu.</p></header>
    <div className="student-profile-grid">
      <form className="student-profile-card student-identity-card" onSubmit={saveProfile}><div className="student-profile-card-heading"><span className="student-profile-number">01</span><div><h2>Identitas siswa</h2><p>Perbarui data akun, kelas, dan foto profil.</p></div></div>
        <div className="student-photo-form"><div className="student-photo-line"><ImageCropField label="Ubah foto" value={photoPreview} fallback={user.name.slice(0,1).toUpperCase()} onChange={choosePhoto}/></div>{photoError && <p className="student-profile-error">{photoError}</p>}</div>
        <div className="student-identity-list"><Field label="Nama lengkap"><input required maxLength="180" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })}/></Field><Field label="NIS / NISN"><input maxLength="32" value={profile.nisn} onChange={(event) => setProfile({ ...profile, nisn: event.target.value })} placeholder="Masukkan NIS atau NISN"/></Field><Field label="Kelas"><input maxLength="80" value={profile.className} onChange={(event) => setProfile({ ...profile, className: event.target.value })} placeholder="Masukkan kelas"/></Field><Field label="Email"><input required type="email" maxLength="254" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })}/></Field></div>
        <div className="student-profile-actions student-photo-actions"><button type="button" className="student-profile-secondary" onClick={cancelProfile} disabled={photoBusy}>Batal</button><button className="student-profile-primary" disabled={photoBusy}>{photoBusy ? 'Menyimpan...' : 'Simpan perubahan'}</button></div>
      </form>
      <form className="student-profile-card student-password-card" onSubmit={savePassword}><div className="student-profile-card-heading"><span className="student-profile-number password-number">02</span><div><h2>Ubah password</h2><p>Masukkan password saat ini untuk membuat password baru.</p></div></div><Field label="Password saat ini"><input required type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}/></Field><Field label="Password baru (minimal 8 karakter)"><input required minLength="8" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}/></Field><div className="student-password-hint">Password baru harus terdiri dari minimal 8 karakter.</div><div className="student-profile-actions"><button className="student-profile-primary" disabled={passwordBusy}>{passwordBusy ? 'Memperbarui...' : 'Ubah password'}</button></div></form>
    </div>
  </section>
}
