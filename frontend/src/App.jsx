import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, Archive, ArrowRight, Bell, BookOpen, CalendarDays, ClipboardCheck, Database, Eye, EyeOff, FileText, Heart, History, LayoutDashboard, LineChart, LockKeyhole, Mail, MessageCircle, Megaphone, RotateCcw, Settings, ShieldCheck, Tags, Users, UserRound } from 'lucide-react'
import { ROLE_LABEL, STATUS, formatDate, formatDateTime, reportStatusLabel, reportCode, statusClass } from './utils.js'
import { Field, StatusBadge } from './shared.jsx'
import StudentReportForm from './StudentReportForm.jsx'
import ComboSelect from './ComboSelect.jsx'
import { AnnouncementNotices, Announcements as Pengumuman } from './Pengumuman.jsx'
import { SuperadminDashboard } from './superadmin/Dashboard.jsx'
import { StudentDashboard } from './siswa/Dashboard.jsx'
import { GuruBkDashboard } from './guru-bk/Dashboard.jsx'
import Pengaduan from './Pengaduan.jsx'
import DataPengaduan from './superadmin/DataPengaduan.jsx'
import DataPenanganan from './Data Penanganan.jsx'
import Laporan from './Laporan.jsx'
import ManajemenKelas from './superadmin/daftar-kelas/ManajemenKelas.jsx'
import KategoriBullying from './superadmin/KategoriBullying.jsx'
import { GuruBkNotificationBell, NotificationBell, NotificationCenter } from './Notifikasi.jsx'
import { StudentNotificationBell } from './siswa/notifikasi-siswa.jsx'
import NotifikasiSiswa from './siswa/notifikasi-siswa.jsx'
import PengumumanSiswa from './siswa/pengumuman-siswa.jsx'
import EditProfil from './Edit Profil.jsx'
import AppSettings from './superadmin/AppSettings.jsx'
import Logout from './Logout.jsx'
import { pageFromPath, pathForPage } from './routes.js'
import KelolaPengguna from './superadmin/KelolaPengguna.jsx'
import BackupSistem from './superadmin/BackupSistem.jsx'
import RestoreData from './superadmin/RestoreData.jsx'
import ActivityLogs from './superadmin/ActivityLogs.jsx'
import GuruBkIncomingReports from './guru-bk/incoming-reports.jsx'
import GuruBkHandling from './guru-bk/penanganan.jsx'
import GuruBkCounseling from './guru-bk/konseling.jsx'
import GuruBkHandlingHistory from './guru-bk/riwayat-penanganan.jsx'
import GuruBkReports from './guru-bk/laporan-guru-bk.jsx'
import GuruBkAnnouncements from './guru-bk/pengumuman-guru-bk.jsx'
import GuruBkNotifications from './guru-bk/notifikasi-guru-bk.jsx'
import RiwayatPengaduan from './siswa/riwayat-pengaduan.jsx'
import StatusPengaduanSiswa from './siswa/status-pengaduan.jsx'
import ChatGuruBk from './siswa/chat-guru-bk.jsx'
import ChatSiswa from './guru-bk/chat-siswa.jsx'
import JadwalKonseling from './siswa/jadwal-konseling.jsx'
import ProfilSiswa from './siswa/profil-siswa.jsx'
import './App.css'
import './login-page.css'
import './sidebar.css'
import './notifikasi.css'
import './superadmin/halaman-animasi.css'
import './modal-overlays.css'
import './app-customization.css'
import './superadmin/guru-bk-app-theme.css'
import './branding-consistency.css'

const DEMOS = {
  siswa: { email: 'siswa@buli.com', password: 'siswa' },
  guru_bk: { email: 'gurubk@buli.com', password: 'gurubk' },
  superadmin: { email: 'superadmin@buli.com', password: 'superadmin' },
}
const NAV = [
  { id: 'overview', label: 'Dashboard', icon: 'D' },
  { id: 'reports', label: 'Pengaduan', icon: 'P', roles: ['siswa'] },
  { id: 'report-history', label: 'Riwayat Pengaduan', icon: 'H', roles: ['siswa'] },
  { id: 'report-status', label: 'Status Pengaduan', icon: 'T', roles: ['siswa'] },
  { id: 'student-chat', label: 'Chat Guru BK', icon: 'M', roles: ['siswa'] },
  { id: 'student-counseling', label: 'Jadwal Konseling', icon: 'C', roles: ['siswa'] },
  { id: 'student-announcements', label: 'Pengumuman', icon: '!', roles: ['siswa'] },
  { id: 'student-notifications', label: 'Notifikasi', icon: 'N', roles: ['siswa'] },
  { id: 'student-profile', label: 'Profil', icon: 'U', roles: ['siswa'] },
  { id: 'incoming-reports', label: 'Pengaduan Masuk', icon: 'P', roles: ['guru_bk'] },
  { id: 'guru-handling', label: 'Penanganan', icon: 'T', roles: ['guru_bk'] },
  { id: 'counseling', label: 'Konseling', icon: 'C', roles: ['guru_bk'] },
  { id: 'handling-history', label: 'Riwayat Penanganan', icon: 'H', roles: ['guru_bk'] },
  { id: 'guru-reports', label: 'Laporan', icon: 'L', roles: ['guru_bk'] },
  { id: 'guru-announcements', label: 'Pengumuman', icon: '!', roles: ['guru_bk'] },
  { id: 'guru-notifications', label: 'Notifikasi', icon: 'N', roles: ['guru_bk'] },
  { id: 'guru-chat', label: 'Chat Siswa', icon: 'M', roles: ['guru_bk'] },
  { id: 'classes', label: 'Daftar Kelas', icon: 'K', roles: ['superadmin'] },
  { id: 'users', label: 'Kelola Pengguna', icon: 'U', roles: ['superadmin'] },
  { id: 'backup', label: 'Backup Sistem', icon: 'B', roles: ['superadmin'] },
  { id: 'restore', label: 'Restore Data', icon: 'R', roles: ['superadmin'] },
  { id: 'activity-logs', label: 'Riwayat Aktivitas', icon: 'H', roles: ['superadmin'] },
  { id: 'admin-reports', label: 'Data Pengaduan', icon: 'P', roles: ['superadmin'] },
  { id: 'handling', label: 'Data Penanganan', icon: 'T', roles: ['superadmin'] },
  { id: 'categories', label: 'Kategori Bullying', icon: 'C', roles: ['superadmin'] },
  { id: 'admin-summary', label: 'Laporan', icon: 'L', roles: ['superadmin'] },
  { id: 'notifications', label: 'Notifikasi', icon: 'N', roles: ['superadmin'] },
  { id: 'announcements', label: 'Pengumuman', icon: '!', roles: ['superadmin'] },
]

const NAV_ICONS = {
  overview: LayoutDashboard, reports: FileText, classes: BookOpen, users: Users,
  backup: Database, restore: RotateCcw, 'activity-logs': History,
  'report-history': History, 'report-status': Activity, 'student-chat': MessageCircle,
  'guru-chat': MessageCircle, 'student-counseling': CalendarDays, counseling: CalendarDays,
  handling: ClipboardCheck, 'incoming-reports': FileText, 'guru-handling': ClipboardCheck,
  'handling-history': History, 'guru-reports': LineChart,
  'admin-summary': LineChart, categories: Tags, notifications: Bell,
  'student-notifications': Bell, 'guru-notifications': Bell,
  announcements: Megaphone, settings: UserRound, 'app-settings': Settings,
  'report-archive': Archive, 'secure-access': ShieldCheck,
}

function NavigationIcon({ id }) {
  const Icon = NAV_ICONS[id] || FileText
  return <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('ngadu_token'))
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ngadu_user') || 'null') } catch { return null }
  })
  const [page, setPage] = useState(() => pageFromPath(window.location.pathname))
  const [reports, setReports] = useState([])
  const [counselingStudents, setCounselingStudents] = useState([])
  const [counselingSessions, setCounselingSessions] = useState([])
  const [handledReports, setHandledReports] = useState([])
  const [users, setUsers] = useState([])
  const [adminDashboard, setAdminDashboard] = useState(null)
  const [announcements, setAnnouncements] = useState([])
  const [schoolClasses, setSchoolClasses] = useState([])
  const [restoreItems, setRestoreItems] = useState([])
  const [studentBannerImage, setStudentBannerImage] = useState('')
  const [appSettings, setAppSettings] = useState({ school_name: 'SMP Harapan Bangsa', bk_email: 'bk@sekolah.sch.id', bk_hours: 'Senin-Jumat, 08.00-15.00', app_name: 'Ruang Aman', logo_data_url: '', background_color: '#ffffff', primary_color: '#287a62', sidebar_color: '#ffffff' })
  const [bullyingCategories, setBullyingCategories] = useState([])
  const [notifications, setNotifications] = useState([])
  const [guruNotifications, setGuruNotifications] = useState([])
  const [guruChatUnread, setGuruChatUnread] = useState(0)
  const [studentNotifications, setStudentNotifications] = useState([])
  const [studentChatUnread, setStudentChatUnread] = useState(0)
  const reportSyncVersion = useRef(0)
  const [stats, setStats] = useState({ total: 0, statuses: {}, recent: [] })
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [initialReportCategory, setInitialReportCategory] = useState('')
  const openReportForm = (category = '') => { setInitialReportCategory(category); setShowForm(true) }
  const [selected, setSelected] = useState(null)
  const [historyReport, setHistoryReport] = useState(null)
  const [reportHistory, setReportHistory] = useState([])
  const [filter, setFilter] = useState('Semua')
  const [auditLogs, setAuditLogs] = useState([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditPage, setAuditPage] = useState(1)
  const [geo, setGeo] = useState(null)
  const [geoStatus, setGeoStatus] = useState(token ? 'asking' : 'idle')
  const [locationBannerDismissed, setLocationBannerDismissed] = useState(() => sessionStorage.getItem('ngadu_location_banner_dismissed') === '1')
  const [lastAccessLog, setLastAccessLog] = useState('')

  const request = useCallback(async (path, options = {}) => {
    const { anonymous = false, ...fetchOptions } = options
    let response
    try {
      response = await fetch(path, {
        ...fetchOptions,
        headers: { 'Content-Type': 'application/json', ...(!anonymous && token ? { Authorization: `Bearer ${token}` } : {}), 'X-App-Page': page, ...(geo ? { 'X-Geo-Latitude': String(geo.latitude), 'X-Geo-Longitude': String(geo.longitude) } : {}), ...fetchOptions.headers },
      })
    } catch {
      throw new Error('API belum tersambung. Pastikan backend berjalan dan koneksi PostgreSQL berhasil.')
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const error = new Error(data.message || `API belum siap (HTTP ${response.status}). Periksa terminal backend.`)
      error.status = response.status
      throw error
    }
    return data
  }, [geo, page, token])

  useEffect(() => {
    if (token) return undefined
    let active = true
    request('/api/app/settings').then(({ settings }) => { if (active) setAppSettings(settings) }).catch(() => {})
    return () => { active = false }
  }, [token, request])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!error) return undefined
    const timer = window.setTimeout(() => setError(''), 5000)
    return () => window.clearTimeout(timer)
  }, [error])

  const navigateTo = (nextPage, { replace = false } = {}) => {
    setPage(nextPage)
    const nextPath = pathForPage(nextPage)
    if (window.location.pathname !== nextPath) {
      const method = replace ? 'replaceState' : 'pushState'
      window.history[method]({ page: nextPage }, '', nextPath)
    }
  }

  useEffect(() => {
    if (!user) {
      if (page !== 'login') setPage('login')
      if (window.location.pathname !== pathForPage('login')) window.history.replaceState({ page: 'login' }, '', pathForPage('login'))
      return
    }
    if (page === 'login') {
      navigateTo('overview', { replace: true })
      return
    }
    const currentNav = NAV.find((item) => item.id === page)
    if (currentNav?.roles && !currentNav.roles.includes(user.role)) {
      navigateTo('overview', { replace: true })
      return
    }
    if (window.location.pathname !== pathForPage(page)) window.history.replaceState({ page }, '', pathForPage(page))
  }, [user, page])

  useEffect(() => {
    if (!user) return
    const accessKey = `${user.id}:${page}`
    if (lastAccessLog === accessKey) return
    setLastAccessLog(accessKey)
    const pageLabel = NAV.find((item) => item.id === page)?.label || (page === 'settings' ? 'Edit Profil' : page === 'app-settings' ? 'Pengaturan Aplikasi' : page)
    request('/api/audit/access', { method: 'POST', body: JSON.stringify({ page: pageLabel, path: pathForPage(page) }) })
      .then(async () => {
        if (page === 'activity-logs' && user.role === 'superadmin') {
          const data = await request('/api/admin/audit-logs?page=1&limit=10')
          setAuditLogs(data.logs)
          setAuditTotal(data.total)
          setAuditPage(data.page)
        }
      })
      .catch((err) => setError(err.message))
  }, [user?.id, page, geoStatus, request])

  useEffect(() => {
    if (!token || user?.role !== 'superadmin' || page !== 'activity-logs') return undefined
    const timer = window.setInterval(() => {
      request(`/api/admin/audit-logs?page=${auditPage}&limit=10`).then((data) => {
        setAuditLogs(data.logs)
        setAuditTotal(data.total)
      }).catch((err) => setError(err.message))
    }, 15000)
    return () => window.clearInterval(timer)
  }, [token, user?.role, page, auditPage, request])

  useEffect(() => {
    document.title = appSettings.app_name || 'Ruang Aman'
  }, [page, appSettings.app_name])

  useEffect(() => {
    const onPopState = () => setPage(pageFromPath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const requestBrowserLocation = useCallback(() => {
    if (!navigator.geolocation) { setGeoStatus('unavailable'); return }
    setGeoStatus('asking')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setGeo({ latitude: coords.latitude, longitude: coords.longitude })
      setGeoStatus('granted')
    }, (locationError) => {
      setGeo(null)
      setGeoStatus(locationError.code === 1 ? 'denied' : 'unavailable')
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 5 * 60 * 1000 })
  }, [])

  useEffect(() => {
    if (token) requestBrowserLocation()
    else { setGeo(null); setGeoStatus('idle') }
  }, [token, requestBrowserLocation])

  const refresh = useCallback(async (role = user?.role) => {
    if (!token) return
    const reportsVersion = reportSyncVersion.current
    // The dashboard does not depend on the class list. Older running API
    // containers may still reject the student class-list request, so do not
    // let that optional data block an otherwise valid student login.
    const classRequest = request('/api/classes').catch((err) => {
      if (['siswa', 'guru_bk'].includes(role) && err.status === 403) return { classes: [] }
      throw err
    })
    const [dash, reportData, announcementData, categoryData, publicSettings, classData] = await Promise.all([request('/api/dashboard'), request('/api/reports'), request('/api/announcements'), request('/api/categories'), request('/api/app/settings'), classRequest])
    setStats(dash)
    if (reportsVersion === reportSyncVersion.current) setReports(reportData.reports)
    setAnnouncements(announcementData.announcements)
    setBullyingCategories(categoryData.categories)
    setAppSettings(publicSettings.settings)
    setSchoolClasses(classData.classes || [])
    if (role === 'superadmin') {
      const [userData, adminData, notificationData] = await Promise.all([request('/api/users'), request('/api/admin/dashboard'), request('/api/admin/notifications')])
      setUsers(userData.users)
      setAdminDashboard(adminData)
      setNotifications(notificationData.notifications)
    } else if (role === 'guru_bk') {
      const [notificationData, conversationsData] = await Promise.all([request('/api/guru-bk/notifications'), request('/api/guru-bk/chat/conversations')])
      setGuruNotifications(notificationData.notifications || [])
      setGuruChatUnread((conversationsData.conversations || []).reduce((total, conversation) => total + Number(conversation.unread_count || 0), 0))
    } else if (role === 'siswa') {
      const notificationData = await request('/api/student/notifications')
      setStudentNotifications(notificationData.notifications || [])
      setStudentChatUnread(Number(notificationData.unreadChatCount || 0))
    }
  }, [request, token, user?.role])

  useEffect(() => {
    if (!token || !['superadmin', 'guru_bk'].includes(user?.role)) return undefined
    const poll = () => {
      const path = user.role === 'superadmin' ? '/api/admin/notifications' : '/api/guru-bk/notifications'
      request(path).then((data) => {
        if (user.role === 'superadmin') setNotifications(data.notifications || [])
        else setGuruNotifications(data.notifications || [])
      }).catch(() => {})
      if (user.role === 'guru_bk') request('/api/guru-bk/chat/conversations').then((data) => setGuruChatUnread((data.conversations || []).reduce((total, conversation) => total + Number(conversation.unread_count || 0), 0))).catch(() => {})
    }
    const timer = window.setInterval(poll, 15000)
    return () => window.clearInterval(timer)
  }, [token, user?.role, request])

  const loadCounseling = useCallback(async () => {
    const [studentData, sessionData] = await Promise.all([
      request('/api/counseling/students'),
      request('/api/counseling/sessions'),
    ])
    setCounselingStudents(studentData.students || [])
    setCounselingSessions(sessionData.sessions || [])
  }, [request])

  useEffect(() => {
    if (!token || user?.role !== 'guru_bk' || page !== 'counseling') return
    loadCounseling().catch((err) => setError(err.message))
    const sync = () => {
      if (document.visibilityState === 'visible') loadCounseling().catch((err) => setError(err.message))
    }
    const timer = window.setInterval(sync, 5000)
    window.addEventListener('focus', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [token, user?.role, page, loadCounseling])

  useEffect(() => {
    if (!token || user?.role !== 'guru_bk' || page !== 'handling-history') return
    request('/api/guru-bk/handled-reports').then((data) => setHandledReports(data.reports || [])).catch((err) => setError(err.message))
  }, [token, user?.role, page, request])

  useEffect(() => {
    if (!token || user?.role !== 'guru_bk') return undefined
    if (page === 'guru-announcements') {
      const loadAnnouncements = () => request('/api/announcements').then((data) => setAnnouncements(data.announcements || [])).catch((err) => setError(err.message))
      loadAnnouncements()
      const timer = window.setInterval(loadAnnouncements, 30000)
      return () => window.clearInterval(timer)
    }
    if (page !== 'guru-notifications') return undefined
    const load = () => request('/api/guru-bk/notifications').then((data) => setGuruNotifications(data.notifications || [])).catch((err) => setError(err.message))
    load()
    const timer = window.setInterval(load, 30000)
    return () => window.clearInterval(timer)
  }, [token, user?.role, page, request])

  useEffect(() => {
    if (!token) { setLoading(false); return }
    let alive = true
    request('/api/auth/me').then(({ user: current }) => {
      if (!alive) return
      setUser(current)
      return refresh(current.role)
    }).catch((err) => {
      if (!alive) return
      // Kegagalan jaringan/API sementara tidak boleh mengakhiri sesi. Hanya
      // token yang ditolak server (401/403) yang menghapus sesi tersimpan.
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem('ngadu_token')
        localStorage.removeItem('ngadu_user')
        setToken(null)
        setUser(null)
      }
      setError(err.message)
    }).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [token]) // initial session restore

  useEffect(() => {
    if (user) localStorage.setItem('ngadu_user', JSON.stringify(user))
    else localStorage.removeItem('ngadu_user')
  }, [user])

  useEffect(() => {
    if (!token || user?.role !== 'superadmin' || page !== 'classes') return
    request('/api/classes').then((data) => setSchoolClasses(data.classes)).catch((err) => setError(err.message))
  }, [token, user?.role, page, request])

  useEffect(() => {
    if (!token || !user?.role) return
    const syncLiveData = () => {
      const reportsVersion = reportSyncVersion.current
      const requests = [
        request('/api/dashboard').then((data) => setStats(data)),
        request('/api/reports').then((data) => { if (reportsVersion === reportSyncVersion.current) setReports(data.reports || []) }),
      ]
      if (user.role === 'superadmin') requests.push(request('/api/admin/notifications').then((data) => setNotifications(data.notifications || [])))
      if (user.role === 'guru_bk') {
        requests.push(request('/api/guru-bk/notifications').then((data) => setGuruNotifications(data.notifications || [])))
        requests.push(request('/api/guru-bk/chat/conversations').then((data) => setGuruChatUnread((data.conversations || []).reduce((total, conversation) => total + Number(conversation.unread_count || 0), 0))))
      }
      if (user.role === 'siswa') requests.push(request('/api/student/notifications').then((data) => { setStudentNotifications(data.notifications || []); setStudentChatUnread(Number(data.unreadChatCount || 0)) }))
      if (['overview', 'announcements', 'guru-announcements', 'student-announcements'].includes(page)) requests.push(request('/api/announcements').then((data) => setAnnouncements(data.announcements || [])))
      if (['overview', 'reports'].includes(page)) requests.push(request('/api/categories').then((data) => setBullyingCategories(data.categories || [])))
      if (['overview', 'reports', 'classes'].includes(page)) requests.push(request('/api/classes').then((data) => setSchoolClasses(data.classes || [])).catch((err) => { if (err.status !== 403) throw err }))
      if (user.role === 'guru_bk' && page === 'counseling') requests.push(loadCounseling())
      if (user.role === 'superadmin' && page === 'users') requests.push(request('/api/users').then((data) => setUsers(data.users || [])))
      Promise.all(requests).catch((err) => setError(err.message))
    }
    const syncWhenVisible = () => {
      if (document.visibilityState === 'visible') syncLiveData()
    }
    const timer = window.setInterval(syncWhenVisible, 5000)
    window.addEventListener('focus', syncLiveData)
    document.addEventListener('visibilitychange', syncWhenVisible)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', syncLiveData)
      document.removeEventListener('visibilitychange', syncWhenVisible)
    }
  }, [token, user?.role, page, request, loadCounseling])

  useEffect(() => {
    if (!token || !user?.role || (user.role === 'superadmin' && page === 'app-settings')) return undefined
    const syncBranding = () => request('/api/app/settings').then(({ settings }) => setAppSettings(settings)).catch((err) => setError(err.message))
    const timer = window.setInterval(syncBranding, 15000)
    return () => window.clearInterval(timer)
  }, [token, user?.role, page, request])

  useEffect(() => {
    if (!token || user?.role !== 'superadmin' || page !== 'app-settings') return
    request('/api/admin/settings').then(({ settings }) => setAppSettings(settings)).catch((err) => setError(err.message))
  }, [token, user?.role, page, request])

  useEffect(() => {
    if (!token || user?.role !== 'siswa' || page !== 'overview') return
    request('/api/app/banner').then(({ banner_image_data_url: image }) => setStudentBannerImage(image || '')).catch((err) => setError(err.message))
  }, [token, user?.role, page, request])
  const login = async (email, password) => {
    setError('')
    try {
      // Login must be a public request: do not reuse a saved bearer token or
      // browser credentials from an earlier session.
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        const error = new Error(result.message || `Gagal masuk (HTTP ${response.status}).`)
        error.status = response.status
        throw error
      }
      localStorage.setItem('ngadu_token', result.token)
      setToken(result.token)
      setUser(result.user)
      localStorage.setItem('ngadu_user', JSON.stringify(result.user))
      navigateTo('overview', { replace: true })
      setNotice(`Selamat datang, ${result.user.name}.`)
    } catch (err) { setError(err.message) }
  }

  const logout = () => {
    if (token) request('/api/auth/logout', { method:'POST' }).catch(() => {})
    localStorage.removeItem('ngadu_token')
    localStorage.removeItem('ngadu_user')
    setLastAccessLog('')
    setGeo(null)
    setGeoStatus('idle')
    setToken(null); setUser(null); setReports([]); setUsers([]); setAdminDashboard(null); setSchoolClasses([]); setBullyingCategories([]); setNotifications([]); setGuruNotifications([]); setGuruChatUnread(0); setStudentNotifications([]); setPage('overview'); window.history.replaceState({ page: 'overview' }, '', '/'); setNotice('')
  }

  const createReport = async (payload) => {
    try {
      await request('/api/reports', { method: 'POST', body: JSON.stringify(payload) })
      setNotice('Pengaduan terkirim. Terima kasih sudah bercerita; kamu tidak sendiri.')
      await refresh()
      return true
    } catch (err) { setError(err.message); return false }
  }

  const createCounselingSession = async (payload) => {
    try {
      const result = await request('/api/counseling/sessions', { method: 'POST', body: JSON.stringify(payload) })
      await loadCounseling()
      setNotice(result.message || 'Jadwal konseling berhasil dibuat.')
      return true
    } catch (err) { setError(err.message); return false }
  }

  const updateCounselingSession = async (session, payload) => {
    try {
      const result = await request(`/api/counseling/sessions/${session.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      await loadCounseling()
      setNotice(result.message || 'Sesi konseling berhasil diperbarui.')
      return true
    } catch (err) { setError(err.message); return false }
  }

  const updateStatus = async (report, status) => {
    const previousStatus = report.status
    reportSyncVersion.current += 1
    setReports((current) => current.map((item) => item.id === report.id ? { ...item, status } : item))
    try {
      const { report: updatedReport } = await request(`/api/reports/${report.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      reportSyncVersion.current += 1
      setReports((current) => current.map((item) => item.id === report.id ? { ...item, ...updatedReport } : item))
      setNotice(`Status pengaduan #${report.id} diperbarui.`)
      setSelected(null)
      refresh().catch((err) => setError(`Status sudah tersimpan, tetapi daftar belum berhasil dimuat ulang: ${err.message}`))
      return true
    } catch (err) {
      reportSyncVersion.current += 1
      setReports((current) => current.map((item) => item.id === report.id ? { ...item, status: previousStatus } : item))
      setError(err.message)
      return false
    }
  }

  const assignCounselor = async (report, assignedTo) => {
    try {
      const result = await request(`/api/reports/${report.id}/assignee`, { method: 'PATCH', body: JSON.stringify({ assignedTo: assignedTo || null }) })
      await refresh()
      setSelected((current) => current?.id === report.id ? { ...current, ...result.report } : current)
      setNotice('Guru BK penanggung jawab berhasil diperbarui.')
    } catch (err) { setError(err.message) }
  }

  const archiveReport = async (report) => {
    const archived = !report.archived_at
    try {
      await request(`/api/reports/${report.id}/archive`, { method: 'PATCH', body: JSON.stringify({ archived }) })
      await refresh()
      setNotice(archived ? 'Pengaduan berhasil diarsipkan.' : 'Pengaduan dikembalikan dari arsip.')
      if (selected?.id === report.id) setSelected(null)
    } catch (err) { setError(err.message) }
  }

  const showReportHistory = async (report) => {
    try {
      const result = await request(`/api/reports/${report.id}/history`)
      setReportHistory(result.history)
      setHistoryReport(report)
    } catch (err) { setError(err.message) }
  }

  const createAnnouncement = async (payload) => {
    try { await request('/api/announcements', { method: 'POST', body: JSON.stringify(payload) }); await refresh(); setNotice('Pengumuman berhasil dibuat.'); return true }
    catch (err) { setError(err.message); return false }
  }

  const updateAnnouncement = async (announcement, updates) => {
    try { await request(`/api/announcements/${announcement.id}`, { method: 'PATCH', body: JSON.stringify({ title: updates.title ?? announcement.title, body: updates.body ?? announcement.body, audience: updates.audience ?? announcement.audience, active: updates.active ?? announcement.active }) }); await refresh(); setNotice('Pengumuman berhasil diperbarui.'); return true }
    catch (err) { setError(err.message); return false }
  }

  const deleteAnnouncement = async (announcement) => {
    if (!window.confirm(`Hapus pengumuman "${announcement.title}"?`)) return false
    try { await request(`/api/announcements/${announcement.id}`, { method: 'DELETE' }); await refresh(); setNotice('Pengumuman berhasil dihapus.'); return true }
    catch (err) { setError(err.message); return false }
  }

  const createCategory = async (payload) => {
    try { await request('/api/categories', { method: 'POST', body: JSON.stringify(payload) }); await refresh(); setNotice('Kategori berhasil ditambahkan.'); return true }
    catch (err) { setError(err.message); return false }
  }
  const updateCategory = async (item, updates) => {
    try { await request(`/api/categories/${item.id}`, { method: 'PATCH', body: JSON.stringify({ name: updates.name ?? item.name, description: updates.description ?? item.description, image_data_url: updates.image_data_url ?? item.image_data_url, active: updates.active ?? item.active }) }); await refresh(); setNotice('Kategori berhasil diperbarui.'); return true }
    catch (err) { setError(err.message); return false }
  }
  const createClass = async (payload) => {
    try { await request('/api/classes', { method: 'POST', body: JSON.stringify(payload) }); await refresh(); setNotice('Kelas berhasil ditambahkan.'); return true }
    catch (err) { setError(err.message); return false }
  }
  const updateClass = async (item, updates) => {
    try { await request(`/api/classes/${item.id}`, { method: 'PATCH', body: JSON.stringify({ name: updates.name ?? item.name, major: updates.major ?? item.major, level: updates.level ?? item.level ?? 'SMP', active: updates.active ?? item.active }) }); await refresh(); setNotice('Data kelas berhasil diperbarui.'); return true }
    catch (err) { setError(err.message); return false }
  }
  const deleteClass = async (item) => {
    if (!window.confirm(`Hapus kelas ${item.name}?`)) return
    try { await request(`/api/classes/${item.id}`, { method: 'DELETE' }); await refresh(); setNotice('Kelas berhasil dihapus.') }
    catch (err) { setError(err.message) }
  }
  const deleteAccount = async (account) => {
    if (!window.confirm(`Hapus akun ${account.name} (${ROLE_LABEL[account.role]})? Akun dapat dipulihkan dari menu Restore Data.`)) return
    try { await request(`/api/users/${account.id}`, { method: 'DELETE' }); await refresh(); setNotice(`Akun ${account.name} berhasil dihapus.`) }
    catch (err) { setError(err.message) }
  }
  const getClassStudents = async (classId) => {
    try { const result = await request(`/api/classes/${classId}/students`); return result.students }
    catch (err) { setError(err.message); return null }
  }
  const deleteCategory = async (category) => {
    if (!window.confirm(`Hapus kategori ${category.name}?`)) return
    try { await request(`/api/categories/${category.id}`, { method: 'DELETE' }); await refresh(); setNotice('Kategori berhasil dihapus.') }
    catch (err) { setError(err.message) }
  }
  const saveAppSettings = async (payload) => {
    try {
      const result = await request('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(payload) })
      setAppSettings(result.settings); setNotice(result.message); return true
    } catch (err) { setError(err.message); return false }
  }
  const createSystemBackup = async () => request('/api/admin/backup')
  const restoreSystemBackup = async (backup) => {
    const result = await request('/api/admin/restore', { method: 'POST', body: JSON.stringify(backup) })
    await refresh('superadmin')
    setNotice(result.message)
    return result
  }
  const restoreDeletedItem = async (item) => {
    try {
      await request(`/api/admin/restore/${encodeURIComponent(item.entity)}/${encodeURIComponent(item.id)}`, { method: 'POST' })
      await refresh('superadmin')
      const data = await request('/api/admin/restore')
      setRestoreItems(data.items)
      setNotice(`${item.label} berhasil dipulihkan.`)
    } catch (err) { setError(err.message) }
  }
  const permanentlyDeleteItem = async (item) => {
    if (!window.confirm(`Hapus permanen "${item.label}"? Data ini tidak bisa dipulihkan lagi.`)) return
    try {
      await request(`/api/admin/restore/${encodeURIComponent(item.entity)}/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
      await refresh('superadmin')
      const data = await request('/api/admin/restore')
      setRestoreItems(data.items)
      setNotice(`${item.label} berhasil dihapus permanen.`)
    } catch (err) { setError(err.message) }
  }

  useEffect(() => {
    if (!token || user?.role !== 'superadmin' || page !== 'restore') return
    request('/api/admin/restore').then((data) => setRestoreItems(data.items)).catch((err) => setError(err.message))
  }, [token, user?.role, page, request])

  const updateMyProfile = async (payload) => {
    try {
      const result = await request(`/api/users/${user.id}`, { method: 'PATCH', body: JSON.stringify({ ...payload, role: user.role, className: payload.className ?? user.className ?? null }) })
      setUser({ ...user, ...result.user })
      await refresh()
      setNotice('Profil berhasil diperbarui.')
      return true
    } catch (err) { setError(err.message); return false }
  }
  const changeMyPassword = async (payload) => {
    try { await request('/api/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }); setNotice('Kata sandi berhasil diperbarui.'); return true }
    catch (err) { setError(err.message); return false }
  }

  const createUser = async (payload) => {
    try {
      await request('/api/users', { method: 'POST', body: JSON.stringify(payload) })
      await refresh()
      setNotice('Akun pengguna berhasil dibuat.')
      return true
    } catch (err) { setError(err.message); return false }
  }

  const markGuruNotificationRead = async (notification) => {
    if (!notification?.notification_key) return
    await request('/api/guru-bk/notifications/read', { method: 'POST', body: JSON.stringify({ notification_key: notification.notification_key }) })
    setGuruNotifications((current) => current.filter((item) => item.notification_key !== notification.notification_key))
  }


  const updateUser = async (account, payload) => {
    try {
      await request(`/api/users/${account.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      await refresh()
      setNotice('Data akun berhasil diperbarui.')
      return true
    } catch (err) { setError(err.message); return false }
  }

  const toggleUser = async (account) => {
    try {
      await request(`/api/users/${account.id}/status`, { method: 'PATCH', body: JSON.stringify({ active: !account.active }) })
      await refresh()
      setNotice(`Akun ${account.active ? 'dinonaktifkan' : 'diaktifkan'}.`)
    } catch (err) { setError(err.message) }
  }

  const resetUserPassword = async (account) => {
    const random = crypto.getRandomValues(new Uint8Array(8))
    const password = `Aman-${Array.from(random, (value) => value.toString(36).padStart(2, '0')).join('').slice(0, 12)}`
    try {
      await request(`/api/users/${account.id}/reset-password`, { method: 'POST', body: JSON.stringify({ password }) })
      setNotice(`Kata sandi sementara untuk ${account.name}: ${password}`)
    } catch (err) { setError(err.message) }
  }

  if (loading) return <div className="loading-screen"><div className="brand-mark">N</div><span>Menyiapkan ruang aman...</span></div>
  if (!user) return <Login onLogin={login} error={error} settings={appSettings} />

  const nav = NAV.filter((item) => (!item.roles || item.roles.includes(user.role)) && !(user.role === 'siswa' && item.id === 'student-profile'))
  const filtered = filter === 'Semua' ? reports : reports.filter((report) => report.status === filter)
  const openCount = Object.entries(stats.statuses || {}).filter(([key]) => key !== 'Selesai').reduce((sum, [, count]) => sum + count, 0)

  return <div className={`app-shell${user.role === 'superadmin' ? ' role-superadmin' : user.role === 'siswa' ? ' role-siswa' : user.role === 'guru_bk' ? ' role-guru-bk' : ''}`} style={{ '--app-primary': appSettings.primary_color || '#287a62', '--app-background': appSettings.background_color || '#ffffff', '--app-sidebar-background': appSettings.sidebar_color || '#ffffff' }}>
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); navigateTo('overview') }}>
        <span className="brand-mark">{appSettings.logo_data_url ? <img src={appSettings.logo_data_url} alt="Logo aplikasi"/> : 'N'}</span><span><b>{appSettings.app_name || 'Ruang Aman'}</b><small>{appSettings.school_name || 'NGADU BULI'}</small></span>
      </a>
      <p className="nav-caption">MENU UTAMA</p>
      <nav className="main-nav">{nav.map((item) => <button key={item.id} className={`sidebar-menu${page === item.id ? ' active' : ''}${item.id === 'classes' ? ' class-nav-item' : ''}`} onClick={() => navigateTo(item.id)}><span className="sidebar-icon"><NavigationIcon id={item.id}/></span><span>{item.label}</span>{item.id === 'reports' && user.role !== 'siswa' && openCount > 0 && <span className="nav-count">{openCount}</span>}{item.id === 'guru-chat' && guruChatUnread > 0 && <span className="nav-count" aria-label={`${guruChatUnread} pesan belum dibaca`}>{guruChatUnread > 99 ? '99+' : guruChatUnread}</span>}{item.id === 'student-chat' && studentChatUnread > 0 && <span className="nav-count" aria-label={`${studentChatUnread} pesan belum dibaca`}>{studentChatUnread > 99 ? '99+' : studentChatUnread}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><Logout onLogout={logout}/></div>
    </aside>

    <main className="main-area">
      <header className="topbar top-navbar"><div className={`breadcrumbs navbar-title${page === 'classes' ? ' classes-breadcrumb' : ''}${user.role === 'superadmin' ? ' admin-breadcrumbs' : ''}`}><strong>{NAV.find((item) => item.id === page)?.label || (page === 'settings' ? 'Edit Profil' : page === 'app-settings' ? 'Pengaturan Aplikasi' : 'Pengaduan') }</strong></div><div className="top-actions navbar-right">{user.role === 'superadmin' && <><NotificationBell notifications={notifications} onOpen={() => navigateTo('notifications')} /><button className="settings-nav-button navbar-icon-button navbar-settings" type="button" onClick={() => navigateTo('app-settings')} aria-label="Buka pengaturan aplikasi" title="Pengaturan aplikasi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.07 L8.87 4.64 L9.19 2.2 L10.23 1.95 L13.77 1.95 L14.81 2.2 L15.13 4.64 L16 5.07 L16 5.07 L16.81 5.61 L19.09 4.66 L19.81 5.44 L21.58 8.51 L21.9 9.53 L19.94 11.03 L20 12 L20 12 L19.94 12.97 L21.9 14.47 L21.58 15.49 L19.81 18.56 L19.09 19.34 L16.81 18.39 L16 18.93 L16 18.93 L15.13 19.36 L14.81 21.8 L13.77 22.05 L10.23 22.05 L9.19 21.8 L8.87 19.36 L8 18.93 L8 18.93 L7.19 18.39 L4.91 19.34 L4.19 18.56 L2.42 15.49 L2.1 14.47 L4.06 12.97 L4 12 L4 12 L4.06 11.03 L2.1 9.53 L2.42 8.51 L4.19 5.44 L4.91 4.66 L7.19 5.61 L8 5.07 Z"/><circle cx="12" cy="12" r="3.1"/></svg></button></>}{user.role === 'guru_bk' && <GuruBkNotificationBell notifications={guruNotifications} onRead={(item) => markGuruNotificationRead(item).catch((err) => setError(err.message))} onOpen={() => navigateTo('guru-notifications')} />}{user.role === 'siswa' && <StudentNotificationBell notifications={studentNotifications} onOpen={() => navigateTo('student-notifications')} />}<button className="profile-button navbar-profile" onClick={() => navigateTo(user.role === 'siswa' ? 'student-profile' : 'settings')} title='Edit profil'><span className="avatar profile-avatar navbar-avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="Foto profil"/> : user.name.slice(0, 1).toUpperCase()}</span><span className="profile-copy navbar-user-info"><b className="navbar-user-name">{user.name}</b><small className="navbar-user-role">{ROLE_LABEL[user.role]}</small></span><span className="switch-caret navbar-chevron" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span></button></div></header>
      <div className={`content-wrap${user.role === 'superadmin' && page === 'overview' ? ' admin-dashboard-page' : ''}${page === 'classes' ? ' classes-content-wrap' : ''}`}>
        {geoStatus !== 'granted' && !locationBannerDismissed && <div className="location-permission-banner"><span className="location-permission-mark" aria-hidden="true">⌖</span><span>{geoStatus === 'denied' ? 'Izin lokasi ditolak. Log tetap mencatat alamat IP; koordinat belum tersedia.' : geoStatus === 'unavailable' ? 'Lokasi perangkat belum tersedia. Log tetap mencatat alamat IP.' : 'Izinkan lokasi agar log aktivitas menyimpan koordinat perangkat bersama alamat IP.'}</span><button type="button" onClick={requestBrowserLocation}>{geoStatus === 'asking' ? 'Meminta izin…' : 'Izinkan lokasi'}</button><button type="button" className="location-permission-dismiss" aria-label="Tutup pemberitahuan lokasi" onClick={() => { sessionStorage.setItem('ngadu_location_banner_dismissed', '1'); setLocationBannerDismissed(true) }}>×</button></div>}
        {page === 'overview' && user.role !== 'siswa' && announcements.some((item) => item.active) && <AnnouncementNotices announcements={announcements.filter((item) => item.active)} />}
        {error && <div className="toast error-toast"><span className="toast-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.5h.01"/></svg></span>{error}<button className="toast-close" aria-label="Tutup pemberitahuan" onClick={() => setError('')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div>}
        {notice && <div className="toast"><span className="toast-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg></span>{notice}<button className="toast-close" aria-label="Tutup pemberitahuan" onClick={() => setNotice('')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div>}
        {page === 'overview' && (user.role === 'superadmin' ? <SuperadminDashboard data={adminDashboard} /> : user.role === 'siswa' ? <StudentDashboard user={user} bannerImage={studentBannerImage} categories={bullyingCategories} settings={appSettings} stats={stats} reports={reports} announcements={announcements} onNew={openReportForm} onOpen={setSelected} onAll={() => navigateTo('reports')} /> : <GuruBkDashboard user={user} settings={appSettings} stats={stats} reports={reports} onNew={openReportForm} onOpen={setSelected} onAll={() => navigateTo('incoming-reports')} />)}
        {page === 'admin-reports' && <DataPengaduan reports={reports} onOpen={setSelected} onHistory={showReportHistory} onArchive={archiveReport} />}{page === 'handling' && <DataPenanganan reports={reports} onOpen={setSelected} onHistory={showReportHistory} onArchive={archiveReport} />}{page === 'guru-handling' && <GuruBkHandling reports={reports} onOpen={setSelected} onStatus={updateStatus} />}{page === 'counseling' && <GuruBkCounseling students={counselingStudents} sessions={counselingSessions} reports={reports} onCreate={createCounselingSession} onUpdate={updateCounselingSession} />}{page === 'handling-history' && <GuruBkHandlingHistory reports={handledReports} />}{page === 'guru-reports' && <GuruBkReports reports={reports} />}{page === 'admin-summary' && <Laporan reports={reports} onOpen={setSelected} onHistory={showReportHistory} onArchive={archiveReport} />}{page === 'reports' && <Pengaduan user={user} reports={filtered} filter={filter} setFilter={setFilter} onNew={() => openReportForm()} onOpen={setSelected} onStatus={updateStatus} />}{page === 'report-history' && <RiwayatPengaduan reports={reports} onOpen={setSelected} />}{page === 'report-status' && <StatusPengaduanSiswa reports={reports} onOpen={setSelected} />}{page === 'student-chat' && <ChatGuruBk user={user} reports={reports} request={request} />}{page === 'student-counseling' && <JadwalKonseling request={request} />}{page === 'guru-chat' && <ChatSiswa user={user} reports={reports} request={request} />}{page === 'incoming-reports' && <GuruBkIncomingReports reports={reports} filter={filter} setFilter={setFilter} onOpen={setSelected} onStatus={updateStatus} />}
        {page === 'announcements' && <Pengumuman announcements={announcements} onCreate={createAnnouncement} onUpdate={updateAnnouncement} onDelete={deleteAnnouncement} />}
        {page === 'users' && <KelolaPengguna users={users} classes={schoolClasses.filter((item) => item.active)} onCreate={createUser} onEdit={updateUser} onToggle={toggleUser} onReset={resetUserPassword} onDelete={deleteAccount} currentUserId={user.id} />}{page === 'classes' && <ManajemenKelas classes={schoolClasses} onCreate={createClass} onEdit={updateClass} onDelete={deleteClass} onStudents={getClassStudents} />}
        {page === 'categories' && <KategoriBullying categories={bullyingCategories} onCreate={createCategory} onEdit={updateCategory} onDelete={deleteCategory} />}
        {page === 'notifications' && <NotificationCenter notifications={notifications} onReports={() => navigateTo('admin-reports')} />}
        {page === 'guru-announcements' && <GuruBkAnnouncements announcements={announcements} />}
        {page === 'guru-notifications' && <GuruBkNotifications notifications={guruNotifications} onRead={(item) => markGuruNotificationRead(item).catch((err) => setError(err.message))} onIncoming={() => navigateTo('incoming-reports')} onHandling={() => navigateTo('guru-handling')} onCounseling={() => navigateTo('counseling')} onAnnouncements={() => navigateTo('guru-announcements')} />}
        {page === 'student-announcements' && <PengumumanSiswa announcements={announcements.filter((item) => item.active)} />}
        {page === 'student-notifications' && <NotifikasiSiswa notifications={studentNotifications} onReports={() => navigateTo('report-history')} onChat={() => navigateTo('student-chat')} onAnnouncements={() => navigateTo('student-announcements')} onCounseling={() => navigateTo('student-counseling')} />}
        {page === 'student-profile' && <ProfilSiswa user={user} onSave={updateMyProfile} onChangePassword={changeMyPassword} />}
        {page === 'backup' && <BackupSistem onBackup={createSystemBackup} onRestore={restoreSystemBackup} />}
        {page === 'restore' && <RestoreData items={restoreItems} onRestore={restoreDeletedItem} onPermanentDelete={permanentlyDeleteItem} />}
        {page === 'activity-logs' && <ActivityLogs logs={auditLogs} total={auditTotal} page={auditPage} onPageChange={async (nextPage) => { try { const data = await request(`/api/admin/audit-logs?page=${nextPage}&limit=10`); setAuditLogs(data.logs); setAuditTotal(data.total); setAuditPage(data.page) } catch (err) { setError(err.message) } }} />}
        {page === 'settings' && <EditProfil user={user} settings={appSettings} onSave={updateMyProfile} onChangePassword={changeMyPassword} onSaveSettings={saveAppSettings} />}
        {page === 'app-settings' && <AppSettings settings={appSettings} onSave={saveAppSettings} onPreview={(patch) => setAppSettings((current) => ({ ...current, ...patch }))} />}
      </div>
    </main>
    {showForm && <ReportModal role={user.role} categories={bullyingCategories.filter((item) => item.active)} classes={schoolClasses.filter((item) => item.active)} initialCategory={initialReportCategory} onClose={() => setShowForm(false)} onSubmit={createReport} />}
    {selected && <ReportDetail report={selected} role={user.role} categories={bullyingCategories} counselors={users.filter((account) => account.role === 'guru_bk' && account.active)} onClose={() => setSelected(null)} onStatus={updateStatus} onAssign={assignCounselor} />}{historyReport && <ReportHistory report={historyReport} history={reportHistory} onClose={() => setHistoryReport(null)} />}
  </div>
}

function Login({ onLogin, error, settings }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => { event.preventDefault(); setBusy(true); try { await onLogin(email, password) } finally { setBusy(false) } }
  return <main className="lp-page"><div className="lp-shell">
    <section className="lp-brand">
      <a className="lp-brand-top" href="#" onClick={(event) => event.preventDefault()}><span className="lp-brand-logo">{settings?.logo_data_url ? <img src={settings.logo_data_url} alt="Logo aplikasi"/> : <ShieldCheck aria-hidden="true"/>}</span><span><b className="lp-brand-name">{settings?.app_name || 'RuangAman'}</b><small className="lp-brand-tag">{settings?.school_name || 'Ruang aman untuk bercerita'}</small></span></a>
      <div className="lp-brand-body"><h2 className="lp-brand-title">Bercerita itu berani. Kamu tidak sendirian.</h2><p className="lp-brand-text">Masuk ke akunmu untuk memantau perkembangan laporan, melihat jadwal konseling, dan mendapatkan dukungan dari Guru BK.</p></div>
      <ul className="lp-features"><li className="lp-feature"><span className="lp-feature-icon fi-purple"><ShieldCheck/></span><span><strong>Identitas Terjaga</strong><small>Informasi pengaduan hanya dapat diakses oleh petugas yang berwenang.</small></span></li><li className="lp-feature"><span className="lp-feature-icon fi-pink"><Heart/></span><span><strong>Tanpa Menghakimi</strong><small>Setiap cerita akan didengarkan dan ditanggapi dengan baik.</small></span></li><li className="lp-feature"><span className="lp-feature-icon fi-mint"><MessageCircle/></span><span><strong>Dukungan dan Konseling</strong><small>Kamu bisa mendapatkan pendampingan dari Guru BK.</small></span></li></ul>
    </section>
    <section className="lp-form-panel"><header className="lp-form-head"><h1>Selamat datang kembali</h1><p>Masuk untuk melihat progres laporan dan pesan dari guru BK.</p></header>
      <form className="lp-form" onSubmit={submit}>
        <div className="lp-field"><label htmlFor="login-email">Email sekolah</label><div className="lp-input-wrap"><Mail aria-hidden="true"/><input id="login-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="nama@sekolah.sch.id" required autoComplete="username"/></div></div>
        <div className="lp-field"><label htmlFor="login-password">Kata sandi</label><div className="lp-input-wrap"><LockKeyhole aria-hidden="true"/><input id="login-password" value={password} onChange={(e) => setPassword(e.target.value)} type={showPassword ? 'text' : 'password'} placeholder="Masukkan kata sandi" required autoComplete="current-password"/><button type="button" className="lp-toggle-pass" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></div>
        {error && <div className="lp-error" role="alert">{error}</div>}
        <button className="lp-btn-primary" disabled={busy}>{busy ? 'Memeriksa akun...' : 'Masuk'}{busy ? <span className="lp-spinner"/> : <ArrowRight aria-hidden="true"/>}</button>
      </form>
      <div className="lp-note"><span className="lp-note-icon"><ShieldCheck/></span><p><strong>Butuh bantuan masuk?</strong><br/>Hubungi guru BK di sekolah untuk bantuan akun.</p></div><p className="lp-foot">Informasi akunmu dijaga dengan aman.</p>
    </section>
  </div></main>
}

function ReportModal({ role, categories, classes, initialCategory, onClose, onSubmit }) {
  return role === 'siswa'
    ? <StudentReportForm categories={categories} classes={classes} initialCategory={initialCategory} onClose={onClose} onSubmit={onSubmit}/>
    : <LegacyReportModal categories={categories} classes={classes} onClose={onClose} onSubmit={onSubmit}/>
}

function LegacyReportModal({ categories, classes, onClose, onSubmit }) {
  const legacyCategories = categories.length ? categories : ['Fisik', 'Verbal', 'Sosial', 'Cyberbullying'].map((name) => ({ id: name, name }))
  const [category, setCategory] = useState(legacyCategories[0]?.name || 'Verbal')
  const [victimName, setVictimName] = useState('')
  const [victimClass, setVictimClass] = useState('')
  const [location, setLocation] = useState('')
  const [incidentDate, setIncidentDate] = useState('')
  const [description, setDescription] = useState('')
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event) => { event.preventDefault(); setBusy(true); setError(''); try { let evidence; if (evidenceFile) { const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(evidenceFile) }); evidence = { name: evidenceFile.name, type: evidenceFile.type, data: String(dataUrl).split(',')[1] } } const ok = await onSubmit({ category, victimName, victimClass, location, incidentDate, description, title: `${category} - ${victimName}`.slice(0, 140), evidence }); setBusy(false); if (ok) onClose(); else setError('Pengaduan belum berhasil dikirim. Coba lagi.') } catch { setBusy(false); setError('Lampiran tidak dapat dibaca.') } }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal-card report-compose-modal"><div className="modal-head"><div><div className="eyebrow">FORMULIR PENGADUAN</div><h2>Buat Pengaduan</h2><p>Isi informasi kejadian agar dapat segera ditindaklanjuti.</p></div><button type="button" className="close-button" aria-label="Tutup formulir" onClick={onClose}>×</button></div><form onSubmit={submit}><Field label="Kategori bullying"><ComboSelect required value={category} onChange={(event) => setCategory(event.target.value)}>{legacyCategories.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</ComboSelect></Field><div className="form-grid"><Field label="Nama korban"><input required value={victimName} onChange={(event) => setVictimName(event.target.value)}/></Field><Field label="Kelas korban"><ComboSelect required value={victimClass} onChange={(event) => setVictimClass(event.target.value)}><option value="">Pilih kelas</option>{classes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</ComboSelect></Field><Field label="Lokasi kejadian"><input required value={location} onChange={(event) => setLocation(event.target.value)}/></Field><Field label="Tanggal kejadian"><input required type="date" value={incidentDate} onChange={(event) => setIncidentDate(event.target.value)}/></Field></div><Field label="Kronologi"><textarea required rows="5" value={description} onChange={(event) => setDescription(event.target.value)}/></Field><Field label="Bukti foto atau dokumen (opsional, maks. 5 MB)"><input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file && file.size > 5 * 1024 * 1024) { setEvidenceFile(null); setError('Lampiran maksimal 5 MB.') } else if (file && !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setEvidenceFile(null); setError('Lampiran harus PDF, JPG, PNG, atau WebP.') } else { setEvidenceFile(file || null); setError('') } }}/>{evidenceFile && <small className="file-selected">{evidenceFile.name}</small>}</Field>{error && <div className="login-error">{error}</div>}<div className="modal-actions"><button type="button" className="subtle-button" onClick={onClose}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Pengaduan'}</button></div></form></section></div>
}

function StudentReportWizard({ categories, classes, onClose, onSubmit }) {
  const availableCategories = categories.length ? categories : ['Fisik', 'Verbal', 'Sosial', 'Cyberbullying'].map((name) => ({ id: name, name }))
  const [values, setValues] = useState({ category: availableCategories[0]?.name || 'Fisik', incidentDate: '', incidentTime: '', location: '', victimName: '', victimClass: '', reportedPerson: '', description: '', isAnonymous: false })
  const [evidenceFile, setEvidenceFile] = useState(null)
  const [evidencePreview, setEvidencePreview] = useState('')
  const [cropZoom, setCropZoom] = useState(1)
  const [draftCropZoom, setDraftCropZoom] = useState(1)
  const [cropOpen, setCropOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [sent, setSent] = useState(false)
  const dirty = Boolean(values.incidentDate || values.location || values.victimName || values.victimClass || values.reportedPerson || values.description || evidenceFile)
  const leave = () => dirty ? setConfirmLeave(true) : onClose()
  const resetForm = () => { setValues({ category: availableCategories[0]?.name || 'Fisik', incidentDate: '', incidentTime: '', location: '', victimName: '', victimClass: '', reportedPerson: '', description: '', isAnonymous: false }); setEvidenceFile(null); setEvidencePreview(''); setCropZoom(1); setSent(false); setConfirmLeave(false) }
  const chooseEvidence = (file) => {
    setFormError('')
    if (evidencePreview) URL.revokeObjectURL(evidencePreview)
    if (file && file.size > 5 * 1024 * 1024) { setEvidenceFile(null); setEvidencePreview(''); setFormError('Ukuran lampiran maksimal 5 MB.'); return }
    if (file && !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setEvidenceFile(null); setEvidencePreview(''); setFormError('Lampiran harus PDF, JPG, PNG, atau WebP.'); return }
    setEvidenceFile(file); setEvidencePreview(file?.type.startsWith('image/') ? URL.createObjectURL(file) : ''); setCropZoom(1); setDraftCropZoom(1); setCropOpen(Boolean(file?.type.startsWith('image/')))
  }
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setFormError('')
    try {
      let evidence
      if (evidenceFile) {
        let fileToSend = evidenceFile
        if (evidenceFile.type.startsWith('image/')) {
          const image = new Image(); image.src = evidencePreview
          await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
          const side = Math.min(image.naturalWidth, image.naturalHeight) / cropZoom
          const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512
          canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512)
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .9))
          fileToSend = new File([blob], evidenceFile.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
        }
        const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(fileToSend) })
        evidence = { name: fileToSend.name, type: fileToSend.type, data: String(dataUrl).split(',')[1] }
      }
      const ok = await onSubmit({ ...values, title: `${values.category} - ${values.victimName}`.slice(0, 140), evidence })
      if (ok) setSent(true)
      else setFormError('Pengaduan belum berhasil dikirim. Periksa koneksi lalu coba lagi.')
    } catch { setFormError('Lampiran tidak dapat dibaca. Coba pilih file lain.') }
    finally { setBusy(false) }
  }
  if (sent) return <div className="report-wizard-backdrop"><section className="report-success-card"><img src={availableCategories.find((item) => item.name === values.category)?.image_data_url || ''} alt="Ilustrasi"/><div className="report-success-check">✓</div><h2>Pengaduan terkirim!</h2><p>Terima kasih sudah berani bercerita. Guru BK akan meninjau laporanmu dan menghubungimu bila perlu.</p><div className="report-success-meta"><span><small>KATEGORI</small><b>{values.category}</b></span><span><small>BUKTI</small><b>{evidenceFile ? '1 berkas' : 'Tidak ada'}</b></span></div><div className="report-safe-note">Rahasiamu kami jaga — kamu tidak sendirian.</div><div className="report-success-actions"><button type="button" onClick={resetForm}>Buat pengaduan lain</button><button type="button" onClick={onClose}>Lihat di dashboard →</button></div></section></div>
  return <div className="report-wizard-backdrop"><main className="report-wizard"><button type="button" className="report-back-link" onClick={leave}>← Kembali ke dashboard</button><header className="report-wizard-hero"><span>Layanan Aspirasi & Pengaduan</span><h1>Buat Pengaduan</h1><p>Ceritakan kejadian yang kamu alami atau saksikan. Semua laporan dijaga kerahasiaannya dan hanya bisa dilihat oleh Guru BK.</p></header><form onSubmit={submit}>
    <section className="report-wizard-section"><div className="report-section-heading"><i>1</i><div><h2>Kategori bullying</h2><p>Pilih jenis perundungan yang terjadi.</p></div></div><div className="report-category-grid">{availableCategories.map((item) => <button type="button" key={item.id} className={values.category === item.name ? 'report-category-choice selected' : 'report-category-choice'} onClick={() => setValues({ ...values, category: item.name })}>{item.image_data_url ? <img src={item.image_data_url} alt=""/> : <div className="report-category-art">{item.name.slice(0,1)}</div>}<b>{item.name}</b><small>{item.description || `Pilih jika kejadian termasuk ${item.name.toLowerCase()}.`}</small>{values.category === item.name && <i>✓</i>}</button>)}</div></section>
    <section className="report-wizard-section"><div className="report-section-heading"><i>2</i><div><h2>Orang yang terlibat</h2><p>Identitas korban dan pelaku yang kamu ketahui.</p></div></div><div className="report-wizard-grid"><label>Nama korban<input required maxLength="180" placeholder="Nama siswa" value={values.victimName} onChange={(e) => setValues({ ...values, victimName: e.target.value })}/></label><label>Nama pelaku <small>OPSIONAL</small><input maxLength="180" placeholder="Boleh dikosongkan" value={values.reportedPerson} onChange={(e) => setValues({ ...values, reportedPerson: e.target.value })}/></label><label>Kelas korban<ComboSelect required value={values.victimClass} onChange={(e) => setValues({ ...values, victimClass: e.target.value })}><option value="">Pilih kelas</option>{classes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</ComboSelect></label></div></section>
    <section className="report-wizard-section"><div className="report-section-heading"><i>3</i><div><h2>Waktu & tempat kejadian</h2><p>Isi waktu dan lokasi kejadian.</p></div></div><div className="report-wizard-grid"><label>Lokasi kejadian<input required maxLength="140" placeholder="Contoh: Koridor lantai 2" value={values.location} onChange={(e) => setValues({ ...values, location: e.target.value })}/></label><label>Tanggal kejadian<input required type="date" value={values.incidentDate} onChange={(e) => setValues({ ...values, incidentDate: e.target.value })}/></label></div></section>
    <section className="report-wizard-section"><div className="report-section-heading"><i>4</i><div><h2>Ceritakan kejadian</h2><p>Tulis kronologi sejelas mungkin agar kami dapat membantu.</p></div></div><label className="report-story-label">Kronologi<textarea required rows="5" maxLength="5000" placeholder="Ceritakan apa yang terjadi..." value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })}/><small>{values.description.length}/5000 karakter</small></label><label className="report-upload-zone"><input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => chooseEvidence(e.target.files?.[0] || null)}/><b>↑</b><strong>Taruh foto atau dokumen di sini</strong><span>Klik untuk memilih berkas · Maksimal 5 MB</span><small>JPG, PNG, PDF, atau WebP</small></label>{evidenceFile && <div className="report-evidence-chip">{evidencePreview && <button type="button" className="report-evidence-thumb" onClick={() => { setDraftCropZoom(cropZoom); setCropOpen(true) }}><img src={evidencePreview} alt="Edit crop foto"/></button>}<span>{evidenceFile.name}</span><button type="button" aria-label="Hapus lampiran" onClick={() => { if (evidencePreview) URL.revokeObjectURL(evidencePreview); setEvidenceFile(null); setEvidencePreview('') }}>×</button></div>}{formError && <p className="report-wizard-error">{formError}</p>}<label className="report-anonymous-check"><input type="checkbox" checked={values.isAnonymous} onChange={(e) => setValues({ ...values, isAnonymous: e.target.checked })}/><span><b>Kirim sebagai anonim</b><small>Nama kamu tidak ditampilkan kepada petugas.</small></span></label><div className="report-wizard-footer"><button type="button" onClick={leave}>Batal</button><button type="submit" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Pengaduan →'}</button></div></section></form><p className="report-wizard-privacy">◉ Laporanmu bersifat rahasia dan hanya dapat dilihat oleh Guru BK.</p></main>
    {confirmLeave && <div className="report-confirm-backdrop"><section className="report-confirm-card"><i>⚠</i><h2>Buang isian formulir?</h2><p>Isian yang sudah kamu tulis belum dikirim dan akan hilang jika kamu kembali sekarang.</p><div><button type="button" onClick={() => setConfirmLeave(false)}>Lanjut mengisi</button><button type="button" onClick={onClose}>Ya, buang</button></div></section></div>}
    {cropOpen && createPortal(<div className="evidence-crop-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setCropOpen(false)}><section className="evidence-crop-modal" role="dialog" aria-modal="true" aria-label="Edit crop foto"><h3>Atur crop foto</h3><div className="evidence-crop-large"><img src={evidencePreview} alt="Crop foto bukti" style={{ transform: `scale(${draftCropZoom})` }}/></div><label>Perbesar foto <input type="range" min="1" max="2.5" step="0.05" value={draftCropZoom} onChange={(e) => setDraftCropZoom(Number(e.target.value))}/></label><div className="evidence-crop-actions"><button type="button" onClick={() => setCropOpen(false)}>Batal</button><button type="button" onClick={() => { setCropZoom(draftCropZoom); setCropOpen(false) }}>Simpan crop</button></div></section></div>, document.body)}</div>
}

function ReportDetail({ report, role, categories = [], counselors, onClose, onStatus, onAssign }) {
  const [notes, setNotes] = useState([])
  const [note, setNote] = useState('')
  const [noteBusy, setNoteBusy] = useState(false)
  const [noteError, setNoteError] = useState('')
  const [evidenceError, setEvidenceError] = useState('')
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState('')
  const token = localStorage.getItem('ngadu_token')
  useEffect(() => { fetch(`/api/reports/${report.id}/notes`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.ok ? r.json() : { notes: [] }).then((d) => setNotes(d.notes || [])) }, [report.id, token])
  const addNote = async (e) => {
    e.preventDefault()
    if (!note.trim() || noteBusy) return
    setNoteBusy(true)
    setNoteError('')
    try {
      const response = await fetch(`/api/reports/${report.id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ note: note.trim() }) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Catatan belum berhasil disimpan.')
      setNotes((current) => [...current, result.note])
      setNote('')
    } catch (error) { setNoteError(error.message || 'Catatan belum berhasil disimpan.') }
    finally { setNoteBusy(false) }
  }
  const downloadEvidence = async () => {
    setEvidenceError('')
    try { const response = await fetch(`/api/reports/${report.id}/evidence`, { headers: { Authorization: `Bearer ${token}` } }); if (!response.ok) throw new Error('Lampiran tidak dapat diunduh.'); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = report.evidence_name || 'lampiran'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }
    catch (error) { setEvidenceError(error.message) }
  }
  const previewEvidence = async () => {
    setEvidenceError('')
    try {
      const response = await fetch(`/api/reports/${report.id}/evidence`, { headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error('Foto tidak dapat dibuka.')
      const blob = await response.blob()
      if (!blob.type.startsWith('image/')) { await downloadEvidence(); return }
      if (evidencePreviewUrl) URL.revokeObjectURL(evidencePreviewUrl)
      setEvidencePreviewUrl(URL.createObjectURL(blob))
    } catch (error) { setEvidenceError(error.message) }
  }
  const student = role === 'siswa'
  if (student) {
    const selectedCategory = categories.find((item) => String(item.name || '').trim().toLocaleLowerCase() === String(report.category || '').trim().toLocaleLowerCase())
    const categoryImage = selectedCategory?.image_data_url || selectedCategory?.image_url
    const studentFacts = [
      ['Kode', reportCode(report.id)], ['Kategori', report.category],
      ['Tanggal kejadian', report.incident_date ? formatDate(report.incident_date) : 'Tidak dicantumkan'],
      ['Lokasi', report.location || 'Tidak dicantumkan'],
      ['Nama korban', report.victim_name || 'Belum dicantumkan'],
      ['Kelas korban', report.victim_class || report.reporter_class || '-'],
      ['Nama pelaku', report.reported_person || 'Tidak diketahui'],
    ]
    return <div className="modal-backdrop student-detail-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="student-detail-card"><div className="student-detail-banner">{categoryImage ? <img src={categoryImage} alt=""/> : <div className="student-detail-banner-placeholder">{report.category}</div>}<button type="button" aria-label="Tutup detail" onClick={onClose}>×</button></div><div className="student-detail-content"><div className="student-detail-status"><StatusBadge status={reportStatusLabel(report.status)}/></div><h2>{report.title}</h2><div className="student-detail-facts">{studentFacts.map(([label, value]) => <div key={label}><small>{label}</small><b>{value}</b></div>)}</div><section className="student-detail-story"><p>{report.description}</p></section>{report.evidence_name && <div className="student-detail-files"><button type="button" onClick={report.evidence_type?.startsWith('image/') ? previewEvidence : downloadEvidence}><span>▤</span>{report.evidence_name}<b>{report.evidence_type?.startsWith('image/') ? 'Lihat foto' : '↓'}</b></button>{evidenceError && <small>{evidenceError}</small>}</div>}<button type="button" className="student-detail-close" onClick={onClose}>Tutup</button></div>{evidencePreviewUrl && createPortal(<div className="student-evidence-viewer" onMouseDown={(event) => event.target === event.currentTarget && (URL.revokeObjectURL(evidencePreviewUrl), setEvidencePreviewUrl(''))}><section><button type="button" className="student-evidence-viewer-close" aria-label="Tutup foto" onClick={() => { URL.revokeObjectURL(evidencePreviewUrl); setEvidencePreviewUrl('') }}>×</button><img src={evidencePreviewUrl} alt={`Foto bukti ${report.title}`}/><button type="button" onClick={downloadEvidence}>Unduh foto</button></section></div>, document.body)}</section></div>
  }
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="detail-card"><div className="detail-head"><div className="eyebrow">PENGADUAN {reportCode(report.id)}</div><button className="close-button" onClick={onClose}>&times;</button></div><h2>{report.title}</h2><div className="detail-badges"><StatusBadge status={reportStatusLabel(report.status)}/><span className="category-tag">{report.category}</span>{report.archived_at && <span className="category-tag">Diarsipkan</span>}</div><div className="detail-meta"><div><small>DICERITAKAN OLEH</small><b>{student ? (report.is_anonymous ? 'Kamu (anonim)' : 'Kamu') : report.reporter_name}</b></div><div><small>TANGGAL LAPORAN</small><b>{formatDateTime(report.created_at)}</b></div><div><small>KELAS KORBAN</small><b>{report.victim_class || report.reporter_class || '-'}</b></div><div><small>KATEGORI</small><b>{report.category}</b></div><div><small>WAKTU KEJADIAN</small><b>{[report.incident_date ? formatDate(report.incident_date) : '', report.incident_time || ''].filter(Boolean).join(' - ') || 'Tidak dicantumkan'}</b></div><div><small>LOKASI</small><b>{report.location || 'Tidak dicantumkan'}</b></div><div><small>KORBAN</small><b>{report.victim_name || 'Belum dicantumkan'}</b></div><div><small>TERLAPOR</small><b>{report.reported_person || 'Tidak diketahui'}</b></div><div><small>GURU BK</small><b>{report.counselor_name || 'Belum ditugaskan'}</b></div></div><div className="detail-story"><div className="eyebrow">KRONOLOGI</div><p>{report.description}</p></div>{report.evidence_name && <div className="evidence-panel"><div><b>Lampiran bukti</b><small>{report.evidence_name}</small></div><button type="button" className="subtle-button" onClick={downloadEvidence}>Unduh lampiran</button>{evidenceError && <small className="evidence-error">{evidenceError}</small>}</div>}{role === 'superadmin' && <div className="assignment-control"><label htmlFor="report-counselor">Guru BK penanggung jawab</label><ComboSelect id="report-counselor" value={report.assigned_to || ''} onChange={(e) => onAssign(report, e.target.value)}><option value="">Belum ditugaskan</option>{counselors.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</ComboSelect></div>}{!student && <div className="status-control"><label>Perbarui status</label><div>{STATUS.map((status) => <button key={status} className={report.status === status ? `status-option active ${statusClass(status)}` : 'status-option'} onClick={() => status !== report.status && onStatus(report, status)}>{reportStatusLabel(status)}</button>)}</div></div>}<div className="detail-notes"><div className="eyebrow">CATATAN TINDAK LANJUT</div>{notes.length ? notes.map((entry) => <div className="note-entry" key={entry.id}><p>{entry.note}</p><small>{entry.author_name || 'Tim BK'} - {formatDate(entry.created_at)}</small></div>) : <p className="notes-empty">Belum ada catatan tindak lanjut.</p>}{!student && <form onSubmit={addNote} className="note-form"><textarea required rows="2" placeholder="Catat verifikasi, rencana tindak lanjut, atau perkembangannya..." value={note} onChange={(e) => setNote(e.target.value)}/>{noteError && <small className="note-error" role="alert">{noteError}</small>}<button type="submit" className="primary-button note-save-button" disabled={noteBusy}>{noteBusy ? 'Menyimpan...' : 'Simpan catatan'}</button></form>}</div></section></div>
}

function ReportHistory({ report, history, onClose }) {
  return <div className="modal-backdrop history-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="detail-card history-card"><div className="detail-head"><div><div className="eyebrow">RIWAYAT PENANGANAN - {reportCode(report.id)}</div><h2>Riwayat Pengaduan</h2></div><button className="close-button" onClick={onClose}>&times;</button></div><div className="history-timeline">{history.length ? history.map((entry, index) => <div className="history-entry" key={`${entry.created_at}-${index}`}><span className="history-dot"/><div><b>{entry.description}</b><small>{formatDateTime(entry.created_at)}{entry.actor_name ? ` - ${entry.actor_name}` : ''}</small></div></div>) : <div className="chart-empty">Belum ada riwayat penanganan.</div>}</div></section></div>
}

export default App













