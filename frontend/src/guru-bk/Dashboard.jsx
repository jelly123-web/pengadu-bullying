import './dashboard.css'
import { ReportRow, StatCard } from '../shared.jsx'

const STAT_ICONS = {
  total: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>,
  waiting: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  processing: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 9a7 7 0 0 1 11.5-2L20 12M4 12l2.4 5a7 7 0 0 0 11.5-2"/></svg>,
  done: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>,
}

export function GuruBkDashboard({ user, stats, reports, onOpen, onAll }) {
  const count = (status) => Number(stats.statuses?.[status] || 0)
  const processing = count('Ditinjau') + count('Ditangani')
  const monthly = stats.monthly?.length ? stats.monthly : Array.from({ length: 12 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - 11 + index)
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const count = reports.filter((report) => {
      const createdAt = new Date(report.created_at)
      return createdAt.getFullYear() === date.getFullYear() && createdAt.getMonth() === date.getMonth()
    }).length
    return { month, count }
  })
  const maxMonthly = Math.max(1, ...monthly.map((item) => Number(item.count) || 0))
  const latestReports = [...reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5)
  const today = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()

  return <div className="guru-bk-dashboard">
    <section className="welcome-banner guru-bk-welcome">
      <div className="welcome-copy">
        <div className="eyebrow">{today}</div>
        <h1>Selamat datang, {user.name}</h1>
        <p>Pantau pengaduan siswa dan tindak lanjut layanan Bimbingan Konseling.</p>
      </div>
    </section>

    <div className="section-heading guru-bk-section-heading">
      <div><h2>Ringkasan pengaduan</h2><p>Perkembangan laporan yang masuk ke sekolah.</p></div>
      <button className="subtle-button" onClick={onAll}>Lihat semua pengaduan <span aria-hidden="true">→</span></button>
    </div>
    <div className="stats-grid guru-bk-stats">
      <StatCard icon={STAT_ICONS.total} tone="violet" label="Total pengaduan masuk" value={stats.total || 0} foot="Semua laporan tercatat"/>
      <StatCard icon={STAT_ICONS.waiting} tone="amber" label="Menunggu verifikasi" value={count('Masuk')} foot="Perlu verifikasi awal"/>
      <StatCard icon={STAT_ICONS.processing} tone="blue" label="Sedang diproses" value={processing} foot="Dalam tindak lanjut"/>
      <StatCard icon={STAT_ICONS.done} tone="green" label="Pengaduan selesai" value={count('Selesai')} foot="Sudah ditangani"/>
    </div>

    <section className="panel guru-bk-monthly-panel">
      <div className="panel-heading"><div><h3>Grafik pengaduan per bulan</h3><p>Jumlah laporan masuk selama 12 bulan terakhir.</p></div></div>
      {monthly.length ? <div className="monthly-chart">{monthly.map((item) => {
        const value = Number(item.count) || 0
        const label = new Date(`${item.month}-01T12:00:00`).toLocaleDateString('id-ID', { month: 'short' })
        return <div className="month-column" key={item.month} title={`${label}: ${value} pengaduan`}><b>{value}</b><div className="month-track"><i style={{ height: `${value ? Math.max(6, value / maxMonthly * 100) : 0}%` }}/></div><small>{label}</small></div>
      })}</div> : <div className="guru-bk-chart-empty">Grafik akan tampil setelah data dimuat.</div>}
    </section>

    <section className="panel guru-bk-latest-panel">
      <div className="panel-heading"><div><h3>Pengaduan terbaru</h3><p>Laporan terbaru untuk ditinjau dan ditindaklanjuti.</p></div><button className="text-action" onClick={onAll}>Lihat semua <span aria-hidden="true">→</span></button></div>
      {latestReports.length ? <div className="recent-list">{latestReports.map((report) => <ReportRow key={report.id} report={report} onClick={() => onOpen(report)}/>)}</div> : <div className="empty-state"><b>Belum ada pengaduan</b><p>Pengaduan siswa akan muncul di sini.</p></div>}
    </section>
  </div>
}

export default GuruBkDashboard
