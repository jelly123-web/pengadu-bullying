import { formatDate } from '../utils.js'
import { StatCard, StatusBadge } from '../shared.jsx'
import './dashboard.css'

const categoryTones = ['fisik', 'verbal', 'sosial', 'cyber']
const STUDENT_STAT_ICONS = {
  total: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>,
  waiting: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  processing: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 9a7 7 0 0 1 11.5-2L20 12M4 12l2.4 5a7 7 0 0 0 11.5-2"/></svg>,
  done: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>,
}

export function StudentDashboard({ user, bannerImage = '', categories = [], stats = {}, reports = [], announcements = [], onNew, onOpen, onAll }) {
  const count = (status) => Number(stats.statuses?.[status] || 0)
  const processing = count('Diverifikasi') + count('Ditinjau') + count('Diproses') + count('Ditangani')
  const recentReports = [...reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 4)
  const latestAnnouncements = [...announcements].filter((item) => item.active).sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at)).slice(0, 3)

  return <section className="student-dashboard student-home-dashboard">
    <section className="welcome-banner student-welcome-banner">
      <div className="welcome-copy">
        <div className="eyebrow">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
        <h1>Hai, {user.name.split(' ')[0]} <span className="wave" aria-hidden="true">✳</span></h1>
        <p>Kamu berada di tempat yang tepat. Ceritamu penting dan akan didengarkan.</p>
        <button className="primary-button" onClick={() => document.getElementById('student-education-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>+ Ceritakan kejadian</button>
      </div>
      {bannerImage && <div className="welcome-illustration has-photo"><img className="student-banner-photo" src={bannerImage} alt="Foto banner aplikasi"/></div>}
    </section>

    <div className="section-heading student-summary-heading"><div><h2>Ringkasan pengaduan</h2><p>Pantau perkembangan ceritamu di sini.</p></div></div>
    <div className="stats-grid student-stat-grid">
      <StatCard icon={STUDENT_STAT_ICONS.total} tone="violet" label="Total pengaduan" value={stats.total || 0} foot="Semua cerita yang kamu kirim"/>
      <StatCard icon={STUDENT_STAT_ICONS.waiting} tone="amber" label="Menunggu" value={count('Masuk') + count('Menunggu')} foot="Menunggu ditinjau Guru BK"/>
      <StatCard icon={STUDENT_STAT_ICONS.processing} tone="blue" label="Sedang diproses" value={processing} foot="Dalam tindak lanjut"/>
      <StatCard icon={STUDENT_STAT_ICONS.done} tone="green" label="Selesai" value={count('Selesai')} foot="Sudah ditangani"/>
    </div>

    <section id="student-education-section" className="student-education-section" aria-labelledby="student-education-title">
      <div className="section-heading student-edu-heading"><div><h2 id="student-education-title">Kenali bentuk perundungan</h2><p>Pilih kategori untuk mulai membuat pengaduan.</p></div></div>
      <div className="edu-grid">
        {categories.filter((item) => item.active !== false).map((item, index) => {
          const tone = categoryTones[index % categoryTones.length]
          return <button type="button" key={item.id} className={`edu-card tone-${tone}`} onClick={() => onNew(item.name)}>
            {item.image_url ? <img className="edu-photo" src={item.image_url} alt=""/> : <div className="edu-photo-empty">Foto kategori belum diunggah</div>}<b>{item.name}</b><p>{item.description}</p><span className="edu-go">Laporkan <span aria-hidden="true">&rarr;</span></span>
          </button>
        })}
      </div>
    </section>

    <div className="student-dashboard-panels">
      <section className="panel student-home-panel student-announcements-panel">
        <div className="panel-heading"><div><h3>Pengumuman terbaru</h3><p>Informasi penting dari sekolah dan Guru BK.</p></div></div>
        {latestAnnouncements.length ? <div className="student-announcement-list">{latestAnnouncements.map((item) => <article className="student-announcement-item" key={item.id}><span className="student-announcement-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10v4h4l10 4V6L7 10H3Z"/><path d="m7 14 1.5 5h3L10 15"/><path d="M20 9a5 5 0 0 1 0 6"/></svg></span><div><small>{formatDate(item.updated_at || item.created_at)}</small><b>{item.title}</b><p>{item.body}</p></div></article>)}</div> : <div className="student-home-empty"><b>Belum ada pengumuman</b><p>Pengumuman terbaru akan muncul di sini.</p></div>}
      </section>

      <section className="panel student-home-panel student-activity-panel">
        <div className="panel-heading"><div><h3>Aktivitas pengaduan terakhir</h3><p>Perkembangan terbaru dari laporanmu.</p></div><button className="text-action" onClick={onAll}>Lihat semua <span aria-hidden="true">→</span></button></div>
        {recentReports.length ? <div className="student-activity-list">{recentReports.map((report) => <button className="student-activity-item" key={report.id} onClick={() => onOpen(report)}><span className="student-activity-icon" aria-hidden="true">♡</span><span className="student-activity-copy"><b>{report.title || `Pengaduan #${report.id}`}</b><small>{formatDate(report.updated_at || report.created_at)} · {report.category}</small></span><StatusBadge status={report.status}/></button>)}</div> : <div className="student-home-empty"><b>Belum ada aktivitas</b><p>Pengaduan yang kamu kirim akan tampil di sini.</p><button className="subtle-button" onClick={onNew}>Buat pengaduan pertama →</button></div>}
      </section>
    </div>
  </section>
}

export default StudentDashboard
