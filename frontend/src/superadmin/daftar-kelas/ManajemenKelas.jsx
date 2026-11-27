import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Field } from '../../shared.jsx'
import ComboSelect from '../../ComboSelect.jsx'
import './manajemen-kelas.css'
import './manajemen-kelas-polish.css'

export default function ManajemenKelas({ classes, onCreate, onEdit, onDelete, onStudents }) {
  const blank = { name: '', major: '', level: 'SMP' }
  const [form, setForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [values, setValues] = useState(blank)
  const [rosterClass, setRosterClass] = useState(null)
  const [roster, setRoster] = useState([])
  const [rosterBusy, setRosterBusy] = useState(false)
  const [levelFilter, setLevelFilter] = useState('Semua')

  useEffect(() => {
    if (!form && !rosterClass) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('app-modal-open')
    return () => {
      document.body.style.overflow = previousOverflow
      document.body.classList.remove('app-modal-open')
    }
  }, [form, rosterClass])

  const totalSmp = classes.filter((item) => (item.level || 'SMP') === 'SMP').length
  const totalSmk = classes.filter((item) => item.level === 'SMK').length
  const visibleClasses = levelFilter === 'Semua' ? classes : classes.filter((item) => (item.level || 'SMP') === levelFilter)

  const submit = async (event) => {
    event.preventDefault()
    const ok = editing ? await onEdit(editing, values) : await onCreate(values)
    if (ok) { setForm(false); setEditing(null); setValues(blank) }
  }
  const openCreate = () => { setEditing(null); setValues(blank); setForm(true) }
  const edit = (item) => { setEditing(item); setValues({ name: item.name, major: item.major || '', level: item.level || 'SMP' }); setForm(true) }
  const closeForm = () => { setForm(false); setEditing(null); setValues(blank) }
  const viewStudents = async (item) => {
    setRosterClass(item); setRoster([]); setRosterBusy(true)
    const students = await onStudents(item.id)
    if (students) setRoster(students)
    setRosterBusy(false)
  }

  return (
    <section className={`page-section manajemen-kelas-page${form ? ' modal-open' : ''}`}>
      {form && createPortal((
        <div className="kp-modal-portal-scope">
          <div className="modal-backdrop kp-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
            <section className="modal-card user-modal" role="dialog" aria-modal="true" aria-labelledby="class-modal-title">
              <div className="modal-head">
                <div>
                  <div className="eyebrow">DATA AKADEMIK</div>
                  <h2 id="class-modal-title">{editing ? 'Edit kelas' : 'Tambah kelas'}</h2>
                  <p>Isi jenjang, nama kelas, dan jurusan sekolah.</p>
                </div>
                <button type="button" className="close-button" aria-label="Tutup popup" onClick={closeForm}>&times;</button>
              </div>
              <form onSubmit={submit} autoComplete="off">
                <div className="form-grid">
                  <Field label="Jenjang">
                    <ComboSelect value={values.level} onChange={(e) => setValues({ ...values, level: e.target.value })}>
                      <option value="SMP">SMP</option>
                      <option value="SMK">SMK</option>
                    </ComboSelect>
                  </Field>
                  <Field label="Nama kelas">
                    <input required maxLength="40" placeholder="Contoh: 8A atau X RPL 1" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })}/>
                  </Field>
                  <Field label="Jurusan">
                    <input maxLength="80" placeholder="Contoh: Umum atau RPL" value={values.major} onChange={(e) => setValues({ ...values, major: e.target.value })}/>
                  </Field>
                </div>
                <div className="modal-actions">
                  <button type="button" className="subtle-button" onClick={closeForm}>Batal</button>
                  <button className="primary-button">{editing ? 'Simpan perubahan' : 'Simpan kelas'}</button>
                </div>
              </form>
            </section>
          </div>
        </div>
      ), document.body)}

    <div className="panel admin-report-list class-management-card">
      <header className="class-hero">
        <div className="class-hero-copy"><span className="class-hero-kicker">SAHABATCARE / AKADEMIK</span><h1>Daftar Kelas</h1><p>Atur data kelas dan pantau siswa dengan mudah.</p></div>
        <span className="class-hero-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 21V8l9-5 9 5v13M7 21v-7h10v7M9 10h.01M15 10h.01M12 10h.01M12 14v7"/><path d="M2 21h20"/></svg></span>
        <div className="class-summary-grid">
          <div className="class-summary-card summary-total"><small>Total kelas</small><b>{classes.length}</b></div>
          <div className="class-summary-card summary-smp"><small>Jenjang SMP</small><b>{totalSmp}</b></div>
          <div className="class-summary-card summary-smk"><small>Jenjang SMK</small><b>{totalSmk}</b></div>
        </div>
      </header>

      <section className="class-list-section" aria-labelledby="class-list-title">
        <div className="class-list-topline"><h2 id="class-list-title">Daftar kelas</h2><span className="class-total-pill">{classes.length} kelas terdaftar</span></div>
        <div className="class-list-controls"><div className="class-filters" role="group" aria-label="Filter jenjang kelas">{['Semua', 'SMP', 'SMK'].map((level) => <button type="button" key={level} className={levelFilter === level ? 'class-filter active' : 'class-filter'} aria-pressed={levelFilter === level} onClick={() => setLevelFilter(level)}>{level}</button>)}</div><button type="button" className="primary-button class-add-button" onClick={openCreate}><span aria-hidden="true">＋</span> Tambah kelas</button></div>
        <div className="class-card-list">{visibleClasses.length ? visibleClasses.map((item) => <article className="class-entry" key={item.id}>
          <span className={`class-entry-icon level-${(item.level || 'SMP').toLowerCase()}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5c3.2-.9 5.9-.4 8 1.5 2.1-1.9 4.8-2.4 8-1.5V19c-3.2-.9-5.9-.4-8 1.5-2.1-1.9-4.8-2.4-8-1.5V5.5Z"/><path d="M12 7v13"/></svg></span>
          <div className="class-entry-copy"><b>{item.name}</b><small>{item.level || 'SMP'} · {item.major || 'Umum'}</small></div>
          <span className={item.active ? 'class-entry-status is-active' : 'class-entry-status is-inactive'}>{item.active ? 'Aktif' : 'Nonaktif'}</span>
          <div className="class-entry-actions"><button type="button" className="icon-action students-action" aria-label={`Lihat siswa ${item.name}`} title="Lihat siswa" onClick={() => viewStudents(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></button><button type="button" className="icon-action edit-action" aria-label={`Edit ${item.name}`} title="Edit kelas" onClick={() => edit(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button type="button" className="icon-action delete-action" aria-label={`Hapus ${item.name}`} title="Hapus kelas" onClick={() => onDelete(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></button></div>
        </article>) : <div className="class-list-empty">{levelFilter === 'Semua' ? 'Belum ada data kelas.' : `Belum ada kelas ${levelFilter}.`}</div>}</div>
      </section>
    </div>

    {rosterClass && createPortal((
      <div className="kp-modal-portal-scope">
        <div className="modal-backdrop kp-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setRosterClass(null)}>
          <section className="modal-card roster-modal" role="dialog" aria-modal="true" aria-labelledby="class-roster-title">
            <div className="modal-head">
              <div>
                <div className="eyebrow">DATA KELAS</div>
                <h2 id="class-roster-title">Siswa {rosterClass.name}</h2>
                <p>{rosterClass.level || 'SMP'} · {rosterClass.major || 'Umum'} · {rosterBusy ? 'Memuat daftar siswa...' : `${roster.length} siswa`}</p>
              </div>
              <button type="button" className="close-button" aria-label="Tutup daftar siswa" onClick={() => setRosterClass(null)}>&times;</button>
            </div>
            {!rosterBusy && (roster.length ? (
              <div className="roster-list">
                {roster.map((student) => (
                  <div className="roster-row" key={student.id}>
                    <span className="avatar small-avatar">{student.name.slice(0,1).toUpperCase()}</span>
                    <span><b>{student.name}</b><small>{student.email}</small></span>
                    <small className={student.active ? 'account-active' : 'account-inactive'}>{student.active ? 'Aktif' : 'Nonaktif'}</small>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <b>Belum ada siswa di kelas ini</b>
                <p>Tambahkan siswa melalui Kelola Pengguna.</p>
              </div>
            ))}
          </section>
        </div>
      </div>
    ), document.body)}
  </section>
  )
}

