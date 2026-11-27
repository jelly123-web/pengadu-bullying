import { useEffect, useRef, useState } from 'react'
import { StatusBadge } from '../shared.jsx'
import { reportStatusLabel, reportCode, reportDate } from '../utils.js'
import './data-pengaduan.css'

function FilterSelect({ value, options, onChange, label }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return <div className={`report-select${open ? ' is-open' : ''}`} ref={rootRef}>
    <button type="button" className="report-select-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
      <span>{value}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    {open && <div className="report-select-menu" role="listbox" aria-label={label}>
      {options.map((option) => <button type="button" role="option" aria-selected={value === option} className={`report-select-option${value === option ? ' selected' : ''}`} key={option} onClick={() => { onChange(option); setOpen(false) }}>{option}</button>)}
    </div>}
  </div>
}

function DataPengaduan({ reports, onOpen, onHistory, onArchive, mode = 'all' }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Semua')
  const [status, setStatus] = useState('Semua')
  const [className, setClassName] = useState('Semua')
  const [counselor, setCounselor] = useState('Semua')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [archive, setArchive] = useState('Belum diarsipkan')
  const categories = [...new Set(reports.map((item) => item.category).filter(Boolean))]
  const reportClass = (item) => item.victim_class || item.reporter_class || ''
  const classes = [...new Set(reports.map(reportClass).filter(Boolean))]
  const counselors = [...new Set(reports.filter((item) => item.counselor_name).map((item) => item.counselor_name))]
  const activeHandlingStatuses = ['Masuk', 'Menunggu', 'Ditinjau', 'Diverifikasi', 'Ditangani', 'Diproses']
  const handlingReports = reports.filter((item) => activeHandlingStatuses.includes(item.status))
  const visible = reports.filter((item) => {
    const term = query.trim().toLowerCase()
    const matchesTerm = !term || [reportCode(item.id), item.id, item.reporter_name, item.victim_name, item.reported_person, item.title].some((value) => String(value || '').toLowerCase().includes(term))
    const matchesStatus = status === 'Semua' || reportStatusLabel(item.status) === status
    const matchesHandling = mode !== 'handling' || activeHandlingStatuses.includes(item.status)
    const day = String(item.created_at || '').slice(0, 10)
    return matchesTerm && matchesHandling && (category === 'Semua' || item.category === category) && matchesStatus &&
      (className === 'Semua' || reportClass(item) === className) &&
      (counselor === 'Semua' || item.counselor_name === counselor) &&
      (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo) &&
      (archive === 'Semua' || (archive === 'Diarsipkan' ? Boolean(item.archived_at) : !item.archived_at))
  })
  const exportCsv = () => {
    const quote = (value) => { let text = String(value ?? ''); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"` }
    const rows = [['ID Pengaduan', 'Tanggal', 'Pelapor', 'Korban', 'Kategori', 'Terlapor', 'Kronologi', 'Bukti', 'Kelas', 'Guru BK', 'Status', 'Arsip'], ...visible.map((item) => [reportCode(item.id), reportDate(item.created_at), item.reporter_name, item.victim_name, item.category, item.reported_person, item.description, item.evidence_name, reportClass(item), item.counselor_name, reportStatusLabel(item.status), item.archived_at ? 'Ya' : 'Tidak'])]
    const blob = new Blob(['\uFEFF' + rows.map((row) => row.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob); const link = document.createElement('a')
    link.href = url; link.download = 'rekap-pengaduan.csv'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const exportExcel = () => {
    const escapeXml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    const columns = ['ID Pengaduan', 'Tanggal', 'Pelapor', 'Korban', 'Kategori', 'Terlapor', 'Kronologi', 'Bukti', 'Kelas', 'Guru BK', ...(mode === 'handling' ? ['Tanggal Penanganan'] : []), 'Status', 'Arsip']
    const rows = visible.map((item) => [reportCode(item.id), reportDate(item.created_at), item.reporter_name || (item.is_anonymous ? 'Anonim' : '-'), item.victim_name, item.category, item.reported_person, item.description, item.evidence_name, reportClass(item), item.counselor_name, ...(mode === 'handling' ? [item.handled_at ? reportDate(item.handled_at) : '-'] : []), reportStatusLabel(item.status), item.archived_at ? 'Ya' : 'Tidak'])
    const cell = (value) => `<Cell><Data ss:Type="String">${escapeXml(value || '-')}</Data></Cell>`
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Rekap Pengaduan"><Table><Row>${columns.map(cell).join('')}</Row>${rows.map((row) => `<Row>${row.map(cell).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`
    const blob = new Blob(['\uFEFF', xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
    const url = URL.createObjectURL(blob); const link = document.createElement('a')
    link.href = url; link.download = 'rekap-pengaduan.xls'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className="page-section data-pengaduan-page"><div className="page-title-row"><div><div className="eyebrow">PENGELOLAAN LAPORAN</div><h1>{mode === 'handling' ? 'Data Penanganan' : mode === 'print' ? 'Laporan Pengaduan' : 'Data Pengaduan'}</h1><p>{mode === 'handling' ? 'Pantau laporan yang menunggu, diverifikasi, atau sedang ditangani.' : 'Cari, tinjau, ekspor, dan cetak rekap pengaduan.'}</p></div><div className="report-export-actions"><button className="subtle-button" onClick={() => window.print()}>Cetak / PDF</button><button className="primary-button" onClick={exportExcel}>Export Excel</button></div></div>
    <div className="panel report-filters"><label className="report-search"><span>Cari nama atau ID pengaduan</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Contoh: PGD001 atau nama siswa"/></label><label className="report-filter-field"><span>Kategori</span><FilterSelect label="Kategori" value={category} options={['Semua', ...categories]} onChange={setCategory}/></label><label className="report-filter-field"><span>Status</span><FilterSelect label="Status" value={status} options={['Semua', 'Menunggu', 'Diverifikasi', 'Diproses', 'Selesai']} onChange={setStatus}/></label><label className="report-filter-field"><span>Kelas siswa</span><FilterSelect label="Kelas siswa" value={className} options={['Semua', ...classes]} onChange={setClassName}/></label><label className="report-filter-field"><span>Guru BK</span><FilterSelect label="Guru BK" value={counselor} options={['Semua', ...counselors]} onChange={setCounselor}/></label><label className="report-filter-field"><span>Dari tanggal</span><input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)}/></label><label className="report-filter-field"><span>Sampai tanggal</span><input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)}/></label><label className="report-filter-field"><span>Arsip</span><FilterSelect label="Arsip" value={archive} options={['Belum diarsipkan', 'Diarsipkan', 'Semua']} onChange={setArchive}/></label></div>
    <div className="reports-result-count">Menampilkan {visible.length} dari {mode === 'handling' ? handlingReports.length : reports.length} pengaduan</div>
    <div className="panel admin-report-list"><div className="report-table-wrap"><table className="admin-table admin-report-table"><thead><tr><th>ID PENGADUAN</th><th>TANGGAL</th><th>PELAPOR</th><th>KORBAN</th><th>KATEGORI</th><th>TERLAPOR</th><th>KRONOLOGI</th><th>BUKTI</th><th>KELAS</th><th>GURU BK</th>{mode === 'handling' && <th>TANGGAL PENANGANAN</th>}<th>STATUS</th><th>AKSI</th></tr></thead><tbody>{visible.length ? visible.map((item) => <tr key={item.id}><td>{reportCode(item.id)}</td><td>{reportDate(item.created_at)}</td><td>{item.reporter_name || (item.is_anonymous ? 'Anonim' : '-')}</td><td>{item.victim_name || '-'}</td><td>{item.category}</td><td>{item.reported_person || '-'}</td><td className="report-story-cell" title={item.description}>{item.description || '-'}</td><td>{item.evidence_name ? <span className="evidence-present">Ada</span> : 'Tidak ada'}</td><td>{reportClass(item) || '-'}</td><td>{item.counselor_name || 'Belum ditugaskan'}</td>{mode === 'handling' && <td>{item.handled_at ? reportDate(item.handled_at) : '-'}</td>}<td><StatusBadge status={reportStatusLabel(item.status)}/></td><td><div className="report-row-actions"><button className="row-open" onClick={() => onOpen(item)}>Detail</button><button className="row-open" onClick={() => onHistory(item)}>Riwayat</button><button className="row-open" disabled={item.status !== 'Selesai' && !item.archived_at} title={item.status !== 'Selesai' && !item.archived_at ? 'Arsip hanya tersedia untuk laporan selesai' : ''} onClick={() => onArchive(item)}>{item.archived_at ? 'Buka Arsip' : 'Arsipkan'}</button></div></td></tr>) : <tr><td colSpan={mode === 'handling' ? '13' : '12'} className="admin-empty">Tidak ada laporan yang cocok dengan filter.</td></tr>}</tbody></table></div></div>
  </section>
}

export default DataPengaduan
