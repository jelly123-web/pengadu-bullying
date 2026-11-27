export const ROLE_LABEL = { siswa: 'Siswa', guru_bk: 'Guru BK', superadmin: 'Superadmin' }
export const STATUS = ['Masuk', 'Ditinjau', 'Ditangani', 'Selesai']

export function reportStatusLabel(status) { return ({ Masuk: 'Menunggu', Ditinjau: 'Diverifikasi', Ditangani: 'Diproses', Selesai: 'Selesai' })[status] || status }

export function reportCode(id) { return `PGD${String(id).padStart(3, '0')}` }

export function reportDate(date) { return date ? new Date(date).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-' }

export function statusClass(status) { return ({ Masuk: 'pending', Menunggu: 'pending', Diverifikasi: 'review', Ditinjau: 'review', Diproses: 'review', Ditangani: 'handling', Selesai: 'done' })[status] || 'pending' }

export function formatDate(date) { return date ? new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Tanggal tidak dicantumkan' }

export function formatDateTime(date) { return date ? new Date(date).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-' }
