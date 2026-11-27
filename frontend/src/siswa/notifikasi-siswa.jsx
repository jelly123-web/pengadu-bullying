import { useEffect, useState } from 'react'
import { formatDateTime } from '../utils.js'
import '../notifikasi.css'
import './notifikasi-siswa.css'

const SEEN_KEY = 'ngadu_student_notifications_seen'

export function StudentNotificationBell({ notifications = [], onOpen }) {
  const [open, setOpen] = useState(false)
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(SEEN_KEY) || 0))
  useEffect(() => {
    const sync = () => setSeenAt(Number(localStorage.getItem(SEEN_KEY) || 0))
    window.addEventListener('student-notifications-seen', sync)
    return () => window.removeEventListener('student-notifications-seen', sync)
  }, [])
  const unread = notifications.filter((item) => new Date(item.created_at).getTime() > seenAt)
  const markSeen = () => {
    const timestamp = Date.now()
    localStorage.setItem(SEEN_KEY, String(timestamp))
    setSeenAt(timestamp)
    window.dispatchEvent(new Event('student-notifications-seen'))
  }
  const openCenter = () => { markSeen(); setOpen(false); onOpen() }
  return <div className="notification-bell-wrap"><button className="icon-button notification-bell navbar-icon-button" aria-label="Buka notifikasi siswa" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next) markSeen() }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{unread.length > 0 && <span className="notification-badge">{unread.length > 9 ? '9+' : unread.length}</span>}</button>{open && <div className="notification-popover"><div className="notification-popover-head"><b>Notifikasi kamu</b><button onClick={() => setOpen(false)} aria-label="Tutup"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div>{notifications.length ? <div className="notification-preview-list">{notifications.slice(0, 5).map((item, index) => <button className="notification-preview" key={`${item.type}-${item.created_at}-${index}`} onClick={openCenter}><span className="preview-dot preview-report"/><span><b>{item.message}</b><small>{formatDateTime(item.created_at)}</small></span></button>)}</div> : <p className="notification-popover-empty">Belum ada notifikasi. Perkembangan pengaduan dan jadwal konseling akan muncul di sini.</p>}<button className="notification-more" onClick={openCenter}>Lihat semua notifikasi <span aria-hidden="true">&rarr;</span></button></div>}</div>
}

export default function NotifikasiSiswa({ notifications = [], onReports, onChat, onAnnouncements, onCounseling }) {
  useEffect(() => {
    localStorage.setItem(SEEN_KEY, String(Date.now()))
    window.dispatchEvent(new Event('student-notifications-seen'))
  }, [])
  return <section className="page-section notification-center-page student-notification-center"><div className="page-title-row"><div><div className="eyebrow">PEMBARUAN AKUN</div><h1>Notifikasi</h1><p>Info pengaduan, jadwal konseling, dan pengumuman sekolah.</p></div><button className="primary-button" onClick={onReports}>Lihat pengaduan</button></div><div className="panel notification-list">{notifications.length ? notifications.map((item, index) => <article className="notification-item" key={`${item.type}-${item.created_at}-${index}`}><span className="notification-icon notification-report" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 3h8l4 4v14H5V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h5"/></svg></span><div><b>{item.message}</b><small>{formatDateTime(item.created_at)}{item.report_code ? ` · ${item.report_code}` : ''}</small></div>{item.type === 'chat_message' ? <button className="row-open notification-more-link" onClick={onChat}>Buka chat <span aria-hidden="true">&rarr;</span></button> : item.type === 'announcement' ? <button className="row-open notification-more-link" onClick={onAnnouncements}>Lihat pengumuman <span aria-hidden="true">&rarr;</span></button> : item.type === 'counseling_scheduled' ? <button className="row-open notification-more-link" onClick={onCounseling}>Lihat jadwal <span aria-hidden="true">&rarr;</span></button> : item.report_id && <button className="row-open notification-more-link" onClick={onReports}>Lihat pengaduan <span aria-hidden="true">&rarr;</span></button>}</article>) : <div className="empty-state"><b>Belum ada notifikasi</b><p>Notifikasi pengaduan, jadwal konseling, dan pengumuman akan muncul di sini.</p></div>}</div></section>
}
