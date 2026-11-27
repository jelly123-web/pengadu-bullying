import './dashboard.css'
import './dashboard-layout.css'
import '../guru-bk/dashboard.css'
import './guru-dashboard-theme.css'
import { StatCard, ReportRow, StatusBadge } from '../shared.jsx'
import { formatDate } from '../utils.js'

export function SuperadminDashboard({ data }) {
  if (!data) return <div className="loading-screen dashboard-loading">Memuat data dashboard...</div>
  const { cards, monthly, categories, statuses, latestReports, activities, system } = data
  const maxMonthly = Math.max(1, ...monthly.map((item) => item.count))
  const maxCategory = Math.max(1, ...categories.map((item) => item.count))
  const statCards = [
    ['Total Pengguna', cards.totalUsers, 'Seluruh akun'], ['Total Siswa', cards.students, 'Akun siswa'],
    ['Total Guru BK', cards.counselors, 'Akun Guru BK'], ['Total Superadmin', cards.admins, 'Akun superadmin'],
    ['Total Pengaduan', cards.totalReports, 'Seluruh laporan'], ['Menunggu', cards.waiting, 'Belum diverifikasi'],
    ['Diproses', cards.processing, 'Sedang ditangani'], ['Selesai', cards.done, 'Telah diselesaikan'],
  ]
  const statIcons = [
    <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    <><path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/></>,
    <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
    <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
    <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    <><path d="m17 2 4 4-4 4"/><path d="M3 6h18"/><path d="m7 22-4-4 4-4"/><path d="M21 18H3"/></>,
    <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  ]
  const today = new Date().toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric' }).toUpperCase()
  return <section className="admin-dashboard guru-bk-dashboard">
    <section className="welcome-banner admin-welcome guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">{today}</div><h1>Selamat datang, Superadmin <span className="welcome-sparkle">✳</span></h1><p>Pantau layanan pengaduan dan komunitas sekolah.</p></div></section>
    <div className="section-heading admin-section-heading"><div><h2>Statistik keseluruhan</h2></div></div>
    <div className="admin-stat-grid guru-bk-stats">{statCards.map(([label, value, foot], index) => <div className={`admin-stat-card stat-tone-${index}`} key={label}><span>{label}</span><span className="admin-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24">{statIcons[index]}</svg></span><b>{value ?? 0}</b><small>{foot}</small></div>)}</div>
    <div className="admin-chart-grid">
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Pengaduan per Bulan</h3><p>Jumlah laporan masuk selama 12 bulan terakhir.</p></div></div><div className="monthly-chart">{monthly.map((item) => <div className="month-column" key={item.month}><b>{item.count}</b><div className="month-track"><i style={{ height: `${Math.max(item.count ? 8 : 3, item.count / maxMonthly * 100)}%` }}/></div><small>{new Date(`${item.month}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short' })}</small></div>)}</div></section>
      <section className="panel admin-panel"><div className="panel-heading"><div><h3>Bullying berdasarkan Kategori</h3><p>Perbandingan kategori pada seluruh pengaduan.</p></div></div><div className="bar-chart-list">{categories.length ? categories.map((item) => <div className="bar-chart-row" key={item.category}><div><span>{item.category}</span><b>{item.count}</b></div><div className="bar-track"><i style={{ width: `${item.count / maxCategory * 100}%` }}/></div></div>) : <div className="chart-empty">Belum ada data kategori.</div>}</div></section>
      <section className="panel admin-panel status-chart-panel"><div className="panel-heading"><div><h3>Status Pengaduan</h3><p>Perbandingan laporan berdasarkan status.</p></div></div><div className="status-chart-list">{statuses.map((item, index) => <div className="status-chart-row" key={item.status}><span className={`status-chart-dot status-dot-${index}`}/><span>{item.status}</span><div className="bar-track"><i className={`status-bar-${index}`} style={{ width: `${cards.totalReports ? item.count / cards.totalReports * 100 : 0}%` }}/></div><b>{item.count}</b></div>)}</div></section>
      <section className="panel admin-panel system-panel"><div className="panel-heading"><div><h3>Informasi Sistem</h3><p>Kondisi akun dan fitur sekolah saat ini.</p></div></div><div className="system-grid"><div><small>Akun aktif</small><b>{system.active_users}</b></div><div><small>Akun nonaktif</small><b>{system.inactive_users}</b></div><div><small>Kategori bullying</small><b>{system.bullyingCategories}</b></div><div><small>Pengumuman aktif</small><b>{system.activeAnnouncements}</b></div></div></section>
    </div>
    <div className="admin-bottom-grid">
      <section className="panel admin-panel latest-panel"><div className="panel-heading"><div><h3>Pengaduan Terbaru</h3><p>Laporan terakhir yang masuk ke sistem.</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ID</th><th>Kategori</th><th>Tanggal</th><th>Status</th></tr></thead><tbody>{latestReports.length ? latestReports.map((report) => <tr key={report.id}><td>{report.code}</td><td>{report.category}</td><td>{new Date(report.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td><StatusBadge status={report.status}/></td></tr>) : <tr><td colSpan="4" className="admin-empty">Belum ada pengaduan.</td></tr>}</tbody></table></div></section>
      <section className="panel admin-panel activity-panel"><div className="panel-heading"><div><h3>Aktivitas Terbaru</h3><p>Perubahan akun dan laporan yang tercatat.</p></div></div><div className="activity-list">{activities.length ? activities.map((activity, index) => <div className="activity-row" key={`${activity.created_at}-${index}`}><span className="activity-mark">{activity.actor_name.slice(0, 1).toUpperCase()}</span><div><b>{activity.description}</b><small>{activity.actor_name} ? {formatDate(activity.created_at)}</small></div></div>) : <div className="chart-empty">Aktivitas akan muncul di sini saat ada perubahan.</div>}</div></section>
    </div>
  </section>
}

export default SuperadminDashboard
