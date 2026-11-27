import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Field } from '../shared.jsx'
import ComboSelect from '../ComboSelect.jsx'
import { ROLE_LABEL } from '../utils.js'
import './kelola-pengguna.css'

export default function KelolaPengguna({ users, classes = [], onCreate, onEdit, onToggle, onReset, onDelete, currentUserId, roleFilter }) {
  const [form, setForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [selectedRole, setSelectedRole] = useState('semua')
  const [query, setQuery] = useState('')
  const initial = { name: '', email: '', password: '', role: roleFilter || '', className: '', nisn: '' }
  const [userForm, setUserForm] = useState(initial)
  useEffect(() => {
    if (!form) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('app-modal-open')
    return () => {
      document.body.style.overflow = previousOverflow
      document.body.classList.remove('app-modal-open')
    }
  }, [form])
  const roleUsers = roleFilter ? users.filter((account) => account.role === roleFilter) : users
  const visibleUsers = (selectedRole === 'semua' ? roleUsers : roleUsers.filter((account) => account.role === selectedRole)).filter((account) => {
    const term = query.trim().toLocaleLowerCase('id-ID')
    return !term || [account.name, account.email, account.class_name, account.nisn, ROLE_LABEL[account.role]].some((value) => String(value || '').toLocaleLowerCase('id-ID').includes(term))
  })
  const submit = async (event) => {
    event.preventDefault()
    const saved = editing ? await onEdit(editing, userForm) : await onCreate(userForm)
    if (saved) { setUserForm({ ...initial }); setForm(false); setEditing(null) }
  }
  const edit = (account) => {
    setEditing(account); setForm(true)
    setUserForm({ name: account.name, email: account.email, password: '', role: account.role, className: account.class_name || '', nisn: account.nisn || '' })
  }
  const closeForm = () => { setForm(false); setEditing(null); setUserForm({ ...initial }) }
  const heading = roleFilter === 'siswa' ? 'Manajemen Siswa' : roleFilter === 'guru_bk' ? 'Manajemen Guru BK' : 'Kelola Pengguna'
  const totalSupport = users.filter((account) => ['guru_bk', 'superadmin'].includes(account.role)).length

  return (
    <section className={`page-section kelola-pengguna-page${form ? ' modal-open' : ''}`}>
      <div className="kp-hero">
        <div className="kp-hero-top">
          <div>
            <div className="kp-eyebrow">SAHABATCARE / MANAJEMEN AKUN</div>
            <h1>{heading}</h1>
            <p>Kelola akun pengguna dan pantau informasi dengan mudah.</p>
          </div>
          <div className="kp-hero-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6M17 11h6"/>
            </svg>
          </div>
        </div>
        <div className="kp-stats">
          <div className="kp-stat-card sage"><span>Total Pengguna</span><strong>{users.length}</strong></div>
          <div className="kp-stat-card butter"><span>Jumlah Siswa</span><strong>{users.filter((account) => account.role === 'siswa').length}</strong></div>
          <div className="kp-stat-card sky"><span>Guru BK dan Superadmin</span><strong>{totalSupport}</strong></div>
        </div>
      </div>

      {form && createPortal((
        <div className="kp-modal-portal-scope">
          <div className="modal-backdrop kp-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
          <section className="modal-card user-modal" role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
            <div className="modal-head"><div><div className="eyebrow">MANAJEMEN AKUN</div><h2 id="account-modal-title">{editing ? 'Edit akun' : 'Tambah akun baru'}</h2><p>Isi informasi akun yang akan digunakan.</p></div><button type="button" className="close-button" onClick={closeForm} aria-label="Tutup popup">&times;</button></div>
            <form onSubmit={submit} autoComplete="off">
              <div className="form-grid">
                <Field label="Nama lengkap"><input required maxLength="80" autoComplete="off" placeholder="Contoh: Budi Santoso" value={userForm.name} onChange={(event) => setUserForm({ ...userForm, name: event.target.value })}/></Field>
                <Field label="Email"><input required type="email" maxLength="120" autoComplete="off" placeholder="Contoh: user@sekolah.sch.id" value={userForm.email} onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}/></Field>
                {!editing && <Field label="Kata sandi sementara"><input required type="password" autoComplete="new-password" placeholder="Buat kata sandi" value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })}/></Field>}
                {!roleFilter && <Field label="Peran"><ComboSelect required value={userForm.role} onChange={(event) => setUserForm({ ...userForm, role: event.target.value })}><option value="">Pilih peran</option><option value="superadmin">Superadmin</option><option value="guru_bk">Guru BK</option><option value="siswa">Siswa</option></ComboSelect></Field>}
                {userForm.role === 'siswa' && <Field label="Kelas">{classes.length ? <ComboSelect value={userForm.className} onChange={(event) => setUserForm({ ...userForm, className: event.target.value })}><option value="">Pilih kelas</option>{userForm.className && !classes.some((item) => item.name === userForm.className) && <option value={userForm.className}>{userForm.className} (lama)</option>}{classes.map((item) => <option key={item.id} value={item.name}>{item.name}{item.major ? ` - ${item.major}` : ''}</option>)}</ComboSelect> : <input placeholder="Contoh: Kelas 7" value={userForm.className} onChange={(event) => setUserForm({ ...userForm, className: event.target.value })}/>}</Field>}
                {userForm.role === 'siswa' && <Field label="NIS / NISN"><input maxLength="32" placeholder="Masukkan NIS atau NISN siswa" value={userForm.nisn} onChange={(event) => setUserForm({ ...userForm, nisn: event.target.value })}/></Field>}
              </div>
              <div className="modal-actions"><button type="button" className="subtle-button" onClick={closeForm}>Batal</button><button className="primary-button">{editing ? 'Simpan perubahan' : 'Simpan akun'}</button></div>
            </form>
          </section>
          </div>
        </div>
      ), document.body)}

      <div className="kp-list-heading"><div><h2>Daftar Pengguna</h2><p>Informasi akun yang terdaftar di sistem.</p></div><span className="kp-total-badge">{visibleUsers.length} akun terdaftar</span></div>
      <div className="kp-list-toolbar">
        <div className="kp-filter-group">{!roleFilter && [{ id: 'semua', label: 'Semua' }, { id: 'siswa', label: 'Siswa' }, { id: 'guru_bk', label: 'Guru BK' }, { id: 'superadmin', label: 'Superadmin' }].map((item) => <button type="button" key={item.id} className={`kp-filter ${selectedRole === item.id ? 'active' : ''}`} onClick={() => setSelectedRole(item.id)}>{item.label}</button>)}</div>
        <button type="button" className="kp-add-button" onClick={() => { setForm(true); setEditing(null); setUserForm({ ...initial }) }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14"/></svg>Tambah akun</button>
      </div>
      <label className="kp-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, email, kelas, atau peran..." aria-label="Cari akun pengguna"/></label>
      <div className="kp-user-list">
        {visibleUsers.length ? visibleUsers.map((account) => (
          <div className="kp-user-card" key={account.id}>
            <div className="kp-user-info"><div className="kp-avatar">{account.name.slice(0, 1).toUpperCase()}</div><div className="kp-user-detail"><strong>{account.name}</strong><span>{account.email}</span><small>{ROLE_LABEL[account.role]}{account.class_name ? ` · ${account.class_name}` : ''}</small></div></div>
            <div className="kp-user-right"><span className={`kp-role ${account.role}`}>{ROLE_LABEL[account.role]}</span><span className={account.active ? 'account-active' : 'account-inactive'}>{account.active ? 'Aktif' : 'Nonaktif'}</span>
              <div className="user-actions">
                <button type="button" className="icon-action edit-action" onClick={() => edit(account)} title="Edit akun" aria-label="Edit akun"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button>
                <button type="button" className={`icon-action ${account.active ? 'disable-action' : 'enable-action'}`} onClick={() => onToggle(account)} title={account.active ? 'Nonaktifkan akun' : 'Aktifkan akun'} aria-label={account.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/>{account.active ? <path d="M8 12h8"/> : <path d="M12 8v8M8 12h8"/>}</svg></button>
                <button type="button" className="icon-action reset-action" onClick={() => onReset(account)} title="Reset sandi" aria-label="Reset sandi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg></button>
                {Number(account.id) !== Number(currentUserId) && <button type="button" className="icon-action delete-action" onClick={() => onDelete(account)} title="Hapus akun" aria-label="Hapus akun"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>}
              </div>
            </div>
          </div>
        )) : <div className="empty-state"><b>Belum ada akun</b><p>Akun yang sesuai akan tampil di sini.</p></div>}
      </div>
    </section>
  )
}

