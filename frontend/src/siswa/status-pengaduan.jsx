import { formatDate, reportCode, reportStatusLabel } from '../utils.js'
import { StatusBadge } from '../shared.jsx'
import './status-pengaduan.css'

const STEPS = [
  { status: 'Masuk', title: 'Menunggu', description: 'Laporan sudah dikirim.' },
  { status: 'Ditinjau', title: 'Diverifikasi', description: 'Laporan sedang diperiksa.' },
  { status: 'Ditangani', title: 'Diproses', description: 'Laporan sedang ditangani Guru BK.' },
  { status: 'Selesai', title: 'Selesai', description: 'Penanganan telah diselesaikan.' },
]

function currentStepIndex(status) {
  const index = STEPS.findIndex((step) => step.status === status)
  return Math.max(index, 0)
}

export default function StatusPengaduanSiswa({ reports, onOpen }) {
  return <section className="page-section student-status-page">
    <div className="student-status-hero">
      <div>
        <span className="eyebrow">PERKEMBANGAN LAPORAN</span>
        <h1>Status Pengaduan</h1>
        <p>Pantau tahapan penanganan setiap pengaduan yang kamu kirim.</p>
      </div>
      <span className="student-status-count">{reports.length} {reports.length === 1 ? 'laporan' : 'laporan'}</span>
    </div>

    <div className="student-status-legend" aria-label="Tahapan status pengaduan">
      {STEPS.map((step, index) => <div className="student-status-legend-step" key={step.status}>
        <span>{String(index + 1).padStart(2, '0')}</span><div><b>{step.title}</b><small>{step.description}</small></div>
      </div>)}
    </div>

    <div className="student-status-list">
      {reports.length ? [...reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((report) => {
        const activeIndex = currentStepIndex(report.status)
        return <article className="student-status-card" key={report.id}>
          <div className="student-status-card-head">
            <div><span className="student-status-id">{reportCode(report.id)}</span><h2>{report.category}</h2><p>Dikirim {formatDate(report.created_at)}</p></div>
            <StatusBadge status={reportStatusLabel(report.status)} />
          </div>
          <ol className="student-status-timeline">
            {STEPS.map((step, index) => <li className={`${index <= activeIndex ? 'reached' : ''} ${index === activeIndex ? 'current' : ''}`} key={step.status}>
              <span className="student-status-marker">{index < activeIndex ? '✓' : index + 1}</span>
              <div><b>{step.title}</b><small>{step.description}</small></div>
            </li>)}
          </ol>
          <button type="button" className="student-status-detail" onClick={() => onOpen(report)}>Lihat detail pengaduan <span aria-hidden="true">→</span></button>
        </article>
      }) : <div className="student-status-empty"><span aria-hidden="true">↗</span><b>Belum ada status pengaduan</b><p>Setelah kamu mengirim laporan, perkembangannya akan tampil di sini.</p></div>}
    </div>
  </section>
}
