import { useEffect, useRef, useState } from 'react'
import './backup-sistem.css'

export default function BackupSistem({ onBackup, onRestore }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)

  useEffect(() => {
    if (!message && !error) return undefined
    const timer = window.setTimeout(() => { setMessage(''); setError('') }, 4000)
    return () => window.clearTimeout(timer)
  }, [message, error])

  const createBackup = async () => {
    setBusy('backup'); setError(''); setMessage('')
    try {
      const backup = await onBackup()
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `backup-ruang-aman-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage(`Backup berhasil dibuat (${Object.values(backup.data || {}).reduce((sum, rows) => sum + rows.length, 0)} baris data).`)
    } catch (err) { setError(err.message || 'Backup gagal dibuat.') }
    finally { setBusy('') }
  }

  const selectFile = async (selected) => {
    setError(''); setMessage(''); setFile(null)
    if (!selected) return
    if (selected.size > 48 * 1024 * 1024) { setError('Ukuran file maksimal 48 MB.'); if (inputRef.current) inputRef.current.value = ''; return }
    try {
      const parsed = JSON.parse(await selected.text())
      if (parsed.format !== 'ruang-aman-backup' || parsed.version !== 1 || !parsed.data) throw new Error('Format file bukan backup Ruang Aman yang didukung.')
      setFile({ name: selected.name, backup: parsed })
    } catch (err) { setError(err.message || 'File backup tidak dapat dibaca.') }
  }

  const restore = async () => {
    if (!file) return
    const rowCount = Object.values(file.backup.data).reduce((sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0), 0)
    if (!window.confirm(`Gabungkan/update ${rowCount} baris dari “${file.name}”? Data yang tidak ada di file tetap dipertahankan.`)) return
    setBusy('restore'); setError(''); setMessage('')
    try {
      const result = await onRestore(file.backup)
      setMessage(result.message)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
    } catch (err) { setError(err.message || 'Restore gagal diproses.') }
    finally { setBusy('') }
  }

  const rowCount = file ? Object.values(file.backup.data).reduce((sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0), 0) : 0
  return <section className="page-section backup-sistem-page">
    <div className="page-title-row"><div><div className="eyebrow">PEMELIHARAAN SISTEM</div><h1>Backup Sistem</h1><p>Buat salinan data aplikasi atau gabungkan data dari file backup.</p></div></div>
    {message && <div className="backup-message">✓ {message}</div>}{error && <div className="backup-error">{error}</div>}
    <div className="backup-grid">
      <article className="panel backup-card"><span className="backup-icon">↓</span><h2>Backup database</h2><p>Unduh satu file JSON berisi akun, kelas, kategori, pengaduan, riwayat penanganan, pengumuman, dan pengaturan aplikasi.</p><button className="primary-button" disabled={Boolean(busy)} onClick={createBackup}>{busy === 'backup' ? 'Menyiapkan backup...' : 'Unduh backup'}</button></article>
      <article className="panel backup-card"><span className="backup-icon">↻</span><h2>Restore / gabungkan data</h2><p>Pilih file backup Ruang Aman. Data dengan ID yang sama akan diperbarui, data baru akan ditambahkan, dan data lain tetap dipertahankan.</p>{file && <div className="backup-file-info"><b>{file.name}</b><small>{rowCount} baris siap diproses · backup {file.backup.createdAt ? new Date(file.backup.createdAt).toLocaleString('id-ID') : 'tanpa tanggal'}</small></div>}<div className="backup-restore-actions"><label className="backup-file-picker">Pilih file backup<input ref={inputRef} type="file" accept=".json,application/json" onChange={(event) => selectFile(event.target.files?.[0])}/></label><button className="primary-button" disabled={!file || Boolean(busy)} onClick={restore}>{busy === 'restore' ? 'Memproses restore...' : 'Gabungkan / update data'}</button></div></article>
    </div>
    <div className="backup-notice"><b>Data tetap terlindungi</b><p>Proses restore tidak menghapus atau mengganti seluruh database. Operasi dijalankan sebagai satu transaksi; jika ada data yang gagal diproses, perubahan restore dibatalkan. File backup berisi data pribadi dan informasi laporan, jadi simpan di tempat yang aman.</p></div>
  </section>
}
