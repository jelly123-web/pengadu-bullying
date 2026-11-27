import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Field } from './shared.jsx'
import ComboSelect from './ComboSelect.jsx'
import { formatDate } from './utils.js'
import './pengumuman.css'

const emptyAnnouncement = { title: '', body: '', audience: 'all', active: false }
const audienceLabel = { all: 'Semua pengguna', siswa: 'Siswa', guru_bk: 'Guru BK' }

export function AnnouncementNotices({ announcements }) {
  return <section className="announcement-notices" aria-label="Pengumuman aktif">{announcements.map((item) => <article className="announcement-notice" key={item.id}><span className="announcement-symbol" aria-hidden="true">!</span><div><b>{item.title}</b><p>{item.body}</p><small>{audienceLabel[item.audience] || audienceLabel.all}</small></div></article>)}</section>
}

export function Announcements({ announcements, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [values, setValues] = useState(emptyAnnouncement)
  const [busy, setBusy] = useState(false)

  const openNew = () => { setEditing(null); setValues(emptyAnnouncement); setForm(true) }
  const close = () => { setForm(false); setEditing(null); setValues(emptyAnnouncement) }
  const edit = (item) => { setEditing(item); setValues({ title: item.title, body: item.body, audience: item.audience || 'all', active: Boolean(item.active) }); setForm(true) }
  const submit = async (event) => {
    event.preventDefault(); setBusy(true)
    const saved = editing ? await onUpdate(editing, values) : await onCreate(values)
    setBusy(false)
    if (saved) close()
  }
  const modal = form && createPortal(<div className="announcement-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}><section className="modal-card announcement-modal" role="dialog" aria-modal="true" aria-labelledby="announcement-modal-title"><div className="modal-head"><div><div className="eyebrow">INFORMASI SEKOLAH</div><h2 id="announcement-modal-title">{editing ? 'Edit pengumuman' : 'Pengumuman baru'}</h2><p>Tentukan isi, penerima, dan status publikasi.</p></div><button type="button" className="close-button" aria-label="Tutup popup" onClick={close}>&times;</button></div><form onSubmit={submit}><Field label="Judul pengumuman"><input required maxLength="180" value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} placeholder="Contoh: Informasi layanan konseling"/></Field><Field label="Isi pengumuman"><textarea required rows="5" maxLength="4000" value={values.body} onChange={(event) => setValues({ ...values, body: event.target.value })} placeholder="Tulis informasi yang perlu diketahui pengguna..."/></Field><div className="announcement-form-grid"><Field label="Penerima"><ComboSelect value={values.audience} onChange={(event) => setValues({ ...values, audience: event.target.value })}><option value="all">Semua pengguna</option><option value="siswa">Siswa</option><option value="guru_bk">Guru BK</option></ComboSelect></Field><Field label="Status pengumuman"><ComboSelect value={values.active ? 'published' : 'draft'} onChange={(event) => setValues({ ...values, active: event.target.value === 'published' })}><option value="draft">Draft</option><option value="published">Dipublikasikan</option></ComboSelect></Field></div><div className="modal-actions"><button type="button" className="subtle-button" onClick={close}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : editing ? 'Simpan perubahan' : values.active ? 'Terbitkan pengumuman' : 'Simpan sebagai draft'}</button></div></form></section></div>, document.body)

  return <section className="page-section announcement-admin-page">
    <header className="announcement-hero"><div><span className="announcement-eyebrow">INFORMASI SEKOLAH</span><h1>Pengumuman</h1><p>Buat dan kelola informasi untuk siswa dan Guru BK.</p></div><button className="announcement-create-button" type="button" onClick={() => form ? close() : openNew()}>{form ? 'Tutup formulir' : '+ Buat pengumuman'}</button></header>

    {modal}

    <div className="announcement-list-heading"><div><h2>Daftar Pengumuman</h2><p>{announcements.length} pengumuman tercatat</p></div></div>
    <div className="announcement-admin-list">{announcements.length ? announcements.map((item) => <article className="announcement-admin-card" key={item.id}>
      <div className="announcement-admin-card-head"><span className={item.active ? 'announcement-publish-status published' : 'announcement-publish-status draft'}><i/>{item.active ? 'Dipublikasikan' : 'Draft'}</span><span className="announcement-audience">Penerima: {audienceLabel[item.audience] || audienceLabel.all}</span></div>
      <h3>{item.title}</h3><time dateTime={item.created_at}>{formatDate(item.created_at || item.updated_at)}</time><p>{item.body}</p>
      <div className="announcement-admin-actions"><button type="button" className="announcement-edit" onClick={() => edit(item)}>Edit</button><button type="button" className={item.active ? 'announcement-unpublish' : 'announcement-publish'} onClick={() => onUpdate(item, { active: !item.active })}>{item.active ? 'Jadikan draft' : 'Publikasikan'}</button><button type="button" className="announcement-delete" onClick={() => onDelete(item)}>Hapus</button></div>
    </article>) : <div className="announcement-empty"><b>Belum ada pengumuman</b><p>Buat pengumuman agar informasi sekolah dapat dibagikan kepada pengguna.</p></div>}</div>
  </section>
}
