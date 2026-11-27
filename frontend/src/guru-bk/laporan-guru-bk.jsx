import { useMemo, useState } from 'react'
import { formatDate, reportCode, reportStatusLabel } from '../utils.js'
import './dashboard.css'
import './laporan-guru-bk.css'

const countBy = (items, getLabel) => items.reduce((counts, item) => {
  const label = getLabel(item) || 'Belum ditentukan'
  counts[label] = (counts[label] || 0) + 1
  return counts
}, {})

function Breakdown({ title, values, tone }) {
  const entries = Object.entries(values).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...entries.map(([, count]) => count))
  return <section className="guru-bk-report-panel"><h2>{title}</h2>{entries.length ? <div className="guru-bk-breakdown">{entries.map(([label, count], index) => <div className="guru-bk-breakdown-row" key={label}><div className="guru-bk-breakdown-label"><span>{label}</span><b>{count}</b></div><div className="guru-bk-breakdown-track"><i className={`tone-${tone}-${index % 4}`} style={{ width: `${Math.max(5, count / max * 100)}%` }}/></div></div>)}</div> : <p className="guru-bk-report-empty-small">Belum ada data pada periode ini.</p>}</section>
}

export default function GuruBkReports({ reports = [] }) {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const filtered = useMemo(() => reports.filter((report) => {
    const date = String(report.created_at || '').slice(0, 10)
    return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo)
  }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)), [reports, dateFrom, dateTo])
  const categoryCounts = countBy(filtered, (report) => report.category)
  const classCounts = countBy(filtered, (report) => report.reporter_class)
  const statusCounts = countBy(filtered, (report) => reportStatusLabel(report.status))
  const completed = filtered.filter((report) => report.status === 'Selesai').length
  const processing = filtered.filter((report) => ['Ditinjau', 'Ditangani'].includes(report.status)).length
  const waiting = filtered.filter((report) => report.status === 'Masuk').length

  const download = () => {
    const escapeXml = (value) => String(value ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    const headers = ['ID Pengaduan', 'Tanggal laporan', 'Pelapor', 'Korban', 'Terlapor', 'Kategori', 'Kelas', 'Status', 'Tanggal penyelesaian']
    const data = filtered.map((report) => [reportCode(report.id), formatDate(report.created_at), report.reporter_name || (report.is_anonymous ? 'Anonim' : '-'), report.victim_name, report.reported_person, report.category, report.reporter_class, reportStatusLabel(report.status), report.status === 'Selesai' ? formatDate(report.updated_at || report.handled_at) : '-'])
    const cell = (value) => `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`
    const xml = `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Laporan Guru BK"><Table><Row>${headers.map(cell).join('')}</Row>${data.map((row) => `<Row>${row.map(cell).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`
    const blob = new Blob(['\uFEFF', xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'laporan-guru-bk.xls'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="guru-bk-dashboard guru-bk-report-page">
    <header className="guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">REKAP LAYANAN BIMBINGAN KONSELING</div><h1>Laporan Guru BK</h1><p>Rekap pengaduan berdasarkan periode, kategori, kelas, dan status penanganan.</p></div><div className="guru-bk-report-actions"><button type="button" onClick={() => window.print()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7zM17 11h.01"/></svg>Cetak / PDF</button><button type="button" onClick={download}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/></svg>Unduh Excel</button></div></header>

    <section className="guru-bk-report-period"><div><b>Periode laporan</b><span>Atur rentang tanggal laporan untuk memperbarui rekap.</span></div><label>Dari tanggal<input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)}/></label><label>Sampai tanggal<input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)}/></label><button className="guru-bk-report-reset" type="button" onClick={() => { setDateFrom(''); setDateTo('') }}>Reset</button></section>

    <div className="guru-bk-report-stats">
      <article><span>Total pengaduan</span><b>{filtered.length}</b><small>Dalam periode terpilih</small></article>
      <article><span>Pengaduan ditangani</span><b>{completed}</b><small>Status selesai</small></article>
      <article><span>Sedang diproses</span><b>{processing}</b><small>Verifikasi dan tindak lanjut</small></article>
      <article><span>Menunggu verifikasi</span><b>{waiting}</b><small>Perlu ditinjau</small></article>
    </div>

    <div className="guru-bk-report-breakdowns"><Breakdown title="Pengaduan berdasarkan kategori" values={categoryCounts} tone="lilac"/><Breakdown title="Pengaduan berdasarkan kelas" values={classCounts} tone="sage"/><Breakdown title="Pengaduan berdasarkan status" values={statusCounts} tone="peach"/></div>

    <section className="guru-bk-report-panel guru-bk-report-table-panel"><div className="guru-bk-report-table-heading"><div><h2>Rincian pengaduan</h2><p>{filtered.length} laporan dalam periode yang dipilih.</p></div><span>{dateFrom || dateTo ? `${dateFrom || 'Awal'} – ${dateTo || 'Sekarang'}` : 'Semua periode'}</span></div><div className="guru-bk-report-table-wrap"><table><thead><tr><th>ID PENGADUAN</th><th>TANGGAL LAPORAN</th><th>PELAPOR</th><th>KATEGORI</th><th>KELAS</th><th>STATUS</th><th>TANGGAL SELESAI</th></tr></thead><tbody>{filtered.length ? filtered.map((report) => <tr key={report.id}><td>{reportCode(report.id)}</td><td>{formatDate(report.created_at)}</td><td>{report.reporter_name || (report.is_anonymous ? 'Anonim' : '-')}</td><td>{report.category || '-'}</td><td>{report.reporter_class || '-'}</td><td><span className={`guru-bk-report-status status-${report.status === 'Selesai' ? 'done' : ['Ditinjau','Ditangani'].includes(report.status) ? 'processing' : 'waiting'}`}>{reportStatusLabel(report.status)}</span></td><td>{report.status === 'Selesai' ? formatDate(report.updated_at || report.handled_at) : '-'}</td></tr>) : <tr><td colSpan="7" className="guru-bk-report-table-empty">Tidak ada pengaduan pada periode ini.</td></tr>}</tbody></table></div></section>
  </section>
}
