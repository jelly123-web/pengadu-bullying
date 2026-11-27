import { formatDateTime } from '../utils.js'
import './dashboard.css'
import './guru-activity.css'

const TYPE_INFO = {
  report_new: { label: 'Pengaduan baru', tone: 'report', target: 'incoming' },
  verification: { label: 'Perlu verifikasi', tone: 'verify', target: 'incoming' },
  counseling: { label: 'Jadwal konseling', tone: 'counseling', target: 'counseling' },
  report_update: { label: 'Perubahan pengaduan', tone: 'update', target: 'handling' },
  announcement: { label: 'Pengumuman', tone: 'update', target: 'announcements' },
}

function NotificationIcon({ type }) {
  if (type === 'announcement') return <><path d="m3 11 18-5-5 16-4-7-9-4Z"/><path d="m12 15 4-4"/></>
  if (type === 'counseling') return <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>
  if (type === 'verification') return <><path d="M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>
  if (type === 'report_update') return <><path d="M4 5h16v12H8l-4 3z"/><path d="M8 9h8M8 13h5"/></>
  return <><path d="M7 3h8l4 4v14H5V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h5"/></>
}

export default function GuruBkNotifications({ notifications = [], onRead, onIncoming, onHandling, onCounseling, onAnnouncements }) {
  const unreadByType = notifications.reduce((counts, item) => { counts[item.type] = (counts[item.type] || 0) + 1; return counts }, {})
  const openTarget = (target) => ({ incoming: onIncoming, handling: onHandling, counseling: onCounseling, announcements: onAnnouncements })[target]?.()
  const openNotification = (item, target) => Promise.resolve(onRead?.(item)).finally(() => openTarget(target))
  return <section className="guru-bk-dashboard guru-bk-activity-page guru-bk-notifications-page">
    <header className="guru-bk-welcome"><div className="welcome-copy"><div className="eyebrow">PEMBARUAN LAYANAN BK</div><h1>Notifikasi</h1><p>Pengaduan baru, laporan yang perlu diperiksa, jadwal konseling, dan perubahan informasi.</p></div><span className="guru-activity-count">{notifications.length} notifikasi</span></header>
    <div className="guru-notification-summary">{[
      ['report_new','Pengaduan baru'],['verification','Perlu verifikasi'],['counseling','Jadwal konseling'],['report_update','Perubahan laporan'],['announcement','Pengumuman'],
    ].map(([type,label]) => <article className={`guru-notification-stat stat-${TYPE_INFO[type].tone}`} key={type}><span>{label}</span><b>{unreadByType[type] || 0}</b></article>)}</div>
    <section className="guru-notification-list">{notifications.length ? notifications.map((item,index) => {
      const info = TYPE_INFO[item.type] || TYPE_INFO.report_update
      return <button type="button" className="guru-notification-item" key={`${item.type}-${item.created_at}-${item.report_id || item.session_id || index}`} onClick={() => openNotification(item, info.target)}>
        <span className={`guru-notification-icon tone-${info.tone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><NotificationIcon type={item.type}/></svg></span>
        <div className="guru-notification-copy"><div><span className={`guru-notification-tag tone-${info.tone}`}>{info.label}</span>{item.report_code && <span className="guru-notification-code">{item.report_code}</span>}</div><b>{item.type === 'report_new' ? `${item.actor_name || 'Anonim'} mengirim pengaduan.` : item.message}</b><small>{item.type === 'report_new' ? 'Siswa pelapor' : item.actor_name || 'Ruang Aman'} · {formatDateTime(item.created_at)}</small></div>
        <span className="guru-notification-open-label">{info.target === 'counseling' ? 'Lihat jadwal' : info.target === 'incoming' ? 'Buka pengaduan' : info.target === 'announcements' ? 'Lihat pengumuman' : 'Lihat penanganan'}</span>
      </button>
    }) : <div className="guru-activity-empty"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><b>Belum ada notifikasi</b><p>Notifikasi pengaduan dan jadwal akan muncul di sini saat ada pembaruan.</p></div>}</section>
  </section>
}
