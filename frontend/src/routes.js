const PAGE_PATHS = {
  login: '/login',
  overview: '/dashboard',
  reports: '/pengaduan',
  'report-history': '/riwayat-pengaduan',
  'report-status': '/status-pengaduan',
  'student-chat': '/chat-guru-bk',
  'guru-chat': '/chat-siswa',
  'student-counseling': '/jadwal-konseling',
  'student-announcements': '/pengumuman-siswa',
  'student-notifications': '/notifikasi-siswa',
  'student-profile': '/profil-siswa',
  'incoming-reports': '/incoming-reports',
  'guru-handling': '/penanganan',
  counseling: '/konseling',
  'handling-history': '/riwayat-penanganan',
  'guru-reports': '/laporan-guru-bk',
  'guru-announcements': '/pengumuman-guru-bk',
  'guru-notifications': '/notifikasi-guru-bk',
  classes: '/manajemen-kelas',
  'admin-reports': '/data-pengaduan',
  handling: '/data-penanganan',
  categories: '/kategori-bullying',
  'admin-summary': '/laporan',
  notifications: '/notifikasi',
  users: '/kelola-pengguna',
  announcements: '/pengumuman',
  backup: '/backup-sistem',
  restore: '/restore-data',
  'activity-logs': '/riwayat-aktivitas',
  settings: '/edit-profil',
  'app-settings': '/pengaturan-aplikasi',
};

const PATH_PAGES = Object.fromEntries(Object.entries(PAGE_PATHS).map(([page, path]) => [path.slice(1).toUpperCase(), page]));
PATH_PAGES.NONTIFIKASI = 'notifications';
PATH_PAGES['MANAJEMEN KELAS'] = 'classes';
PATH_PAGES['DATA PENGADUAN'] = 'admin-reports';
PATH_PAGES['DATA PENANGANAN'] = 'handling';
PATH_PAGES['KATEGORI BULLYING'] = 'categories';
PATH_PAGES['KELOLA PENGGUNA'] = 'users';
PATH_PAGES['EDIT PROFIL'] = 'settings';
PATH_PAGES['PENGATURAN-APLIKASI'] = 'app-settings';
PATH_PAGES['RESTORE-DATA'] = 'restore';
PATH_PAGES['RIWAYAT-AKTIVITAS'] = 'activity-logs';
PATH_PAGES['RIWAYAT-TRANSAKSI'] = 'report-history';
PATH_PAGES['INCOMING-REPORTS'] = 'incoming-reports';
PATH_PAGES.PENANGANAN = 'guru-handling';
PATH_PAGES.KONSELING = 'counseling';
PATH_PAGES['RIWAYAT-PENANGANAN'] = 'handling-history';
PATH_PAGES['LAPORAN-GURU-BK'] = 'guru-reports';
PATH_PAGES['PENGUMUMAN-GURU-BK'] = 'guru-announcements';
PATH_PAGES['NOTIFIKASI-GURU-BK'] = 'guru-notifications';

export function pageFromPath(pathname) {
  let segment;
  try { segment = decodeURIComponent(pathname).replace(/^\/+|\/+$/g, '').trim().toUpperCase(); }
  catch { return 'overview'; }
  if (!segment) return 'overview';
  return PATH_PAGES[segment.replace(/_/g, '-')] || PATH_PAGES[segment] || 'overview';
}

export function pathForPage(page) { return PAGE_PATHS[page] || '/dashboard'; }
