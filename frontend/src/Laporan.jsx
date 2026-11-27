import { useMemo, useState } from 'react'
import { reportCode, reportDate, reportStatusLabel } from './utils.js'
import './superadmin/laporan.css'

const groupCounts = (items, key, fallback = 'Belum ditentukan') => items.reduce((result, item) => {
  const label = item[key] || fallback
  result[label] = (result[label] || 0) + 1
  return result
}, {})

function SummaryList({ title, items, emptyLabel }) {
  const entries = Object.entries(items).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...entries.map(([, count]) => count))
  return <section className="panel report-summary-panel">
    <h2>{title}</h2>
    {entries.length ? <div className="report-summary-list">{entries.map(([label, count], index) => <div className="report-summary-row" key={label}>
      <div><span>{label}</span><b>{count}</b></div>
      <div className="report-summary-track"><i style={{ width: `${Math.max(6, (count / max) * 100)}%` }} className={`report-summary-fill fill-${index % 4}`}/></div>
    </div>)}</div> : <p className="report-summary-empty">{emptyLabel}</p>}
  </section>
}

export default function Laporan({ reports = [] }) {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const filtered = useMemo(() => reports.filter((item) => {
    const date = String(item.created_at || '').slice(0, 10)
    return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo)
  }), [reports, dateFrom, dateTo])
  const categoryCounts = groupCounts(filtered, 'category')
  const classCounts = groupCounts(filtered, 'reporter_class')
  const statusCounts = groupCounts(filtered.map((item) => ({ ...item, report_status_label: reportStatusLabel(item.status) })), 'report_status_label')
  const months = useMemo(() => {
    const now = new Date()
    return Array.from({ length: 12 }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1)
      const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`
      return { key, label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(monthDate), count: filtered.filter((item) => String(item.created_at || '').slice(0, 7) === key).length }
    })
  }, [filtered])
  const maxMonth = Math.max(1, ...months.map((month) => month.count))

  const exportExcel = () => {
    const escapeXml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    const headers = ['Nomor Pengaduan', 'Tanggal', 'Pelapor', 'Korban', 'Terlapor', 'Kategori', 'Kelas', 'Kronologi', 'Bukti', 'Status']
    const data = filtered.map((item) => [reportCode(item.id), reportDate(item.created_at), item.reporter_name || (item.is_anonymous ? 'Anonim' : '-'), item.victim_name, item.reported_person, item.category, item.reporter_class, item.description, item.evidence_name, reportStatusLabel(item.status)])
    const cell = (value) => `<Cell><Data ss:Type="String">${escapeXml(value || '-')}</Data></Cell>`
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Laporan"><Table><Row>${headers.map(cell).join('')}</Row>${data.map((row) => `<Row>${row.map(cell).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`
    const url = URL.createObjectURL(new Blob(['\uFEFF', xml], { type: 'application/vnd.ms-excel;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'laporan-pengaduan.xls'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="page-section admin-report-dashboard">
    <header className="report-dashboard-hero">
      <div><span className="report-dashboard-eyebrow">RINGKASAN DAN ANALISIS</span><h1>Laporan Pengaduan</h1><p>Ringkasan pengaduan berdasarkan kategori, kelas, status, dan waktu.</p></div>
      <div className="report-dashboard-actions"><button className="report-action-print" onClick={() => window.print()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7zM17 11h.01"/></svg><span>Cetak / PDF</span></button><button className="report-action-excel" onClick={exportExcel}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13l4 6m0-6-4 6m8-5v5m-2-2 2 2 2-2"/></svg><span>Download Excel</span></button></div>
    </header>

    <div className="panel report-period-filter"><div><b>Periode laporan</b><span>Pilih rentang tanggal untuk memperbarui seluruh ringkasan.</span></div><label>Dari tanggal<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)}/></label><label>Sampai tanggal<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)}/></label><button type="button" className="report-clear-filter" onClick={() => { setDateFrom(''); setDateTo('') }}>Reset</button></div>

    <div className="report-total-card"><div><span>Total pengaduan</span><strong>{filtered.length}</strong></div><small>{dateFrom || dateTo ? `${dateFrom ? reportDate(dateFrom) : 'Awal'} – ${dateTo ? reportDate(dateTo) : 'Sekarang'}` : 'Semua periode'}</small></div>

    <div className="report-summary-grid">
      <SummaryList title="Pengaduan berdasarkan kategori" items={categoryCounts} emptyLabel="Belum ada data kategori."/>
      <SummaryList title="Pengaduan berdasarkan kelas" items={classCounts} emptyLabel="Belum ada data kelas."/>
      <SummaryList title="Pengaduan berdasarkan status" items={statusCounts} emptyLabel="Belum ada data status."/>
      <section className="panel report-monthly-panel"><h2>Pengaduan per bulan</h2><p>Jumlah laporan masuk dalam 12 bulan terakhir.</p><div className="report-month-chart">{months.map((month) => <div className="report-month-column" key={month.key} title={`${month.label}: ${month.count} pengaduan`}><b>{month.count}</b><div className="report-month-track"><i style={{ height: `${month.count ? Math.max(5, (month.count / maxMonth) * 100) : 0}%` }}/></div><small>{month.label}</small></div>)}</div></section>
    </div>

    <div className="panel report-data-panel"><div className="report-data-heading"><div><h2>Rincian laporan</h2><p>{filtered.length} pengaduan dalam periode terpilih.</p></div><button className="subtle-button" onClick={exportExcel}>Download Excel</button></div><div className="report-data-table-wrap"><table className="admin-table"><thead><tr><th>NOMOR</th><th>TANGGAL</th><th>PELAPOR</th><th>KORBAN</th><th>KATEGORI</th><th>STATUS</th></tr></thead><tbody>{filtered.length ? filtered.map((item) => <tr key={item.id}><td>{reportCode(item.id)}</td><td>{reportDate(item.created_at)}</td><td>{item.reporter_name || (item.is_anonymous ? 'Anonim' : '-')}</td><td>{item.victim_name || '-'}</td><td>{item.category}</td><td>{reportStatusLabel(item.status)}</td></tr>) : <tr><td colSpan="6" className="admin-empty">Belum ada pengaduan pada periode ini.</td></tr>}</tbody></table></div></div>
  </section>
}
