import { StatusBadge } from '../shared.jsx'
import { STATUS, reportCode, reportDate, reportStatusLabel } from '../utils.js'
import StatusMenu from './StatusMenu.jsx'
import './dashboard.css'
import './incoming-reports.css'

export default function IncomingReports({ reports, filter, setFilter, onOpen, onStatus }) {
  const statuses = ['Semua', ...STATUS]
  const visibleReports = filter === 'Semua' ? reports : reports.filter((report) => report.status === filter)
  const statusCount = (status) => reports.filter((report) => report.status === status).length
  const processingCount = statusCount('Ditinjau') + statusCount('Ditangani')

  return <section className="guru-bk-dashboard guru-bk-inbox">
    <header className="guru-bk-welcome">
      <div className="welcome-copy"><div className="eyebrow">LAYANAN BIMBINGAN KONSELING</div><h1>Pengaduan Masuk</h1><p>Daftar laporan yang dikirim siswa untuk ditinjau dan ditindaklanjuti.</p></div>
      <span className="guru-bk-inbox-count">{reports.length} laporan</span>
    </header>

    <div className="guru-bk-inbox-summary">
      <article><span>Total pengaduan</span><b>{reports.length}</b><small>Semua laporan siswa</small></article>
      <article><span>Menunggu verifikasi</span><b>{statusCount('Masuk')}</b><small>Perlu ditinjau</small></article>
      <article><span>Sedang diproses</span><b>{processingCount}</b><small>Dalam tindak lanjut</small></article>
      <article><span>Selesai</span><b>{statusCount('Selesai')}</b><small>Sudah ditangani</small></article>
    </div>

    <div className="guru-bk-inbox-filters" aria-label="Filter status pengaduan">
      {statuses.map((status) => <button key={status} type="button" className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>
        {status === 'Semua' ? 'Semua' : reportStatusLabel(status)}
        <span>{status === 'Semua' ? reports.length : statusCount(status)}</span>
      </button>)}
    </div>

    <div className="panel guru-bk-inbox-table-wrap">
      <table className="guru-bk-inbox-table">
        <thead><tr><th>ID PENGADUAN</th><th>NAMA PELAPOR</th><th>NAMA KORBAN</th><th>NAMA TERLAPOR</th><th>KATEGORI BULLYING</th><th>TANGGAL KEJADIAN</th><th>TANGGAL LAPORAN</th><th>STATUS</th><th>AKSI</th></tr></thead>
        <tbody>{visibleReports.length ? visibleReports.map((report) => <tr key={report.id}>
          <td><button type="button" className="guru-bk-report-id" onClick={() => onOpen(report)}>{reportCode(report.id)}</button></td>
          <td>{report.reporter_name || (report.is_anonymous ? 'Anonim' : '-')}</td>
          <td>{report.victim_name || '-'}</td>
          <td>{report.reported_person || '-'}</td>
          <td><span className="guru-bk-category-chip">{report.category || '-'}</span></td>
          <td>{reportDate(report.incident_date)}</td>
          <td>{reportDate(report.created_at)}</td>
          <td><StatusBadge status={reportStatusLabel(report.status)}/></td>
          <td><div className="guru-bk-inbox-actions"><button type="button" className="guru-bk-detail-button" onClick={() => onOpen(report)}>Detail</button><StatusMenu label={`Ubah status ${reportCode(report.id)}`} value={report.status} statuses={STATUS} onChange={(status) => onStatus(report, status)}/></div></td>
        </tr>) : <tr><td colSpan="9" className="guru-bk-inbox-empty"><span aria-hidden="true">♡</span><b>Tidak ada laporan untuk status ini</b><small>Pengaduan siswa yang masuk akan tampil di sini.</small></td></tr>}</tbody>
      </table>
    </div>
  </section>
}
