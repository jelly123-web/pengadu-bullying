import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import ComboSelect from '../ComboSelect.jsx'
import { formatDateTime, reportCode } from '../utils.js'
import './dashboard.css'
import './konseling.css'

function localInputValue(value) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function emptyForm(studentId = '') {
  const start = new Date(Date.now() + 60 * 60 * 1000)
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0)
  return { studentId: String(studentId || ''), reportId: '', scheduledAt: localInputValue(start), durationMinutes: '30', location: '', topic: '', result: '', status: 'Terjadwal' }
}

function SessionForm({ session, students, reports, initialStudentId, onClose, onSave }) {
  const [form, setForm] = useState(() => session ? {
    studentId: String(session.student_id), reportId: String(session.report_id || ''), scheduledAt: localInputValue(session.scheduled_at),
    durationMinutes: String(session.duration_minutes || 30), location: session.location || '', topic: session.topic || '', result: session.result || '', status: session.status || 'Terjadwal',
  } : emptyForm(initialStudentId))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const studentReports = reports.filter((report) => String(report.reporter_id) === form.studentId && report.status !== 'Selesai')
  const reportOptionLabels = Object.fromEntries(studentReports.map((report) => [String(report.id), <span className="counseling-report-title">{report.category}</span>]))
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value, ...(key === 'studentId' ? { reportId: '' } : {}) }))
  const submit = async (event) => {
    event.preventDefault()
    setMessage('')
    if (!session && !form.studentId) { setMessage('Pilih siswa terlebih dahulu.'); return }
    setBusy(true)
    const payload = {
      scheduledAt: new Date(form.scheduledAt).toISOString(),
      durationMinutes: Number(form.durationMinutes),
      location: form.location.trim(),
      topic: form.topic.trim(),
      result: form.result.trim(),
      status: form.status,
    }
    if (!session) { payload.studentId = Number(form.studentId); payload.reportId = form.reportId ? Number(form.reportId) : null }
    const success = await onSave(payload)
    setBusy(false)
    if (success) onClose()
  }
  return createPortal(<div className="counseling-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <form className="counseling-modal" onSubmit={submit}>
      <button className="counseling-close" type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onClose() }} aria-label="Tutup"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg></button>
      <div className="counseling-modal-head"><div><span className="counseling-eyebrow">LAYANAN BIMBINGAN KONSELING</span><h2>{session ? 'Catatan sesi konseling' : 'Jadwalkan konseling'}</h2><p className="counseling-modal-intro">{session ? `${session.student_name} Â· ${session.student_email || 'Siswa'}` : 'Atur jadwal yang nyaman dan catat tujuan pertemuan.'}</p></div></div>
      {!session && <>
        <label>Siswa<ComboSelect required value={form.studentId} onChange={(event) => set('studentId', event.target.value)}><option value="">Pilih siswa</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name || student.email?.split('@')[0] || 'Siswa'}{student.class_name ? ` · ${student.class_name}` : ''}</option>)}</ComboSelect></label>
        <label>Pengaduan terkait <ComboSelect value={form.reportId} optionLabels={reportOptionLabels} onChange={(event) => set('reportId', event.target.value)}><option value="">Tidak terkait pengaduan</option>{studentReports.map((report) => <option key={report.id} value={report.id}>{report.category}</option>)}</ComboSelect></label>
      </>}
      <label>Tujuan / topik konseling<input required maxLength="180" value={form.topic} onChange={(event) => set('topic', event.target.value)} placeholder="Contoh: dukungan sosial dan rasa aman" /></label>
      <label>Tempat konseling<input required maxLength="180" value={form.location} onChange={(event) => set('location', event.target.value)} placeholder="Contoh: Ruang BK" /></label>
      <div className="counseling-form-grid">
        <label>Tanggal dan waktu<input type="datetime-local" required value={form.scheduledAt} onChange={(event) => set('scheduledAt', event.target.value)} /></label>
        <label>Durasi<ComboSelect value={form.durationMinutes} onChange={(event) => set('durationMinutes', event.target.value)}>{[15, 30, 45, 60, 90, 120, 180].map((minutes) => <option key={minutes} value={minutes}>{minutes} menit</option>)}</ComboSelect></label>
      </div>
      {session && <>
        <label>Hasil / catatan konseling<textarea rows="5" value={form.result} onChange={(event) => set('result', event.target.value)} placeholder="Catat ringkasan, kebutuhan siswa, dan kesepakatan tindak lanjut." /></label>
        <label>Status sesi<ComboSelect value={form.status} onChange={(event) => set('status', event.target.value)}><option>Terjadwal</option><option>Selesai</option><option>Dibatalkan</option></ComboSelect></label>
      </>}
      {message && <p className="counseling-form-error" role="alert">{message}</p>}
      <div className="counseling-modal-actions"><button className="counseling-cancel" type="button" onClick={onClose}>Batal</button><button className="counseling-save" disabled={busy}>{busy ? 'Menyimpanâ€¦' : session ? 'Simpan catatan' : 'Buat jadwal'}</button></div>
    </form>
  </div>, document.body)
}

export default function GuruBkCounseling({ students, sessions, reports, onCreate, onUpdate }) {
  const [tab, setTab] = useState('jadwal')
  const [editing, setEditing] = useState(null)
  const [newStudent, setNewStudent] = useState(null)
  const upcoming = useMemo(() => sessions.filter((session) => session.status === 'Terjadwal' && new Date(session.scheduled_at) >= new Date()).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)), [sessions])
  const history = useMemo(() => sessions.filter((session) => session.status !== 'Terjadwal' || new Date(session.scheduled_at) < new Date()).sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at)), [sessions])
  const openCreate = (studentId = '') => { setNewStudent(studentId || ''); setEditing('new') }
  const close = () => setEditing(null)
  const save = async (payload) => editing === 'new' ? onCreate(payload) : onUpdate(editing, payload)
  const activeStudentCount = students.filter((student) => Number(student.active_reports) > 0).length

  return <section className="guru-bk-dashboard guru-bk-counseling">
    <header className="guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">LAYANAN BIMBINGAN KONSELING</div><h1>Konseling</h1><p>Kelola kebutuhan siswa, jadwalkan sesi, dan simpan catatan konseling dengan aman.</p></div><button className="counseling-banner-button" type="button" onClick={() => openCreate()}>ï¼‹ Jadwalkan sesi</button></header>

    <div className="counseling-stats">
      <article><span>Siswa dengan laporan aktif</span><b>{activeStudentCount}</b><small>Perlu perhatian Guru BK</small></article>
      <article><span>Jadwal mendatang</span><b>{upcoming.length}</b><small>Sesi konseling terjadwal</small></article>
      <article><span>Sesi selesai</span><b>{sessions.filter((session) => session.status === 'Selesai').length}</b><small>Catatan tersimpan</small></article>
    </div>

    <section className="panel counseling-student-panel"><div className="panel-heading"><div><h3>Siswa yang membutuhkan konseling</h3><p>Siswa dengan pengaduan yang belum selesai ditampilkan lebih dahulu.</p></div><span className="counseling-count">{students.length} siswa</span></div>
      <div className="counseling-student-list">{students.length ? students.map((student) => { const accountName = student.name || student.email?.split('@')[0] || 'Siswa'; return <article className="counseling-student" key={student.id}><span className="counseling-student-avatar">{accountName.slice(0, 1).toUpperCase()}</span><div className="counseling-student-info"><b>{accountName}</b><small>{[student.class_name, student.email].filter(Boolean).join(' · ') || 'Siswa'}</small></div><span className={`counseling-report-count${Number(student.active_reports) ? ' has-reports' : ''}`}>{Number(student.active_reports) || 0} laporan aktif</span><button type="button" onClick={() => openCreate(student.id)}>Buat jadwal</button></article> }) : <div className="counseling-empty">Belum ada data siswa aktif.</div>}</div>
    </section>

    <section className="panel counseling-sessions-panel"><div className="panel-heading"><div><h3>Jadwal dan riwayat</h3><p>Jadwal, hasil konseling, dan status setiap sesi.</p></div><div className="counseling-tabs"><button type="button" className={tab === 'jadwal' ? 'active' : ''} onClick={() => setTab('jadwal')}>Jadwal ({upcoming.length})</button><button type="button" className={tab === 'riwayat' ? 'active' : ''} onClick={() => setTab('riwayat')}>Riwayat ({history.length})</button></div></div>
      <div className="counseling-session-list">{(tab === 'jadwal' ? upcoming : history).length ? (tab === 'jadwal' ? upcoming : history).map((session) => <article className="counseling-session" key={session.id}><div className="counseling-session-date"><b>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { day: '2-digit' })}</b><small>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}</small></div><div className="counseling-session-info"><b>{session.student_name}</b><span>{session.topic}</span><small>{formatDateTime(session.scheduled_at)} Â· {session.duration_minutes} menit{session.report_id ? ` Â· ${reportCode(session.report_id)}` : ''}</small>{session.location && <small>Tempat: {session.location}</small>}{session.result && <p>{session.result}</p>}</div><span className={`counseling-status counseling-status-${session.status === 'Selesai' ? 'done' : session.status === 'Dibatalkan' ? 'cancelled' : 'scheduled'}`}>{session.status}</span><button type="button" onClick={() => setEditing(session)}>{session.result || session.status !== 'Terjadwal' ? 'Lihat / edit' : 'Catat hasil'}</button></article>) : <div className="counseling-empty"><b>{tab === 'jadwal' ? 'Belum ada jadwal konseling.' : 'Belum ada riwayat sesi.'}</b><span>{tab === 'jadwal' ? 'Buat jadwal dari daftar siswa di atas.' : 'Sesi yang selesai atau dibatalkan akan muncul di sini.'}</span></div>}</div>
    </section>
    {editing && <SessionForm key={editing === 'new' ? `new-${newStudent}` : editing.id} session={editing === 'new' ? null : editing} students={students} reports={reports} initialStudentId={newStudent} onClose={close} onSave={save} />}
  </section>
}

