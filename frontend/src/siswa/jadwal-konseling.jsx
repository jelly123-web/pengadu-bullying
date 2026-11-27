import { useCallback, useEffect, useState } from 'react'
import { formatDateTime } from '../utils.js'
import './jadwal-konseling.css'

function sessionClass(status) {
  return status === 'Selesai' ? 'complete' : status === 'Dibatalkan' ? 'cancelled' : 'scheduled'
}

export default function JadwalKonseling({ request }) {
  const [sessions, setSessions] = useState([])
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const data = await request('/api/counseling/my-sessions')
    setSessions(data.sessions || [])
    setError('')
  }, [request])

  useEffect(() => {
    load().catch((err) => setError(err.message))
    const timer = window.setInterval(() => load().catch((err) => setError(err.message)), 15000)
    return () => window.clearInterval(timer)
  }, [load])

  const upcoming = sessions.filter((session) => session.status === 'Terjadwal' && new Date(session.scheduled_at) >= new Date())
  const otherSessions = sessions.filter((session) => !upcoming.includes(session))

  return <section className="page-section student-counseling-page">
    <header className="student-counseling-hero"><div><span className="eyebrow">LAYANAN BIMBINGAN KONSELING</span><h1>Jadwal Konseling</h1><p>Lihat tanggal, waktu, dan tempat pertemuan yang dijadwalkan Guru BK.</p></div><span className="student-counseling-total">{upcoming.length} jadwal mendatang</span></header>
    {error && <div className="student-counseling-error" role="alert">{error}</div>}
    <section className="student-counseling-section"><div className="student-counseling-section-head"><div><h2>Jadwal mendatang</h2><p>Informasi sesi konseling berikutnya.</p></div><span>{upcoming.length}</span></div>
      {upcoming.length ? <div className="student-counseling-list">{upcoming.map((session) => <article className="student-session-card upcoming" key={session.id}>
        <div className="student-session-date"><b>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { day: '2-digit' })}</b><small>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}</small></div>
        <div className="student-session-info"><span className="student-session-topic">{session.topic || 'Sesi konseling'}</span><div className="student-session-meta"><span>◷ {formatDateTime(session.scheduled_at)}</span><span>⌖ {session.location || 'Tempat belum ditentukan'}</span><span>{session.duration_minutes} menit</span></div><small>Guru BK: {session.counselor_name || 'Guru BK'}{session.report_code ? ` · ${session.report_code}` : ''}</small></div>
        <span className={`student-session-status ${sessionClass(session.status)}`}>{session.status}</span>
      </article>)}</div> : <div className="student-counseling-empty"><span aria-hidden="true">◷</span><b>Belum ada jadwal konseling</b><p>Jika Guru BK membuat jadwal untukmu, informasi sesi akan muncul di sini.</p></div>}
    </section>
    {otherSessions.length > 0 && <section className="student-counseling-section"><div className="student-counseling-section-head"><div><h2>Riwayat sesi</h2><p>Sesi sebelumnya atau jadwal yang telah diperbarui.</p></div><span>{otherSessions.length}</span></div><div className="student-counseling-list">{otherSessions.map((session) => <article className="student-session-card" key={session.id}>
      <div className="student-session-date"><b>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { day: '2-digit' })}</b><small>{new Date(session.scheduled_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}</small></div>
      <div className="student-session-info"><span className="student-session-topic">{session.topic || 'Sesi konseling'}</span><div className="student-session-meta"><span>◷ {formatDateTime(session.scheduled_at)}</span><span>⌖ {session.location || 'Tempat belum ditentukan'}</span><span>{session.duration_minutes} menit</span></div><small>Guru BK: {session.counselor_name || 'Guru BK'}{session.report_code ? ` · ${session.report_code}` : ''}</small></div>
      <span className={`student-session-status ${sessionClass(session.status)}`}>{session.status}</span>
    </article>)}</div></section>}
  </section>
}
