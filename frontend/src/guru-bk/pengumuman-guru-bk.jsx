import { formatDate } from '../utils.js'
import './dashboard.css'
import './guru-activity.css'

export default function GuruBkAnnouncements({ announcements = [] }) {
  return <section className="guru-bk-dashboard guru-bk-activity-page">
    <header className="guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">INFORMASI SEKOLAH</div><h1>Pengumuman</h1><p>Informasi resmi yang dipublikasikan Superadmin untuk Guru BK.</p></div><span className="guru-activity-count">{announcements.length} pengumuman</span></header>
    <div className="guru-announcement-list">{announcements.length ? announcements.map((item) => <article className="guru-announcement-card" key={item.id}>
      <span className="guru-announcement-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 11 18-5v12L3 13z"/><path d="M7 14v5a2 2 0 0 0 2 2h2l-1-6M21 10a3 3 0 0 1 0 6"/></svg></span>
      <div className="guru-announcement-copy"><div className="guru-announcement-meta"><span>Pengumuman resmi</span><time dateTime={item.updated_at || item.created_at}>{formatDate(item.updated_at || item.created_at)}</time></div><h2>{item.title}</h2><p>{item.body}</p></div>
    </article>) : <div className="guru-activity-empty"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><b>Belum ada pengumuman</b><p>Pengumuman yang dipublikasikan untuk Guru BK akan muncul di sini.</p></div>}</div>
  </section>
}
