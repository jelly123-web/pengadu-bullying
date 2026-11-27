import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatDate, formatDateTime, reportCode } from '../utils.js'
import './dashboard.css'
import './riwayat-penanganan.css'

function HandlingDetail({ report, onClose }) {
  const notes = Array.isArray(report.handling_notes) ? report.handling_notes : []
  const history = Array.isArray(report.handling_history) ? report.handling_history : []
  return createPortal(<div className="guru-history-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="guru-history-modal" role="dialog" aria-modal="true" aria-labelledby="guru-history-title">
      <button className="guru-history-close" type="button" onClick={onClose} aria-label="Tutup"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>
      <header className="guru-history-modal-head"><span>DETAIL PENANGANAN · {reportCode(report.id)}</span><h2 id="guru-history-title">{report.title || report.category || 'Detail pengaduan'}</h2><p>Selesai ditangani pada {formatDateTime(report.completed_at || report.handled_at)}</p></header>
      <div className="guru-history-detail-grid">
        <div><small>PELAPOR</small><b>{report.reporter_name || (report.is_anonymous ? 'Anonim' : '-')}</b></div>
        <div><small>KELAS</small><b>{report.reporter_class || '-'}</b></div>
        <div><small>KORBAN</small><b>{report.victim_name || '-'}</b></div>
        <div><small>TERLAPOR</small><b>{report.reported_person || '-'}</b></div>
        <div><small>KATEGORI</small><b>{report.category || '-'}</b></div>
        <div><small>TANGGAL LAPORAN</small><b>{formatDate(report.created_at)}</b></div>
      </div>
      <section className="guru-history-story"><h3>Kronologi pengaduan</h3><p>{report.description || 'Tidak ada kronologi yang dicatat.'}</p></section>
      <section className="guru-history-outcomes"><h3>Hasil tindak lanjut</h3>{notes.length ? notes.map((note) => <article key={note.id}><p>{note.note}</p><small>{formatDateTime(note.created_at)}{note.author_name ? ` · ${note.author_name}` : ''}</small></article>) : <p className="guru-history-no-notes">Belum ada catatan tindak lanjut pada laporan ini.</p>}</section>
      <section className="guru-history-events"><h3>Riwayat penanganan</h3>{history.length ? history.map((entry, index) => <article key={`${entry.created_at}-${index}`}><span className="guru-history-dot"/><div><b>{entry.description}</b><small>{formatDateTime(entry.created_at)}{entry.actor_name ? ` · ${entry.actor_name}` : ''}</small></div></article>) : <p className="guru-history-no-notes">Riwayat penanganan belum tersedia.</p>}</section>
      <footer className="guru-history-footer"><button type="button" onClick={onClose}>Tutup</button></footer>
    </section>
  </div>, document.body)
}

export default function GuruBkHandlingHistory({ reports }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('id')
    if (!needle) return reports
    return reports.filter((report) => [reportCode(report.id), report.title, report.reporter_name, report.victim_name, report.reported_person, report.category, report.reporter_class]
      .filter(Boolean).some((value) => String(value).toLocaleLowerCase('id').includes(needle)))
  }, [reports, query])

  return <section className="guru-bk-dashboard guru-bk-history">
    <header className="guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">LAYANAN BIMBINGAN KONSELING</div><h1>Riwayat Penanganan</h1><p>Telusuri pengaduan yang sudah selesai ditangani beserta hasil tindak lanjutnya.</p></div><span className="guru-history-total">{reports.length} laporan selesai</span></header>
    <section className="panel guru-history-panel">
      <div className="guru-history-toolbar"><div><h2>Pengaduan selesai</h2><p>Cari berdasarkan ID, nama pelapor, korban, terlapor, atau kategori.</p></div><label className="guru-history-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari riwayat pengaduan..." aria-label="Cari riwayat pengaduan"/>{query && <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">×</button>}</label></div>
      <div className="guru-history-list">{filtered.length ? filtered.map((report) => <article className="guru-history-row" key={report.id}>
        <span className="guru-history-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20H7z"/><path d="M14 3.5v4h4M10 12h5M10 15.5h5"/></svg></span>
        <div className="guru-history-main"><div className="guru-history-title-line"><b>{report.title || report.category || 'Pengaduan'}</b><span>{reportCode(report.id)}</span></div><p>{report.reporter_name || (report.is_anonymous ? 'Anonim' : 'Pelapor')} · Korban: {report.victim_name || '-'} · Terlapor: {report.reported_person || '-'}</p><small>{report.category || 'Tanpa kategori'}{report.reporter_class ? ` · ${report.reporter_class}` : ''} · Selesai {formatDateTime(report.completed_at || report.handled_at)}</small></div>
        <span className="guru-history-done">Selesai</span><button className="guru-history-detail-button" type="button" onClick={() => setSelected(report)}>Lihat detail</button>
      </article>) : <div className="guru-history-empty"><span className="guru-history-empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></span><b>{query ? 'Riwayat tidak ditemukan' : 'Belum ada penanganan selesai'}</b><p>{query ? 'Coba kata kunci atau ID pengaduan yang lain.' : 'Pengaduan yang ditandai selesai oleh Guru BK akan muncul di sini.'}</p></div>}</div>
      <div className="guru-history-result">Menampilkan {filtered.length} dari {reports.length} laporan selesai</div>
    </section>
    {selected && <HandlingDetail report={selected} onClose={() => setSelected(null)} />}
  </section>
}
