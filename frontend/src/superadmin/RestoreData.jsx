import './restore-data.css'
import { useEffect, useState } from 'react'

const dateTime = (value) => {
  if (!value) return 'Tidak tercatat'
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(value))
}

export default function RestoreData({ items, onRestore, onPermanentDelete }) {
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(items.length / 10))
  const visibleItems = items.slice((page - 1) * 10, page * 10)
  useEffect(() => { if (page > totalPages) setPage(totalPages) }, [page, totalPages])
  return <section className="page-section restore-data-page">
    <header className="page-title-row restore-heading"><div><span className="eyebrow">PEMULIHAN DATA</span><h1>Restore Data</h1><p>Pulihkan data yang dihapus dan lihat informasi penghapusannya.</p></div><span className="restore-count">{items.length} data terhapus</span></header>
    {!items.length ? <div className="restore-empty"><span aria-hidden="true">✓</span><h2>Semua data aman</h2><p>Belum ada data yang dihapus.</p></div> : <div className="restore-list">
      {visibleItems.map((item) => <article className="restore-item" key={`${item.entity}-${item.id}`}>
        <div className="restore-item-main"><span className="restore-kind">{item.entity.replaceAll('_', ' ')}</span><h2>{item.label}</h2>{item.detail && <p>{item.detail}</p>}<small>Dibuat: {dateTime(item.created_at)}</small></div>
        <div className="restore-delete-meta"><b>Dihapus oleh {item.deleted_by_name || 'Tidak diketahui'}</b><span>{dateTime(item.deleted_at)}</span><span>IP: {item.deleted_ip || 'Tidak tercatat'}</span></div>
        <div className="restore-actions"><button className="restore-button" type="button" aria-label={`Pulihkan ${item.label}`} title="Pulihkan" onClick={() => onRestore(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg></button><button className="restore-delete-button" type="button" aria-label={`Hapus permanen ${item.label}`} title="Hapus permanen" onClick={() => onPermanentDelete(item)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></button></div>
      </article>)}
    </div>}
    {items.length > 10 && <footer className="restore-pagination"><span>Menampilkan {(page - 1) * 10 + 1}–{Math.min(page * 10, items.length)} dari {items.length} data · Halaman {page} dari {totalPages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Sebelumnya</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Berikutnya</button></div></footer>}
  </section>
}
