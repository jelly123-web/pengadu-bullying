import { useState } from 'react'
import { ROLE_LABEL } from '../utils.js'
import './activity-logs.css'

const formatWhen = (value) => new Intl.DateTimeFormat('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', timeZone:'Asia/Jakarta' }).format(new Date(value))

export default function ActivityLogs({ logs, total, page, onPageChange }) {
  const [query, setQuery] = useState('')
  const matching = logs.filter((log) => [log.user_name, log.user_email, log.action, log.page, log.ip].some((value) => String(value || '').toLowerCase().includes(query.toLowerCase())))
  const totalPages = Math.max(1, Math.ceil(total / 10))
  return <section className="page-section activity-logs-page">
    <header className="page-title-row"><div><span className="eyebrow">AUDIT SISTEM</span><h1>Riwayat Aktivitas</h1><p>Catatan akses halaman dan aktivitas seluruh akun.</p></div><span className="activity-total">{total.toLocaleString('id-ID')} log tercatat</span></header>
    <div className="activity-log-toolbar"><label><span>Cari pengguna, aktivitas, halaman, atau IP</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Contoh: Superadmin, mengubah status, 192.168..."/></label><small>Waktu ditampilkan dalam zona Asia/Jakarta.</small></div>
    <div className="activity-log-list">{matching.length ? matching.map((log) => <article className="activity-log-card" key={log.id}>
      <div className="activity-log-user"><span className="activity-user-avatar">{(log.user_name || '?').slice(0,1).toUpperCase()}</span><div><b>{log.user_name || 'Akun tidak diketahui'}</b><small>{log.user_email || 'Email tidak tersedia'} · {ROLE_LABEL[log.user_role] || log.user_role || 'Peran tidak diketahui'}</small></div></div>
      <div className="activity-log-action"><span className={`activity-event-tag ${log.event_type === 'access' ? 'is-access' : ''}`}>{log.event_type === 'access' ? 'Akses halaman' : 'Aktivitas'}</span><b>{log.action}</b><small>{log.page || 'Halaman tidak tercatat'}{log.method && log.method !== 'VIEW' ? ` · ${log.method} ${log.path}` : ''}{log.response_status ? ` · HTTP ${log.response_status}` : ''}</small></div>
      <div className="activity-log-time"><b>{formatWhen(log.created_at)}</b><small>{log.ip || 'IP tidak tersedia'}</small></div>
      <div className="activity-log-location">{log.latitude !== null && log.latitude !== undefined && log.longitude !== null && log.longitude !== undefined && Number.isFinite(Number(log.latitude)) && Number.isFinite(Number(log.longitude)) ? <><b>{Number(log.latitude).toFixed(6)}, {Number(log.longitude).toFixed(6)}</b><a href={`https://www.openstreetmap.org/?mlat=${log.latitude}&mlon=${log.longitude}#map=16/${log.latitude}/${log.longitude}`} target="_blank" rel="noreferrer">Lihat peta</a></> : <span>Koordinat tidak tersedia</span>}</div>
    </article>) : <div className="activity-log-empty"><b>{logs.length ? 'Tidak ada log yang cocok.' : 'Belum ada aktivitas tercatat.'}</b><p>Akses halaman dan aksi akun akan muncul di sini.</p></div>}</div>
    <footer className="activity-log-pagination"><span>Menampilkan {total ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, total)} dari {total} aktivitas · Halaman {page} dari {totalPages}</span><div><button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Sebelumnya</button><button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Berikutnya</button></div></footer>
  </section>
}
