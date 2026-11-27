import { StatusBadge } from '../shared.jsx'
import { reportCode, reportDate, reportStatusLabel } from '../utils.js'
import StatusMenu from './StatusMenu.jsx'
import './dashboard.css'
import './penanganan.css'

const ACTIVE_STATUSES = ['Masuk', 'Ditinjau', 'Ditangani']

export default function GuruBkHandling({ reports, onOpen, onStatus }) {
  const activeReports = reports.filter((report) => ACTIVE_STATUSES.includes(report.status))
  const waitingCount = activeReports.filter((report) => report.status === 'Masuk').length
  const verifiedCount = activeReports.filter((report) => report.status === 'Ditinjau').length
  const handlingCount = activeReports.filter((report) => report.status === 'Ditangani').length

  return <section className="guru-bk-dashboard guru-bk-handling">
    <header className="guru-bk-welcome">
      <div className="welcome-copy"><div className="eyebrow">LAYANAN BIMBINGAN KONSELING</div><h1>Penanganan</h1><p>Verifikasi laporan, catat tindak lanjut, dan pantau penyelesaian pengaduan.</p></div>
      <span className="guru-bk-handling-total">{activeReports.length} laporan aktif</span>
    </header>

    <div className="guru-bk-handling-summary">
      <article><span>Menunggu verifikasi</span><b>{waitingCount}</b><small>Perlu diperiksa</small></article>
      <article><span>Terverifikasi</span><b>{verifiedCount}</b><small>Sudah ditinjau</small></article>
      <article><span>Sedang ditindaklanjuti</span><b>{handlingCount}</b><small>Dalam proses BK</small></article>
    </div>

    <section className="panel guru-bk-handling-panel">
      <div className="panel-heading"><div><h3>Daftar penanganan</h3><p>Laporan berstatus menunggu verifikasi atau sedang ditindaklanjuti.</p></div></div>
      <div className="guru-bk-handling-table-wrap"><table className="guru-bk-handling-table">
        <thead><tr><th>ID PENGADUAN</th><th>PELAPOR</th><th>KATEGORI</th><th>TANGGAL LAPORAN</th><th>STATUS</th><th>TINDAKAN</th></tr></thead>
        <tbody>{activeReports.length ? activeReports.map((report) => <tr key={report.id}>
          <td><button className="guru-bk-handling-id" type="button" onClick={() => onOpen(report)}>{reportCode(report.id)}</button></td>
          <td>{report.reporter_name || (report.is_anonymous ? 'Anonim' : '-')}</td>
          <td>{report.category || '-'}</td>
          <td>{reportDate(report.created_at)}</td>
          <td><StatusBadge status={reportStatusLabel(report.status)}/></td>
          <td><div className="guru-bk-handling-actions">
            <button type="button" className="guru-bk-action-detail" onClick={() => onOpen(report)}>Detail & catatan</button>
            {report.status === 'Masuk' && <button type="button" className="guru-bk-action-verify" onClick={() => onStatus(report, 'Ditinjau')}>Verifikasi</button>}
            <StatusMenu label={`Ubah status ${reportCode(report.id)}`} value={report.status} statuses={ACTIVE_STATUSES.concat('Selesai')} onChange={(status) => onStatus(report, status)}/>
            {report.status !== 'Selesai' && <button type="button" className="guru-bk-action-complete" onClick={() => onStatus(report, 'Selesai')}><span aria-hidden="true">✓</span> Selesai</button>}
          </div></td>
        </tr>) : <tr><td colSpan="6" className="guru-bk-handling-empty"><b>Tidak ada laporan aktif</b><span>Pengaduan yang menunggu atau sedang diproses akan muncul di sini.</span></td></tr>}</tbody>
      </table></div>
    </section>
  </section>
}
