import { formatDate } from '../utils.js'
import './pengumuman-siswa.css'

export default function PengumumanSiswa({ announcements = [] }) {
  return <section className="page-section student-announcements-page">
    <header className="student-info-hero"><div><span className="student-info-eyebrow">INFORMASI SEKOLAH</span><h1>Pengumuman</h1><p>Informasi edukasi anti-bullying, kegiatan sekolah, dan layanan Bimbingan Konseling.</p></div><span className="student-info-count">{announcements.length} pengumuman</span></header>
    <div className="student-announcement-list">{announcements.length ? announcements.map((item) => <article className="student-announcement-card" key={item.id}><div className="student-announcement-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 11 18-5v12L3 13z"/><path d="M7 14v5a2 2 0 0 0 2 2h2l-1-6M21 10a3 3 0 0 1 0 6"/></svg></div><div className="student-announcement-content"><div className="student-announcement-meta"><span>{item.audience === 'siswa' ? 'Untuk siswa' : 'Informasi sekolah'}</span><time dateTime={item.updated_at || item.created_at}>{formatDate(item.updated_at || item.created_at)}</time></div><h2>{item.title}</h2><p>{item.body}</p></div></article>) : <div className="student-announcement-empty"><span aria-hidden="true">i</span><b>Belum ada pengumuman</b><p>Pengumuman dari sekolah dan Guru BK akan muncul di sini.</p></div>}</div>
  </section>
}
