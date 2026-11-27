import { useMemo, useState } from 'react'
import { reportCode, formatDate, reportStatusLabel } from '../utils.js'
import { StatusBadge } from '../shared.jsx'
import './riwayat-pengaduan.css'

export default function RiwayatPengaduan({ reports, onOpen }) {
  const [query, setQuery] = useState('')
  const visibleReports = useMemo(() => {
    const search = query.trim().toLowerCase()
    return [...reports]
      .filter((report) => !search || [reportCode(report.id), report.category, report.title, report.status]
        .some((value) => String(value || '').toLowerCase().includes(search)))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [reports, query])

  return <section className="page-section student-history-page">
    <div className="student-history-hero">
      <div>
        <span className="eyebrow">RUANG CERITA</span>
        <h1>Riwayat Pengaduan</h1>
        <p>Lihat laporan yang pernah kamu kirim dan pantau status perkembangannya.</p>
      </div>
      <span className="student-history-count">{reports.length} {reports.length === 1 ? 'laporan' : 'laporan'}</span>
    </div>

    <div className="student-history-tools">
      <label htmlFor="student-report-search">Cari riwayat pengaduan</label>
      <input id="student-report-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari ID atau kategori..." />
    </div>

    <div className="panel student-history-panel">
      {visibleReports.length ? <div className="student-history-table-wrap">
        <table className="student-history-table">
          <thead><tr><th>ID PENGADUAN</th><th>KATEGORI</th><th>TANGGAL LAPORAN</th><th>STATUS</th><th>DETAIL</th></tr></thead>
          <tbody>{visibleReports.map((report) => <tr key={report.id}>
            <td><span className="student-report-id">{reportCode(report.id)}</span></td>
            <td><span className="student-report-category">{report.category}</span></td>
            <td>{formatDate(report.created_at)}</td>
            <td><StatusBadge status={reportStatusLabel(report.status)} /></td>
            <td><button type="button" className="student-history-detail" onClick={() => onOpen(report)}>Lihat detail <span aria-hidden="true">→</span></button></td>
          </tr>)}</tbody>
        </table>
      </div> : <div className="student-history-empty">
        <span className="student-history-empty-icon" aria-hidden="true">↺</span>
        <b>{query ? 'Riwayat tidak ditemukan' : 'Belum ada riwayat pengaduan'}</b>
        <p>{query ? 'Coba cari dengan ID atau kategori lain.' : 'Pengaduan yang kamu kirim akan tercatat di sini.'}</p>
      </div>}
    </div>
  </section>
}
