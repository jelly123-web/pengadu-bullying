const express = require('express');
const cors = require('cors');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const db = require('./db');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const scrypt = promisify(crypto.scrypt);
const TOKEN_SECRET = process.env.TOKEN_SECRET || (process.env.NODE_ENV === 'production' ? null : 'development-only-change-this-secret');
const ROLES = ['siswa', 'guru_bk', 'superadmin'];
const STATUSES = ['Masuk', 'Ditinjau', 'Ditangani', 'Selesai'];
const DEFAULT_APP_SETTINGS = {
  school_name: 'SMP Harapan Bangsa',
  bk_email: 'bk@sekolah.sch.id',
  bk_hours: 'Senin-Jumat, 08.00-15.00',
  app_name: 'Ruang Aman — Ngadu Buli',
  logo_data_url: '',
  banner_image_data_url: '',
  background_color: '#ffffff',
  primary_color: '#287a62',
  sidebar_color: '#ffffff',
};
const STATUS_LABELS = { Masuk: 'Menunggu', Ditinjau: 'Diverifikasi', Ditangani: 'Diproses', Selesai: 'Selesai' };

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json({ limit: '50mb' }));

function publicUser(row) {
  const avatarUrl = row.avatar_data && row.avatar_type
    ? `data:${row.avatar_type};base64,${Buffer.from(row.avatar_data).toString('base64')}`
    : null;
  return { id: row.id, name: row.name, email: row.email, role: row.role, className: row.class_name || null, nisn: row.nisn || null, avatarUrl };
}

function parseCoordinate(value, min, max) {
  const coordinate = Number(value);
  return Number.isFinite(coordinate) && coordinate >= min && coordinate <= max ? coordinate : null;
}

function auditIp(req) {
  const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
  return (ip.startsWith('::ffff:') ? ip.slice(7) : ip).slice(0, 80);
}

function describeRequestAction(req) {
  const route = req.route?.path || req.path;
  const method = req.method;
  if (route === '/api/admin/restore/:entity/:id' && method === 'POST') return `Memulihkan ${req.params.entity} #${req.params.id}`;
  if (route === '/api/admin/restore/:entity/:id' && method === 'DELETE') return `Menghapus permanen ${req.params.entity} #${req.params.id}`;
  if (route === '/api/admin/restore' && method === 'POST') return 'Memulihkan data dari file backup';
  const descriptions = {
    'POST /api/reports': 'Mengirim pengaduan baru',
    'PATCH /api/reports/:id/status': 'Memperbarui status pengaduan',
    'POST /api/reports/:id/notes': 'Menambahkan catatan tindak lanjut',
    'PATCH /api/reports/:id/assignee': 'Mengubah Guru BK penanggung jawab',
    'PATCH /api/reports/:id/archive': req.body?.archived ? 'Mengarsipkan pengaduan' : 'Mengembalikan pengaduan dari arsip',
    'POST /api/users': 'Menambahkan akun pengguna',
    'PATCH /api/users/:id': 'Memperbarui profil pengguna',
    'DELETE /api/users/:id': 'Menghapus akun pengguna (soft delete)',
    'PATCH /api/users/:id/status': req.body?.active ? 'Mengaktifkan akun pengguna' : 'Menonaktifkan akun pengguna',
    'POST /api/users/:id/reset-password': 'Mereset kata sandi pengguna',
    'POST /api/classes': 'Menambahkan kelas',
    'PATCH /api/classes/:id': 'Memperbarui kelas',
    'DELETE /api/classes/:id': 'Menghapus kelas (soft delete)',
    'POST /api/categories': 'Menambahkan kategori bullying',
    'PATCH /api/categories/:id': 'Memperbarui kategori bullying',
    'DELETE /api/categories/:id': 'Menghapus kategori bullying (soft delete)',
    'POST /api/announcements': 'Membuat pengumuman',
    'PATCH /api/announcements/:id': 'Memperbarui pengumuman',
    'DELETE /api/announcements/:id': 'Menghapus pengumuman (soft delete)',
    'PATCH /api/admin/settings': 'Memperbarui pengaturan aplikasi',
    'POST /api/auth/change-password': 'Mengubah kata sandi sendiri',
  };
  return descriptions[`${method} ${route}`] || `${method} ${route}`;
}

async function writeAuditLog(req, { eventType = 'action', action, page, method, path, status } = {}) {
  const latitude = parseCoordinate(req.get('x-geo-latitude'), -90, 90);
  const longitude = parseCoordinate(req.get('x-geo-longitude'), -180, 180);
  await db.query(`INSERT INTO audit_logs
    (user_id,user_name,user_email,user_role,event_type,action,page,method,path,response_status,ip,latitude,longitude,user_agent)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
      COALESCE($12::double precision,(SELECT latitude FROM audit_logs WHERE user_id=$1 AND latitude IS NOT NULL ORDER BY created_at DESC LIMIT 1)),
      COALESCE($13::double precision,(SELECT longitude FROM audit_logs WHERE user_id=$1 AND longitude IS NOT NULL ORDER BY created_at DESC LIMIT 1)),$14)`, [
    req.user.id, req.user.name, req.user.email, req.user.role, eventType,
    String(action || describeRequestAction(req)).slice(0, 1000),
    String(page ?? req.get('x-app-page') ?? '').slice(0, 120), String(method || req.method).slice(0, 12),
    String(path || (req.route?.path ? `${req.baseUrl}${req.route.path}` : req.originalUrl)).slice(0, 1000),
    status ?? null, auditIp(req), latitude, longitude, String(req.get('user-agent') || '').slice(0, 1000),
  ]);
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored).split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, role: user.role, exp: Date.now() + 1000 * 60 * 60 * 12 })).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readToken(token) {
  const [payload, signature] = (token || '').split('.');
  if (!payload || !signature) return null;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest();
  let actual;
  try { actual = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch { return null; }
}

async function auth(req, res, next) {
  const claims = readToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''));
  if (!claims) return res.status(401).json({ message: 'Silakan masuk kembali.' });
  try {
    const { rows } = await db.query('SELECT id, name, email, role, class_name, nisn FROM app_users WHERE id = $1 AND active = true AND "delete"=0', [claims.id]);
    if (!rows[0]) return res.status(401).json({ message: 'Akun tidak aktif atau tidak ditemukan.' });
    req.user = publicUser(rows[0]);
    if (!(req.method === 'POST' && ['/api/audit/access','/api/auth/logout'].includes(req.path)) && !req.path.startsWith('/api/admin/audit-logs') && req.method !== 'GET' && req.method !== 'HEAD') {
      res.once('finish', () => {
        writeAuditLog(req, { status: res.statusCode }).catch((error) => console.error('Gagal mencatat audit aktivitas:', error.message));
      });
    }
    next();
  } catch (error) { next(error); }
}

function allow(...roles) {
  return (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Anda tidak memiliki akses untuk tindakan ini.' });
}

async function initialize() {
  if (!TOKEN_SECRET) throw new Error('TOKEN_SECRET wajib diisi di production.');
  await db.query(`
    CREATE TABLE IF NOT EXISTS app_users (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(180) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL CHECK (role IN ('siswa', 'guru_bk', 'superadmin')),
      class_name VARCHAR(40),
      nisn VARCHAR(32),
      avatar_data BYTEA,
      avatar_type VARCHAR(40),
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS reports (
      id BIGSERIAL PRIMARY KEY,
      reporter_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      title VARCHAR(140) NOT NULL,
      category VARCHAR(40) NOT NULL,
      incident_date DATE,
      incident_time TIME,
      location VARCHAR(140),
      victim_name VARCHAR(180),
      victim_class VARCHAR(80),
      reported_person VARCHAR(180),
      description TEXT NOT NULL,
      evidence_name VARCHAR(255),
      evidence_type VARCHAR(100),
      evidence_data BYTEA,
      assigned_to BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      archived_at TIMESTAMPTZ,
      is_anonymous BOOLEAN NOT NULL DEFAULT false,
      status VARCHAR(20) NOT NULL DEFAULT 'Masuk' CHECK (status IN ('Masuk', 'Ditinjau', 'Ditangani', 'Selesai')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS report_notes (
      id BIGSERIAL PRIMARY KEY,
      report_id BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      author_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      note TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS report_history (
      id BIGSERIAL PRIMARY KEY,
      report_id BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      actor_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      event_type VARCHAR(30) NOT NULL,
      status VARCHAR(20),
      description TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS guru_bk_notification_reads (
      user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      notification_key TEXT NOT NULL,
      read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, notification_key)
    );
    CREATE TABLE IF NOT EXISTS counselor_messages (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      sender_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      report_id BIGINT REFERENCES reports(id) ON DELETE SET NULL,
      message TEXT NOT NULL,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "delete" SMALLINT NOT NULL DEFAULT 0,
      deleted_at TIMESTAMPTZ,
      deleted_by BIGINT,
      deleted_by_name VARCHAR(180),
      deleted_ip VARCHAR(80)
    );
    CREATE INDEX IF NOT EXISTS counselor_messages_student_date_idx ON counselor_messages(student_id,created_at,id) WHERE "delete"=0;
    CREATE TABLE IF NOT EXISTS counseling_sessions (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      counselor_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      report_id BIGINT REFERENCES reports(id) ON DELETE SET NULL,
      scheduled_at TIMESTAMPTZ NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      location VARCHAR(180) NOT NULL DEFAULT '',
      topic VARCHAR(180) NOT NULL DEFAULT 'Sesi konseling',
      result TEXT NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'Terjadwal' CHECK (status IN ('Terjadwal', 'Selesai', 'Dibatalkan')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "delete" SMALLINT NOT NULL DEFAULT 0,
      deleted_at TIMESTAMPTZ,
      deleted_by BIGINT,
      deleted_by_name VARCHAR(180),
      deleted_ip VARCHAR(80)
    );
    CREATE TABLE IF NOT EXISTS activity_logs (
      id BIGSERIAL PRIMARY KEY,
      actor_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      description TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
      user_name VARCHAR(180) NOT NULL DEFAULT '',
      user_email VARCHAR(180) NOT NULL DEFAULT '',
      user_role VARCHAR(30) NOT NULL DEFAULT '',
      event_type VARCHAR(30) NOT NULL DEFAULT 'action',
      action TEXT NOT NULL,
      page VARCHAR(120) NOT NULL DEFAULT '',
      method VARCHAR(12) NOT NULL DEFAULT '',
      path TEXT NOT NULL DEFAULT '',
      response_status SMALLINT,
      ip VARCHAR(80) NOT NULL DEFAULT '',
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "delete" SMALLINT NOT NULL DEFAULT 0,
      deleted_at TIMESTAMPTZ,
      deleted_by BIGINT,
      deleted_by_name VARCHAR(180),
      deleted_ip VARCHAR(80)
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id BIGSERIAL PRIMARY KEY,
      title VARCHAR(180) NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      audience VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'siswa', 'guru_bk')),
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS school_classes (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(40) NOT NULL UNIQUE,
      major VARCHAR(80) NOT NULL DEFAULT '',
      level VARCHAR(10) NOT NULL DEFAULT 'SMP',
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS level VARCHAR(10) NOT NULL DEFAULT 'SMP';
    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS bullying_categories (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL UNIQUE,
      description VARCHAR(300) NOT NULL DEFAULT '',
      image_data_url TEXT NOT NULL DEFAULT '',
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS reports_reporter_idx ON reports(reporter_id);
    CREATE INDEX IF NOT EXISTS reports_status_idx ON reports(status);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS incident_time TIME;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS reported_person VARCHAR(180);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS victim_name VARCHAR(180);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS victim_class VARCHAR(80);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS evidence_name VARCHAR(255);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS evidence_type VARCHAR(100);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS evidence_data BYTEA;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS assigned_to BIGINT REFERENCES app_users(id) ON DELETE SET NULL;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS handled_at TIMESTAMPTZ;
    UPDATE reports SET handled_at=updated_at WHERE handled_at IS NULL AND status <> 'Masuk';
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS avatar_data BYTEA;
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS avatar_type VARCHAR(40);
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS nisn VARCHAR(32);
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS body TEXT NOT NULL DEFAULT '';
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS audience VARCHAR(20) NOT NULL DEFAULT 'all';
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS location VARCHAR(180) NOT NULL DEFAULT '';
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE counseling_sessions ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS image_data_url TEXT NOT NULL DEFAULT '';
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS "delete" SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS deleted_by BIGINT;
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(180);
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE reports ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE report_notes ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE report_history ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE school_classes ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE bullying_categories ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS deleted_ip VARCHAR(80);
    ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_email_key;
    ALTER TABLE school_classes DROP CONSTRAINT IF EXISTS school_classes_name_key;
    ALTER TABLE bullying_categories DROP CONSTRAINT IF EXISTS bullying_categories_name_key;
    CREATE UNIQUE INDEX IF NOT EXISTS app_users_live_email_idx ON app_users(email) WHERE "delete"=0;
    CREATE UNIQUE INDEX IF NOT EXISTS school_classes_live_name_idx ON school_classes(name) WHERE "delete"=0;
    CREATE UNIQUE INDEX IF NOT EXISTS bullying_categories_live_name_idx ON bullying_categories(name) WHERE "delete"=0;
    CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC) WHERE "delete"=0;
    CREATE INDEX IF NOT EXISTS audit_logs_user_idx ON audit_logs(user_id,created_at DESC) WHERE "delete"=0;
    CREATE INDEX IF NOT EXISTS counseling_sessions_student_date_idx ON counseling_sessions(student_id,scheduled_at DESC) WHERE "delete"=0;
    CREATE INDEX IF NOT EXISTS counseling_sessions_counselor_date_idx ON counseling_sessions(counselor_id,scheduled_at DESC) WHERE "delete"=0;
    CREATE OR REPLACE FUNCTION set_row_updated_at() RETURNS TRIGGER AS $$
    BEGIN NEW.updated_at=NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;
    DO $$ DECLARE table_name TEXT; BEGIN
      FOREACH table_name IN ARRAY ARRAY['app_users','reports','report_notes','report_history','counselor_messages','counseling_sessions','activity_logs','audit_logs','announcements','school_classes','app_settings','bullying_categories'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS set_row_updated_at ON %I', table_name);
        EXECUTE format('CREATE TRIGGER set_row_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_row_updated_at()', table_name);
      END LOOP;
    END $$;
    INSERT INTO report_history (report_id,actor_id,event_type,status,description,created_at)
      SELECT r.id,r.reporter_id,'received',r.status,'Laporan diterima.',r.created_at FROM reports r
      WHERE NOT EXISTS (SELECT 1 FROM report_history h WHERE h.report_id=r.id AND h.event_type='received');
  `);

  const existingSidebarColor = await db.query('SELECT setting_value FROM app_settings WHERE setting_key=$1', ['sidebar_color']);
  if (!existingSidebarColor.rows.length) {
    const previousPrimaryColor = await db.query('SELECT setting_value FROM app_settings WHERE setting_key=$1', ['primary_color']);
    if (previousPrimaryColor.rows[0]?.setting_value) DEFAULT_APP_SETTINGS.sidebar_color = previousPrimaryColor.rows[0].setting_value;
  }

  for (const [key, value] of Object.entries(DEFAULT_APP_SETTINGS)) {
    await db.query('INSERT INTO app_settings (setting_key,setting_value) VALUES ($1,$2) ON CONFLICT (setting_key) DO NOTHING', [key, value]);
  }
  await db.query("UPDATE app_settings SET setting_value='#ffffff',updated_at=NOW() WHERE setting_key='background_color' AND setting_value='#f7f9f7'");

  const seedEnabled = process.env.SEED_DEMO_USERS !== 'false';
  const defaults = process.env.NODE_ENV === 'production' ? null : {
    superadmin: ['superadmin@buli.com', 'Superadmin', 'superadmin'],
    guru_bk: ['gurubk@buli.com', 'Guru BK', 'gurubk'],
    siswa: ['siswa@buli.com', 'Siswa Contoh', 'siswa'],
  };
  const accounts = [
    ['superadmin', process.env.SEED_SUPERADMIN_EMAIL, process.env.SEED_SUPERADMIN_NAME || 'Superadmin', process.env.SEED_SUPERADMIN_PASSWORD],
    ['guru_bk', process.env.SEED_GURU_EMAIL, process.env.SEED_GURU_NAME || 'Guru BK', process.env.SEED_GURU_PASSWORD],
    ['siswa', process.env.SEED_SISWA_EMAIL, process.env.SEED_SISWA_NAME || 'Siswa Contoh', process.env.SEED_SISWA_PASSWORD],
  ];
  if (seedEnabled) {
    for (const [role, envEmail, name, envPassword] of accounts) {
      const [defaultEmail, defaultName, defaultPassword] = defaults?.[role] || [];
      const email = envEmail || defaultEmail;
      const password = envPassword || defaultPassword;
      if (!email || !password) continue;
      const passwordHash = await hashPassword(password);
      const accountName = envEmail ? name : defaultName;
      // Seed missing local demo accounts, but preserve any existing account
      // details the school has edited in the database.
      const conflictAction = 'DO NOTHING';
      await db.query(`INSERT INTO app_users (name,email,password_hash,role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) WHERE "delete"=0 ${conflictAction}`, [accountName, email.toLowerCase(), passwordHash, role]);
    }
  }
}

app.get('/api/health', async (_req, res, next) => {
  try { const result = await db.query('SELECT current_database() AS database, NOW() AS time'); res.json({ status: 'ok', ...result.rows[0] }); }
  catch (error) { next(error); }
});

app.get('/api/app/settings', async (_req, res, next) => {
  try {
    const result = await db.query('SELECT setting_key,setting_value FROM app_settings WHERE "delete"=0');
    const settings = { ...DEFAULT_APP_SETTINGS, ...Object.fromEntries(result.rows.map((row) => [row.setting_key, row.setting_value])) };
    delete settings.banner_image_data_url;
    res.json({ settings });
  } catch (error) { next(error); }
});

app.get('/api/app/banner', async (_req, res, next) => {
  try {
    const result = await db.query('SELECT setting_value FROM app_settings WHERE setting_key=$1 AND "delete"=0', ['banner_image_data_url']);
    res.json({ banner_image_data_url: result.rows[0]?.setting_value || '' });
  } catch (error) { next(error); }
});

app.get('/api/admin/settings', auth, allow('superadmin'), async (_req, res, next) => {
  try {
    const result = await db.query('SELECT setting_key,setting_value FROM app_settings');
    res.json({ settings: { ...DEFAULT_APP_SETTINGS, ...Object.fromEntries(result.rows.map((row) => [row.setting_key, row.setting_value])) } });
  } catch (error) { next(error); }
});

app.patch('/api/admin/settings', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const updates = {
      school_name: String(req.body.school_name || '').trim().slice(0, 120),
      bk_email: String(req.body.bk_email || '').trim().slice(0, 180),
      bk_hours: String(req.body.bk_hours || '').trim().slice(0, 120),
      app_name: String(req.body.app_name || DEFAULT_APP_SETTINGS.app_name).trim().slice(0, 120),
      logo_data_url: String(req.body.logo_data_url || '').slice(0, 3_000_000),
      banner_image_data_url: String(req.body.banner_image_data_url || '').slice(0, 3_000_000),
      background_color: String(req.body.background_color || DEFAULT_APP_SETTINGS.background_color),
      primary_color: String(req.body.primary_color || DEFAULT_APP_SETTINGS.primary_color),
      sidebar_color: String(req.body.sidebar_color || DEFAULT_APP_SETTINGS.sidebar_color),
    };
    const validColor = /^#[0-9a-fA-F]{6}$/;
    const validImage = (value) => !value || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
    if (!updates.school_name || !updates.app_name || !updates.bk_hours || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.bk_email) || !validColor.test(updates.background_color) || !validColor.test(updates.primary_color) || !validColor.test(updates.sidebar_color) || !validImage(updates.logo_data_url) || !validImage(updates.banner_image_data_url)) return res.status(400).json({ message: 'Periksa kembali nama, email, jam layanan, logo, foto banner, dan warna aplikasi.' });
    for (const [key, value] of Object.entries(updates)) {
      await db.query('INSERT INTO app_settings (setting_key,setting_value) VALUES ($1,$2) ON CONFLICT (setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_at=NOW()', [key, value]);
    }
    await recordActivity(req.user.id, 'Admin memperbarui pengaturan aplikasi.');
    res.json({ settings: updates, message: 'Pengaturan aplikasi berhasil disimpan.' });
  } catch (error) { next(error); }
});

const BACKUP_TABLES = ['app_users', 'school_classes', 'bullying_categories', 'app_settings', 'announcements', 'reports', 'report_notes', 'report_history', 'counselor_messages', 'counseling_sessions', 'activity_logs', 'audit_logs'];
app.get('/api/admin/backup', auth, allow('superadmin'), async (_req, res, next) => {
  try {
    const data = {};
    for (const table of BACKUP_TABLES) {
      const orderBy = table === 'app_settings' ? 'setting_key' : 'id';
      const result = await db.query(`SELECT * FROM ${table} ORDER BY ${orderBy}`);
      data[table] = result.rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Buffer.isBuffer(value) ? value.toString('base64') : value])));
    }
    res.json({ format: 'ruang-aman-backup', version: 1, createdAt: new Date().toISOString(), data });
  } catch (error) { next(error); }
});

app.post('/api/admin/restore', auth, allow('superadmin'), async (req, res, next) => {
  const backup = req.body;
  if (backup?.format !== 'ruang-aman-backup' || backup?.version !== 1 || !backup?.data || typeof backup.data !== 'object') {
    return res.status(400).json({ message: 'File backup tidak dikenali atau versinya tidak didukung.' });
  }
  let client;
  try {
    client = await db.connect();
    await client.query('BEGIN');
    const counts = {};
    const restoreRows = async (table, columns, rows, conflictSql) => {
      if (!Array.isArray(rows)) throw new Error(`Data ${table} tidak valid.`);
      counts[table] = 0;
      for (const source of rows) {
        if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error(`Baris ${table} tidak valid.`);
        const values = columns.map((column) => {
          const sourceKey = column.replaceAll('"', '');
          const value = source[sourceKey] === undefined && table === 'school_classes' && sourceKey === 'level' ? 'SMP' : source[sourceKey] === undefined && table === 'announcements' && sourceKey === 'audience' ? 'all' : source[sourceKey] === undefined && table === 'counseling_sessions' && sourceKey === 'location' ? '' : source[sourceKey];
          if (['avatar_data', 'evidence_data'].includes(sourceKey)) return value ? Buffer.from(String(value), 'base64') : null;
          if (sourceKey === 'delete') return value === undefined ? 0 : value;
          if (['updated_at', 'created_at'].includes(sourceKey)) return value === undefined ? (source.created_at || new Date()) : value;
          return value === undefined ? null : value;
        });
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(',');
        await client.query(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${placeholders}) ${conflictSql}`, values);
        counts[table] += 1;
      }
    };
    const deleteFields = ['"delete"','deleted_at','deleted_by','deleted_by_name','deleted_ip'];
    const deleteUpdates = '"delete"=EXCLUDED."delete",deleted_at=EXCLUDED.deleted_at,deleted_by=EXCLUDED.deleted_by,deleted_by_name=EXCLUDED.deleted_by_name,deleted_ip=EXCLUDED.deleted_ip';
    await restoreRows('app_users', ['id','name','email','password_hash','role','class_name','nisn','avatar_data','avatar_type','active','created_at','updated_at',...deleteFields], backup.data.app_users || [], `ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,email=EXCLUDED.email,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role,class_name=EXCLUDED.class_name,nisn=EXCLUDED.nisn,avatar_data=EXCLUDED.avatar_data,avatar_type=EXCLUDED.avatar_type,active=EXCLUDED.active,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('school_classes', ['id','name','major','level','active','created_at','updated_at',...deleteFields], backup.data.school_classes || [], `ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,major=EXCLUDED.major,level=EXCLUDED.level,active=EXCLUDED.active,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('bullying_categories', ['id','name','description','image_data_url','active','created_at','updated_at',...deleteFields], backup.data.bullying_categories || [], `ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,image_data_url=EXCLUDED.image_data_url,active=EXCLUDED.active,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('app_settings', ['setting_key','setting_value','created_at','updated_at',...deleteFields], backup.data.app_settings || [], `ON CONFLICT (setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('announcements', ['id','title','body','audience','active','created_at','updated_at',...deleteFields], backup.data.announcements || [], `ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,body=EXCLUDED.body,audience=EXCLUDED.audience,active=EXCLUDED.active,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('reports', ['id','reporter_id','title','category','incident_date','incident_time','location','victim_name','reported_person','description','evidence_name','evidence_type','evidence_data','assigned_to','archived_at','is_anonymous','status','created_at','updated_at','handled_at',...deleteFields], backup.data.reports || [], `ON CONFLICT (id) DO UPDATE SET reporter_id=EXCLUDED.reporter_id,title=EXCLUDED.title,category=EXCLUDED.category,incident_date=EXCLUDED.incident_date,incident_time=EXCLUDED.incident_time,location=EXCLUDED.location,victim_name=EXCLUDED.victim_name,reported_person=EXCLUDED.reported_person,description=EXCLUDED.description,evidence_name=EXCLUDED.evidence_name,evidence_type=EXCLUDED.evidence_type,evidence_data=EXCLUDED.evidence_data,assigned_to=EXCLUDED.assigned_to,archived_at=EXCLUDED.archived_at,is_anonymous=EXCLUDED.is_anonymous,status=EXCLUDED.status,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,handled_at=EXCLUDED.handled_at,${deleteUpdates}`);
    await restoreRows('report_notes', ['id','report_id','author_id','note','created_at','updated_at',...deleteFields], backup.data.report_notes || [], `ON CONFLICT (id) DO UPDATE SET report_id=EXCLUDED.report_id,author_id=EXCLUDED.author_id,note=EXCLUDED.note,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('report_history', ['id','report_id','actor_id','event_type','status','description','created_at','updated_at',...deleteFields], backup.data.report_history || [], `ON CONFLICT (id) DO UPDATE SET report_id=EXCLUDED.report_id,actor_id=EXCLUDED.actor_id,event_type=EXCLUDED.event_type,status=EXCLUDED.status,description=EXCLUDED.description,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('counselor_messages', ['id','student_id','sender_id','report_id','message','read_at','created_at','updated_at',...deleteFields], backup.data.counselor_messages || [], `ON CONFLICT (id) DO UPDATE SET student_id=EXCLUDED.student_id,sender_id=EXCLUDED.sender_id,report_id=EXCLUDED.report_id,message=EXCLUDED.message,read_at=EXCLUDED.read_at,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('counseling_sessions', ['id','student_id','counselor_id','report_id','scheduled_at','duration_minutes','location','topic','result','status','created_at','updated_at',...deleteFields], backup.data.counseling_sessions || [], `ON CONFLICT (id) DO UPDATE SET student_id=EXCLUDED.student_id,counselor_id=EXCLUDED.counselor_id,report_id=EXCLUDED.report_id,scheduled_at=EXCLUDED.scheduled_at,duration_minutes=EXCLUDED.duration_minutes,location=EXCLUDED.location,topic=EXCLUDED.topic,result=EXCLUDED.result,status=EXCLUDED.status,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('activity_logs', ['id','actor_id','description','created_at','updated_at',...deleteFields], backup.data.activity_logs || [], `ON CONFLICT (id) DO UPDATE SET actor_id=EXCLUDED.actor_id,description=EXCLUDED.description,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    await restoreRows('audit_logs', ['id','user_id','user_name','user_email','user_role','event_type','action','page','method','path','response_status','ip','latitude','longitude','user_agent','created_at','updated_at',...deleteFields], backup.data.audit_logs || [], `ON CONFLICT (id) DO UPDATE SET user_id=EXCLUDED.user_id,user_name=EXCLUDED.user_name,user_email=EXCLUDED.user_email,user_role=EXCLUDED.user_role,event_type=EXCLUDED.event_type,action=EXCLUDED.action,page=EXCLUDED.page,method=EXCLUDED.method,path=EXCLUDED.path,response_status=EXCLUDED.response_status,ip=EXCLUDED.ip,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,user_agent=EXCLUDED.user_agent,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,${deleteUpdates}`);
    for (const table of ['app_users','school_classes','bullying_categories','announcements','reports','report_notes','report_history','counselor_messages','counseling_sessions','activity_logs','audit_logs']) {
      await client.query(`SELECT setval(pg_get_serial_sequence('${table}','id'),COALESCE(MAX(id),1),MAX(id) IS NOT NULL) FROM ${table}`);
    }
    await client.query('COMMIT');
    try { await recordActivity(req.user.id, `Admin memulihkan backup dengan mode gabung/update (${Object.values(counts).reduce((sum, count) => sum + count, 0)} baris diproses).`); }
    catch (activityError) { console.error('Restore berhasil, tetapi aktivitas tidak tercatat:', activityError.message); }
    res.json({ message: 'Restore selesai. Data backup digabung dan memperbarui data dengan ID yang sama; data lain tetap dipertahankan.', counts });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.message?.startsWith('Data ') || error.message?.startsWith('Baris ')) return res.status(400).json({ message: error.message });
    next(error);
  } finally { client?.release(); }
});

const SOFT_DELETE_TABLES = {
  users: { table: 'app_users', key: 'id', label: "'Akun: ' || name", detail: "email" },
  classes: { table: 'school_classes', key: 'id', label: "'Kelas: ' || name", detail: "COALESCE(level,'')" },
  categories: { table: 'bullying_categories', key: 'id', label: "'Kategori: ' || name", detail: "COALESCE(description,'')" },
  announcements: { table: 'announcements', key: 'id', label: "'Pengumuman: ' || title", detail: "COALESCE(body,'')" },
  reports: { table: 'reports', key: 'id', label: "'Pengaduan #' || id::text", detail: "COALESCE(title,category,'')" },
  report_notes: { table: 'report_notes', key: 'id', label: "'Catatan #' || id::text", detail: "LEFT(note,180)" },
  report_history: { table: 'report_history', key: 'id', label: "'Riwayat #' || id::text", detail: "LEFT(description,180)" },
  counselor_messages: { table: 'counselor_messages', key: 'id', label: "'Pesan chat #' || id::text", detail: "LEFT(message,180)" },
  counseling_sessions: { table: 'counseling_sessions', key: 'id', label: "'Sesi konseling #' || id::text", detail: "LEFT(topic,180)" },
  activity_logs: { table: 'activity_logs', key: 'id', label: "'Aktivitas #' || id::text", detail: "LEFT(description,180)" },
  settings: { table: 'app_settings', key: 'setting_key', label: "'Pengaturan: ' || setting_key", detail: "'Pengaturan aplikasi'" },
  audit_logs: { table: 'audit_logs', key: 'id', label: "'Log #' || id::text", detail: "LEFT(action,180)" },
};

app.get('/api/admin/restore', auth, allow('superadmin'), async (_req, res, next) => {
  try {
    const groups = await Promise.all(Object.entries(SOFT_DELETE_TABLES).map(async ([entity, config]) => {
      const { rows } = await db.query(`SELECT ${config.key} AS id, ${config.label} AS label, ${config.detail} AS detail, created_at, deleted_at, deleted_by, deleted_by_name, deleted_ip FROM ${config.table} WHERE "delete"=1`);
      return rows.map((row) => ({ ...row, id: String(row.id), entity }));
    }));
    res.json({ items: groups.flat().sort((a, b) => new Date(b.deleted_at || 0) - new Date(a.deleted_at || 0)) });
  } catch (error) { next(error); }
});

app.post('/api/admin/restore/:entity/:id', auth, allow('superadmin'), async (req, res, next) => {
  const config = SOFT_DELETE_TABLES[req.params.entity];
  if (!config) return res.status(404).json({ message: 'Jenis data tidak ditemukan.' });
  try {
    const result = await db.query(`UPDATE ${config.table} SET "delete"=0,deleted_at=NULL,deleted_by=NULL,deleted_by_name=NULL,deleted_ip=NULL,updated_at=NOW() WHERE ${config.key}=$1 AND "delete"=1 RETURNING ${config.key} AS id`, [req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Data tidak ditemukan atau sudah dipulihkan.' });
    await recordActivity(req.user.id, `Admin memulihkan data ${req.params.entity} (${req.params.id}).`);
    res.json({ message: 'Data berhasil dipulihkan.' });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Data tidak dapat dipulihkan karena nama atau email tersebut sudah digunakan.' });
    next(error);
  }
});

app.delete('/api/admin/restore/:entity/:id', auth, allow('superadmin'), async (req, res, next) => {
  const config = SOFT_DELETE_TABLES[req.params.entity];
  if (!config) return res.status(404).json({ message: 'Jenis data tidak ditemukan.' });
  try {
    const current = await db.query(`SELECT ${config.key} AS id, ${config.label} AS label, ${config.table === 'app_users' ? 'role,active' : 'NULL::text AS role,NULL::boolean AS active'} FROM ${config.table} WHERE ${config.key}=$1 AND "delete"=1`, [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Data tidak ditemukan atau sudah dihapus permanen.' });
    if (config.table === 'app_users') {
      if (Number(current.rows[0].id) === Number(req.user.id)) return res.status(400).json({ message: 'Akun yang sedang digunakan tidak dapat dihapus permanen.' });
      if (current.rows[0].role === 'superadmin' && current.rows[0].active) {
        const remaining = await db.query('SELECT COUNT(*)::int AS count FROM app_users WHERE role=$1 AND active=true AND "delete"=0 AND id<>$2', ['superadmin', current.rows[0].id]);
        if (!remaining.rows[0].count) return res.status(409).json({ message: 'Superadmin aktif terakhir tidak dapat dihapus permanen.' });
      }
    }
    await db.query(`DELETE FROM ${config.table} WHERE ${config.key}=$1 AND "delete"=1`, [req.params.id]);
    await recordActivity(req.user.id, `Admin menghapus permanen ${req.params.entity}: ${current.rows[0].label}.`);
    res.json({ message: `${current.rows[0].label} berhasil dihapus permanen.` });
  } catch (error) { next(error); }
});

app.get('/api/announcements', auth, async (req, res, next) => {
  try {
    const result = req.user.role === 'superadmin'
      ? await db.query('SELECT id,title,body,audience,active,created_at,updated_at FROM announcements WHERE "delete"=0 ORDER BY active DESC,updated_at DESC')
      : req.user.role === 'guru_bk'
        ? await db.query("SELECT id,title,body,audience,active,created_at,updated_at FROM announcements WHERE active=true AND \"delete\"=0 ORDER BY updated_at DESC")
        : await db.query("SELECT id,title,body,audience,active,created_at,updated_at FROM announcements WHERE active=true AND \"delete\"=0 AND (audience='all' OR audience=$1) ORDER BY updated_at DESC", [req.user.role]);
    res.json({ announcements: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/announcements', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim(); const body = String(req.body.body || '').trim();
    const audience = ['all', 'siswa', 'guru_bk'].includes(req.body.audience) ? req.body.audience : 'all';
    const active = typeof req.body.active === 'boolean' ? req.body.active : false;
    if (!title || !body) return res.status(400).json({ message: 'Judul dan isi pengumuman wajib diisi.' });
    if (title.length > 180) return res.status(400).json({ message: 'Judul maksimal 180 karakter.' });
    const result = await db.query('INSERT INTO announcements (title,body,audience,active) VALUES ($1,$2,$3,$4) RETURNING id,title,body,audience,active,created_at,updated_at', [title, body, audience, active]);
    await recordActivity(req.user.id, `Admin ${active ? 'mempublikasikan' : 'menyimpan draft'} pengumuman: ${title}.`);
    res.status(201).json({ announcement: result.rows[0] });
  } catch (error) { next(error); }
});

app.patch('/api/announcements/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const current = await db.query('SELECT id,title,body,audience,active FROM announcements WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Pengumuman tidak ditemukan.' });
    const previous = current.rows[0];
    const title = String(req.body.title ?? previous.title).trim(); const body = String(req.body.body ?? previous.body).trim();
    const audience = req.body.audience ?? previous.audience;
    const active = req.body.active ?? previous.active;
    if (!title || !body || title.length > 180 || !['all', 'siswa', 'guru_bk'].includes(audience) || typeof active !== 'boolean') return res.status(400).json({ message: 'Judul, isi, penerima, dan status pengumuman harus valid.' });
    const result = await db.query('UPDATE announcements SET title=$1,body=$2,audience=$3,active=$4,updated_at=NOW() WHERE id=$5 AND "delete"=0 RETURNING id,title,body,audience,active,created_at,updated_at', [title, body, audience, active, req.params.id]);
    await recordActivity(req.user.id, `Admin memperbarui pengumuman: ${title}.`);
    res.json({ announcement: result.rows[0] });
  } catch (error) { next(error); }
});

app.delete('/api/announcements/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const result = await markDeleted('announcements', 'id', req.params.id, req);
    if (!result.rows[0]) return res.status(404).json({ message: 'Pengumuman tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin menghapus pengumuman: ${result.rows[0].title}.`);
    res.json({ message: 'Pengumuman berhasil dihapus.' });
  } catch (error) { next(error); }
});

app.get('/api/categories', auth, async (req, res, next) => {
  try {
    const result = req.user.role === 'superadmin'
      ? await db.query('SELECT id,name,description,image_data_url,active FROM bullying_categories WHERE "delete"=0 ORDER BY name')
      : await db.query(`SELECT id,name,description,active,
          CASE WHEN image_data_url='' THEN '' ELSE '/api/categories/' || id::text || '/image?v=' || (EXTRACT(EPOCH FROM updated_at)*1000)::bigint::text END AS image_url
        FROM bullying_categories WHERE active=true AND "delete"=0 ORDER BY name`);
    res.json({ categories: result.rows });
  } catch (error) { next(error); }
});

app.get('/api/categories/:id/image', async (req, res, next) => {
  try {
    const result = await db.query('SELECT image_data_url FROM bullying_categories WHERE id=$1 AND active=true AND "delete"=0', [req.params.id]);
    const match = String(result.rows[0]?.image_data_url || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=86400');
    res.type(`image/${match[1]}`).send(Buffer.from(match[2], 'base64'));
  } catch (error) { next(error); }
});

app.post('/api/categories', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(); const description = String(req.body.description || '').trim(); const image = String(req.body.image_data_url || '').slice(0, 3_000_000);
    if (!name || name.length > 80) return res.status(400).json({ message: 'Nama kategori wajib diisi (maksimal 80 karakter).' });
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return res.status(400).json({ message: 'Foto kategori wajib diunggah dalam format PNG, JPG, atau WebP.' });
    const result = await db.query('INSERT INTO bullying_categories (name,description,image_data_url) VALUES ($1,$2,$3) RETURNING id,name,description,image_data_url,active', [name, description.slice(0, 300), image]);
    await recordActivity(req.user.id, `Admin menambahkan kategori bullying: ${name}.`);
    res.status(201).json({ category: result.rows[0] });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Nama kategori sudah ada.' }); next(error); }
});

app.patch('/api/categories/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(); const description = String(req.body.description || '').trim(); const image = typeof req.body.image_data_url === 'string' ? req.body.image_data_url.slice(0, 3_000_000) : null;
    const active = req.body.active;
    if (!name || name.length > 80 || typeof active !== 'boolean') return res.status(400).json({ message: 'Nama kategori dan status harus valid.' });
    if (image !== null && image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return res.status(400).json({ message: 'Foto kategori harus PNG, JPG, atau WebP.' });
    const result = await db.query('UPDATE bullying_categories SET name=$1,description=$2,active=$3,image_data_url=COALESCE(NULLIF($4,\'\'),image_data_url),updated_at=NOW() WHERE id=$5 AND "delete"=0 RETURNING id,name,description,image_data_url,active', [name, description.slice(0, 300), active, image, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin memperbarui kategori bullying: ${name}.`);
    res.json({ category: result.rows[0] });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Nama kategori sudah digunakan.' }); next(error); }
});

app.delete('/api/categories/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const category = await db.query('SELECT id,name FROM bullying_categories WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!category.rows[0]) return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    const used = await db.query('SELECT COUNT(*)::int AS count FROM reports WHERE category=$1 AND "delete"=0', [category.rows[0].name]);
    if (used.rows[0].count) return res.status(409).json({ message: 'Kategori sudah dipakai pada pengaduan. Nonaktifkan kategori agar data lama tetap utuh.' });
    const deleted = await markDeleted('bullying_categories', 'id', req.params.id, req);
    if (!deleted.rows[0]) return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin menghapus kategori bullying: ${category.rows[0].name}.`);
    res.json({ message: 'Kategori berhasil dihapus.' });
  } catch (error) { next(error); }
});

app.get('/api/classes', auth, allow('superadmin', 'guru_bk', 'siswa'), async (req, res, next) => {
  try { const result = await db.query('SELECT id,name,major,level,active,created_at,updated_at FROM school_classes WHERE "delete"=0 AND ($1=$2 OR active=true) ORDER BY name', [req.user.role, 'superadmin']); res.json({ classes: result.rows }); }
  catch (error) { next(error); }
});

app.get('/api/classes/:id/students', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const schoolClass = await db.query('SELECT id,name FROM school_classes WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!schoolClass.rows[0]) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    const students = await db.query(`SELECT id,name,email,class_name,active,created_at,updated_at FROM app_users
      WHERE role='siswa' AND class_name=$1 AND "delete"=0 ORDER BY name`, [schoolClass.rows[0].name]);
    res.json({ class: schoolClass.rows[0], students: students.rows });
  } catch (error) { next(error); }
});

app.post('/api/classes', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(); const major = String(req.body.major || '').trim();
    const level = String(req.body.level || 'SMP').trim().toUpperCase();
    if (!name || name.length > 40) return res.status(400).json({ message: 'Nama kelas wajib diisi (maksimal 40 karakter).' });
    if (!['SMP', 'SMK'].includes(level)) return res.status(400).json({ message: 'Jenjang kelas harus SMP atau SMK.' });
    const result = await db.query('INSERT INTO school_classes (name,major,level) VALUES ($1,$2,$3) RETURNING id,name,major,level,active,created_at', [name, major.slice(0, 80), level]);
    await recordActivity(req.user.id, `Admin menambahkan kelas ${name}${major ? ` jurusan ${major}` : ''}.`);
    res.status(201).json({ class: result.rows[0] });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Nama kelas sudah ada.' }); next(error); }
});

app.patch('/api/classes/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(); const major = String(req.body.major || '').trim(); const active = req.body.active;
    if (!name || name.length > 40 || typeof active !== 'boolean') return res.status(400).json({ message: 'Nama kelas dan status harus valid.' });
    const current = await db.query('SELECT name,level FROM school_classes WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    const level = String(req.body.level ?? current.rows[0].level ?? 'SMP').trim().toUpperCase();
    if (!['SMP', 'SMK'].includes(level)) return res.status(400).json({ message: 'Jenjang kelas harus SMP atau SMK.' });
    const result = await db.query('UPDATE school_classes SET name=$1,major=$2,level=$3,active=$4 WHERE id=$5 AND "delete"=0 RETURNING id,name,major,level,active,created_at,updated_at', [name, major.slice(0, 80), level, active, req.params.id]);
    if (current.rows[0].name !== name) await db.query('UPDATE app_users SET class_name=$1 WHERE class_name=$2 AND role=$3 AND "delete"=0', [name, current.rows[0].name, 'siswa']);
    await recordActivity(req.user.id, `Admin memperbarui data kelas ${name}.`);
    res.json({ class: result.rows[0] });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Nama kelas sudah digunakan.' }); next(error); }
});

app.delete('/api/classes/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const current = await db.query('SELECT name FROM school_classes WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    const assigned = await db.query('SELECT COUNT(*)::int AS count FROM app_users WHERE role=$1 AND class_name=$2 AND "delete"=0', ['siswa', current.rows[0].name]);
    if (assigned.rows[0].count) return res.status(409).json({ message: 'Kelas masih digunakan siswa. Pindahkan siswa ke kelas lain sebelum menghapusnya.' });
    const result = await markDeleted('school_classes', 'id', req.params.id, req);
    if (!result.rows[0]) return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin menghapus data kelas ${result.rows[0].name}.`);
    res.json({ message: 'Kelas berhasil dihapus.' });
  } catch (error) { next(error); }
});

app.get('/api/admin/notifications', auth, allow('superadmin'), async (_req, res, next) => {
  try {
    const result = await db.query(`SELECT * FROM (
      SELECT 'activity' AS type,a.description AS message,a.created_at,COALESCE(u.name,'Admin') AS actor_name,NULL::text AS report_code
      FROM activity_logs a LEFT JOIN app_users u ON u.id=a.actor_id AND u."delete"=0 WHERE a."delete"=0
      UNION ALL
      SELECT 'report' AS type,('Pengaduan baru PGD' || LPAD(r.id::text,3,'0') || ' dari ' || CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Siswa') END || '.') AS message,r.created_at,
        CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Siswa') END AS actor_name,'PGD' || LPAD(r.id::text,3,'0') AS report_code
      FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_id AND u."delete"=0
      WHERE r."delete"=0
    ) events ORDER BY created_at DESC LIMIT 40`);
    res.json({ notifications: result.rows });
  } catch (error) { next(error); }
});

app.get('/api/guru-bk/notifications', auth, allow('guru_bk'), async (req, res, next) => {
  try {
    const result = await db.query(`SELECT events.*,
      events.type || ':' || COALESCE(events.report_id::text,'') || ':' || COALESCE(events.session_id::text,'') || ':' || events.created_at::text AS notification_key
      FROM (
      SELECT 'report_new' AS type,('Pengaduan PGD' || LPAD(r.id::text,3,'0') || ' dari ' || CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Siswa') END || '.') AS message,
        CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Siswa') END AS actor_name,
        r.created_at,r.id AS report_id,NULL::bigint AS session_id,'PGD' || LPAD(r.id::text,3,'0') AS report_code
      FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_id AND u."delete"=0
      WHERE r."delete"=0
      UNION ALL
      SELECT 'verification' AS type,('PGD' || LPAD(r.id::text,3,'0') || ' menunggu verifikasi.') AS message,
        CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Siswa') END AS actor_name,
        r.created_at,r.id AS report_id,NULL::bigint AS session_id,'PGD' || LPAD(r.id::text,3,'0') AS report_code
      FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_id AND u."delete"=0
      WHERE r."delete"=0 AND r.status='Masuk'
      UNION ALL
      SELECT 'counseling' AS type,('Jadwal konseling dengan ' || u.name || ' pada ' || to_char(s.scheduled_at AT TIME ZONE 'Asia/Jakarta','DD Mon YYYY HH24:MI') || '.') AS message,
        COALESCE(c.name,'Guru BK') AS actor_name,s.created_at,s.report_id,s.id AS session_id,
        CASE WHEN s.report_id IS NULL THEN NULL ELSE 'PGD' || LPAD(s.report_id::text,3,'0') END AS report_code
      FROM counseling_sessions s JOIN app_users u ON u.id=s.student_id AND u."delete"=0
      LEFT JOIN app_users c ON c.id=s.counselor_id AND c."delete"=0
      WHERE s."delete"=0 AND s.status<>'Dibatalkan'
      UNION ALL
      SELECT 'report_update' AS type,h.description AS message,COALESCE(u.name,'Pengguna'),
        h.created_at,h.report_id,NULL::bigint,'PGD' || LPAD(h.report_id::text,3,'0')
      FROM report_history h JOIN reports r ON r.id=h.report_id AND r."delete"=0
      LEFT JOIN app_users u ON u.id=h.actor_id AND u."delete"=0
      WHERE h."delete"=0 AND h.event_type IN ('status','note','assignment')
      UNION ALL
      SELECT 'announcement' AS type,('Pengumuman baru: ' || a.title) AS message,'Sekolah' AS actor_name,
        a.updated_at,NULL::bigint,NULL::bigint,NULL::text
      FROM announcements a
      WHERE a.active=true AND a."delete"=0 AND a.audience IN ('all','guru_bk')
    ) events
      WHERE NOT EXISTS (
        SELECT 1 FROM guru_bk_notification_reads nr
        WHERE nr.user_id=$1
          AND nr.notification_key=events.type || ':' || COALESCE(events.report_id::text,'') || ':' || COALESCE(events.session_id::text,'') || ':' || events.created_at::text
      )
      ORDER BY events.created_at DESC LIMIT 100`, [req.user.id]);
    res.json({ notifications: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/guru-bk/notifications/read', auth, allow('guru_bk'), async (req, res, next) => {
  try {
    const notificationKey = String(req.body.notification_key || '').trim();
    if (!notificationKey || notificationKey.length > 500) return res.status(400).json({ message: 'Notifikasi tidak valid.' });
    await db.query(`INSERT INTO guru_bk_notification_reads (user_id,notification_key)
      VALUES ($1,$2) ON CONFLICT (user_id,notification_key) DO NOTHING`, [req.user.id, notificationKey]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

app.get('/api/student/notifications', auth, allow('siswa'), async (req, res, next) => {
  try {
    const result = await db.query(`SELECT * FROM (
      SELECT 'report_received' AS type,
        ('Pengaduan PGD' || LPAD(r.id::text,3,'0') || ' berhasil dikirim.') AS message,
        r.created_at,r.id AS report_id,NULL::bigint AS session_id,
        'PGD' || LPAD(r.id::text,3,'0') AS report_code
      FROM reports r
      WHERE r.reporter_id=$1 AND r."delete"=0
      UNION ALL
      SELECT CASE h.status WHEN 'Ditinjau' THEN 'report_verified' WHEN 'Ditangani' THEN 'report_processing' ELSE 'report_completed' END,
        CASE h.status
          WHEN 'Ditinjau' THEN ('Pengaduan PGD' || LPAD(h.report_id::text,3,'0') || ' telah diverifikasi.')
          WHEN 'Ditangani' THEN ('Pengaduan PGD' || LPAD(h.report_id::text,3,'0') || ' sedang diproses.')
          ELSE ('Pengaduan PGD' || LPAD(h.report_id::text,3,'0') || ' telah selesai ditangani.')
        END,
        h.created_at,h.report_id,NULL::bigint,'PGD' || LPAD(h.report_id::text,3,'0')
      FROM report_history h JOIN reports r ON r.id=h.report_id AND r.reporter_id=$1 AND r."delete"=0
      WHERE h."delete"=0 AND h.event_type='status' AND h.status IN ('Ditinjau','Ditangani','Selesai')
      UNION ALL
      SELECT 'counseling_scheduled',
        ('Jadwal konseling telah dibuat untuk ' || to_char(s.scheduled_at AT TIME ZONE 'Asia/Jakarta','DD Mon YYYY pukul HH24:MI') || CASE WHEN s.location<>'' THEN ' di ' || s.location ELSE '' END || '.'),
        s.created_at,s.report_id,s.id,
        CASE WHEN s.report_id IS NULL THEN NULL ELSE 'PGD' || LPAD(s.report_id::text,3,'0') END
      FROM counseling_sessions s WHERE s.student_id=$1 AND s."delete"=0 AND s.status<>'Dibatalkan'
      UNION ALL
      SELECT 'chat_message' AS type,
        ('Pesan baru dari ' || COALESCE(u.name,'Guru BK') || ' di Chat Guru BK.') AS message,
        m.created_at,m.report_id,NULL::bigint,
        CASE WHEN m.report_id IS NULL THEN NULL ELSE 'PGD' || LPAD(m.report_id::text,3,'0') END
      FROM counselor_messages m JOIN app_users u ON u.id=m.sender_id AND u."delete"=0
      WHERE m.student_id=$1 AND m.sender_id<>$1 AND m."delete"=0
      UNION ALL
      SELECT 'announcement' AS type,('Pengumuman baru: ' || a.title) AS message,
        a.updated_at,NULL::bigint,NULL::bigint,NULL::text
      FROM announcements a
      WHERE a.active=true AND a."delete"=0 AND a.audience IN ('all','siswa')
    ) events ORDER BY created_at DESC LIMIT 100`, [req.user.id]);
    const unreadChat = await db.query(`SELECT COUNT(*)::int AS count FROM counselor_messages
      WHERE student_id=$1 AND sender_id<>$1 AND read_at IS NULL AND "delete"=0`, [req.user.id]);
    res.json({ notifications: result.rows, unreadChatCount: unreadChat.rows[0]?.count || 0 });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.' });
    const { rows } = await db.query('SELECT * FROM app_users WHERE email = $1 AND active = true AND "delete"=0', [email]);
    if (!rows[0]) return res.status(401).json({ message: 'Email atau kata sandi tidak cocok.' });
    if (!await verifyPassword(password, rows[0].password_hash)) return res.status(401).json({ message: 'Email atau kata sandi tidak cocok.' });
    const user = publicUser(rows[0]);
    req.user = user;
    await writeAuditLog(req, { eventType:'action', action:'Masuk ke aplikasi', method:'LOGIN', path:'/api/auth/login', status:200 })
      .catch((auditError) => console.error('Gagal mencatat login:', auditError.message));
    res.json({ token: signToken(user), user });
  } catch (error) { next(error); }
});

app.get('/api/auth/me', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT avatar_data,avatar_type FROM app_users WHERE id=$1 AND "delete"=0', [req.user.id]);
    res.json({ user: { ...req.user, ...publicUser({ ...req.user, ...result.rows[0] }) } });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', auth, async (req, res, next) => {
  try {
    await writeAuditLog(req, { eventType:'action', action:'Keluar dari aplikasi', status:200 });
    res.json({ message:'Aktivitas keluar tercatat.' });
  } catch (error) { next(error); }
});

app.post('/api/auth/change-password', auth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    if (newPassword.length < 8) return res.status(400).json({ message: 'Kata sandi baru minimal 8 karakter.' });
    const account = await db.query('SELECT password_hash FROM app_users WHERE id=$1 AND "delete"=0', [req.user.id]);
    if (!account.rows[0] || !await verifyPassword(currentPassword, account.rows[0].password_hash)) return res.status(400).json({ message: 'Kata sandi saat ini tidak cocok.' });
    await db.query('UPDATE app_users SET password_hash=$1 WHERE id=$2', [await hashPassword(newPassword), req.user.id]);
    await recordActivity(req.user.id, 'Admin memperbarui kata sandi akun.');
    res.json({ message: 'Kata sandi berhasil diperbarui.' });
  } catch (error) { next(error); }
});

app.get('/api/dashboard', auth, async (req, res, next) => {
  try {
    const where = req.user.role === 'siswa' ? 'WHERE "delete"=0 AND reporter_id = $1' : 'WHERE "delete"=0';
    const monthlyScope = req.user.role === 'siswa' ? 'AND r.reporter_id = $1' : '';
    const args = req.user.role === 'siswa' ? [req.user.id] : [];
    const [total, statuses, recent, monthly] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS count FROM reports ${where}`, args),
      db.query(`SELECT status, COUNT(*)::int AS count FROM reports ${where} GROUP BY status`, args),
      listReportsFor(req.user),
      db.query(`SELECT TO_CHAR(months.month, 'YYYY-MM') AS month, COUNT(r.id)::int AS count
        FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '11 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS months(month)
        LEFT JOIN reports r ON date_trunc('month', r.created_at) = months.month AND r."delete"=0 ${monthlyScope}
        GROUP BY months.month ORDER BY months.month`, args),
    ]);
    res.json({ total: total.rows[0].count, statuses: Object.fromEntries(statuses.rows.map((row) => [row.status, row.count])), recent: recent.slice(0, 5), monthly: monthly.rows });
  } catch (error) { next(error); }
});

app.get('/api/admin/dashboard', auth, allow('superadmin'), async (_req, res, next) => {
  try {
    const [users, reports, statuses, monthly, categories, latest, activities, system, announcements, categoryCount] = await Promise.all([
      db.query('SELECT role, COUNT(*)::int AS count FROM app_users WHERE "delete"=0 GROUP BY role'),
      db.query('SELECT COUNT(*)::int AS count FROM reports WHERE "delete"=0'),
      db.query('SELECT status, COUNT(*)::int AS count FROM reports WHERE "delete"=0 GROUP BY status'),
      db.query(`SELECT TO_CHAR(months.month, 'YYYY-MM') AS month, COUNT(r.id)::int AS count
        FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '11 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS months(month)
        LEFT JOIN reports r ON date_trunc('month', r.created_at) = months.month AND r."delete"=0
        GROUP BY months.month ORDER BY months.month`),
      db.query('SELECT category, COUNT(*)::int AS count FROM reports WHERE "delete"=0 GROUP BY category ORDER BY count DESC, category'),
      db.query('SELECT id,category,created_at,status FROM reports WHERE "delete"=0 ORDER BY created_at DESC LIMIT 8'),
      db.query('SELECT a.description,a.created_at,COALESCE(u.name,\'Admin\') AS actor_name FROM activity_logs a LEFT JOIN app_users u ON u.id=a.actor_id WHERE a."delete"=0 ORDER BY a.created_at DESC LIMIT 8'),
      db.query(`SELECT COUNT(*) FILTER (WHERE active=true)::int AS active_users,
        COUNT(*) FILTER (WHERE active=false)::int AS inactive_users FROM app_users WHERE "delete"=0`),
      db.query('SELECT COUNT(*)::int AS count FROM announcements WHERE active=true AND "delete"=0'),
      db.query('SELECT COUNT(*)::int AS count FROM bullying_categories WHERE active=true AND "delete"=0'),
    ]);
    const roleCounts = Object.fromEntries(users.rows.map((row) => [row.role, row.count]));
    const statusCounts = Object.fromEntries(statuses.rows.map((row) => [row.status, row.count]));
    const reportCount = reports.rows[0].count;
    res.json({
      cards: {
        totalUsers: Object.values(roleCounts).reduce((sum, count) => sum + count, 0),
        students: roleCounts.siswa || 0, counselors: roleCounts.guru_bk || 0, admins: roleCounts.superadmin || 0,
        totalReports: reportCount, waiting: statusCounts.Masuk || 0,
        processing: (statusCounts.Ditinjau || 0) + (statusCounts.Ditangani || 0), done: statusCounts.Selesai || 0,
      },
      monthly: monthly.rows,
      categories: categories.rows,
      statuses: [
        { status: 'Menunggu', count: statusCounts.Masuk || 0 },
        { status: 'Diproses', count: (statusCounts.Ditinjau || 0) + (statusCounts.Ditangani || 0) },
        { status: 'Selesai', count: statusCounts.Selesai || 0 },
      ],
      latestReports: latest.rows.map((row) => ({
        ...row,
        code: `PGD${String(row.id).padStart(3, '0')}`,
        status: row.status === 'Masuk' ? 'Menunggu' : ['Ditinjau', 'Ditangani'].includes(row.status) ? 'Diproses' : 'Selesai',
      })),
      activities: activities.rows,
      system: { ...system.rows[0], bullyingCategories: categoryCount.rows[0].count, activeAnnouncements: announcements.rows[0].count },
    });
  } catch (error) { next(error); }
});

app.post('/api/audit/access', auth, async (req, res, next) => {
  try {
    const page = String(req.body.page || '').trim().slice(0, 120);
    const path = String(req.body.path || '').trim().slice(0, 500);
    if (!page) return res.status(400).json({ message: 'Nama halaman wajib diisi.' });
    await writeAuditLog(req, { eventType: 'access', action: `Membuka halaman ${page}`, page, method: 'VIEW', path: path || page, status: 200 });
    res.status(201).json({ message: 'Akses halaman tercatat.' });
  } catch (error) { next(error); }
});

app.get('/api/admin/audit-logs', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const limit = Math.max(1, Math.min(200, Number.parseInt(req.query.limit, 10) || 50));
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * limit;
    const [logs, count] = await Promise.all([
      db.query(`SELECT id,user_id,user_name,user_email,user_role,event_type,action,page,method,path,response_status,ip,latitude,longitude,user_agent,created_at
        FROM audit_logs WHERE "delete"=0 ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
      db.query('SELECT COUNT(*)::int AS total FROM audit_logs WHERE "delete"=0'),
    ]);
    res.json({ logs: logs.rows, total: count.rows[0].total, page, limit });
  } catch (error) { next(error); }
});

async function recordActivity(actorId, description) {
  await db.query('INSERT INTO activity_logs (actor_id,description) VALUES ($1,$2)', [actorId, description]);
}

function requesterIp(req) {
  return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
}

async function markDeleted(table, idColumn, id, req) {
  return db.query(`UPDATE ${table} SET "delete"=1,deleted_at=NOW(),deleted_by=$1,deleted_by_name=$2,deleted_ip=$3 WHERE ${idColumn}=$4 AND "delete"=0 RETURNING *`, [req.user.id, req.user.name, requesterIp(req), id]);
}

function reportCode(id) { return `PGD${String(id).padStart(3, '0')}`; }

async function getChatMessages(studentId) {
  const { rows } = await db.query(`SELECT m.id,m.student_id,m.sender_id,m.report_id,m.message,m.read_at,m.created_at,
      u.name AS sender_name,u.role AS sender_role,
      CASE WHEN m.report_id IS NULL THEN NULL ELSE 'PGD' || LPAD(m.report_id::text,3,'0') END AS report_code
    FROM counselor_messages m JOIN app_users u ON u.id=m.sender_id
    WHERE m.student_id=$1 AND m."delete"=0
    ORDER BY m.created_at ASC,m.id ASC`, [studentId]);
  return rows;
}

app.get('/api/chat/messages', auth, allow('siswa'), async (req, res, next) => {
  try {
    await db.query(`UPDATE counselor_messages SET read_at=NOW() WHERE student_id=$1 AND sender_id<>$1 AND read_at IS NULL AND "delete"=0`, [req.user.id]);
    res.json({ messages: await getChatMessages(req.user.id) });
  } catch (error) { next(error); }
});

app.post('/api/chat/messages', auth, allow('siswa'), async (req, res, next) => {
  try {
    const message = String(req.body.message || '').trim();
    const reportId = req.body.reportId ? Number(req.body.reportId) : null;
    if (!message || message.length > 4000) return res.status(400).json({ message: 'Pesan wajib diisi dan maksimal 4.000 karakter.' });
    if (reportId !== null && (!Number.isSafeInteger(reportId) || reportId < 1)) return res.status(400).json({ message: 'Pengaduan terkait tidak valid.' });
    if (reportId !== null) {
      const report = await db.query('SELECT id FROM reports WHERE id=$1 AND reporter_id=$2 AND "delete"=0', [reportId, req.user.id]);
      if (!report.rows[0]) return res.status(404).json({ message: 'Pengaduan terkait tidak ditemukan.' });
    }
    await db.query('INSERT INTO counselor_messages (student_id,sender_id,report_id,message) VALUES ($1,$1,$2,$3)', [req.user.id, reportId, message]);
    res.status(201).json({ messages: await getChatMessages(req.user.id) });
  } catch (error) { next(error); }
});

app.get('/api/guru-bk/chat/conversations', auth, allow('guru_bk'), async (_req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT latest.student_id,u.name AS student_name,u.class_name,
        latest.message AS last_message,latest.created_at AS last_message_at,
        COALESCE(unread.count,0)::int AS unread_count
      FROM (SELECT DISTINCT ON (student_id) student_id,message,created_at
        FROM counselor_messages WHERE "delete"=0 ORDER BY student_id,created_at DESC,id DESC) latest
      JOIN app_users u ON u.id=latest.student_id AND u.role='siswa' AND u.active=true AND u."delete"=0
      LEFT JOIN LATERAL (SELECT COUNT(*) AS count FROM counselor_messages m
        WHERE m.student_id=latest.student_id AND m.sender_id=latest.student_id AND m.read_at IS NULL AND m."delete"=0) unread ON true
      ORDER BY latest.created_at DESC`);
    res.json({ conversations: rows });
  } catch (error) { next(error); }
});

app.get('/api/guru-bk/chat/:studentId', auth, allow('guru_bk'), async (req, res, next) => {
  try {
    const studentId = Number(req.params.studentId);
    if (!Number.isSafeInteger(studentId) || studentId < 1) return res.status(400).json({ message: 'Siswa tidak valid.' });
    const student = await db.query(`SELECT id FROM app_users WHERE id=$1 AND role='siswa' AND "delete"=0`, [studentId]);
    if (!student.rows[0]) return res.status(404).json({ message: 'Percakapan siswa tidak ditemukan.' });
    await db.query(`UPDATE counselor_messages SET read_at=NOW() WHERE student_id=$1 AND sender_id=$1 AND read_at IS NULL AND "delete"=0`, [studentId]);
    res.json({ messages: await getChatMessages(studentId) });
  } catch (error) { next(error); }
});

app.post('/api/guru-bk/chat/:studentId', auth, allow('guru_bk'), async (req, res, next) => {
  try {
    const studentId = Number(req.params.studentId);
    const message = String(req.body.message || '').trim();
    const reportId = req.body.reportId ? Number(req.body.reportId) : null;
    if (!Number.isSafeInteger(studentId) || studentId < 1) return res.status(400).json({ message: 'Siswa tidak valid.' });
    if (!message || message.length > 4000) return res.status(400).json({ message: 'Pesan wajib diisi dan maksimal 4.000 karakter.' });
    const student = await db.query(`SELECT id FROM app_users WHERE id=$1 AND role='siswa' AND active=true AND "delete"=0`, [studentId]);
    if (!student.rows[0]) return res.status(404).json({ message: 'Siswa tidak ditemukan.' });
    if (reportId !== null) {
      if (!Number.isSafeInteger(reportId) || reportId < 1) return res.status(400).json({ message: 'Pengaduan terkait tidak valid.' });
      const report = await db.query('SELECT id FROM reports WHERE id=$1 AND reporter_id=$2 AND "delete"=0', [reportId, studentId]);
      if (!report.rows[0]) return res.status(404).json({ message: 'Pengaduan terkait tidak ditemukan.' });
    }
    await db.query('INSERT INTO counselor_messages (student_id,sender_id,report_id,message) VALUES ($1,$2,$3,$4)', [studentId, req.user.id, reportId, message]);
    res.status(201).json({ messages: await getChatMessages(studentId) });
  } catch (error) { next(error); }
});

async function listReportsFor(user) {
  const result = user.role === 'siswa'
    ? await db.query(`SELECT r.*, CASE WHEN r.is_anonymous THEN 'Rahasia' ELSE u.name END AS reporter_name, u.class_name AS reporter_class, c.name AS counselor_name FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_id AND u."delete"=0 LEFT JOIN app_users c ON c.id=r.assigned_to AND c."delete"=0 WHERE r."delete"=0 AND r.reporter_id=$1 ORDER BY r.created_at DESC`, [user.id])
    : await db.query(`SELECT r.*, CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(u.name,'Akun dihapus') END AS reporter_name, u.class_name AS reporter_class, c.name AS counselor_name FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_id AND u."delete"=0 LEFT JOIN app_users c ON c.id=r.assigned_to AND c."delete"=0 WHERE r."delete"=0 ORDER BY r.created_at DESC`);
  return result.rows;
}

app.get('/api/reports', auth, async (req, res, next) => {
  try { res.json({ reports: await listReportsFor(req.user) }); }
  catch (error) { next(error); }
});

app.get('/api/guru-bk/handled-reports', auth, allow('guru_bk'), async (_req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT r.*,
        CASE WHEN r.is_anonymous THEN 'Anonim' ELSE COALESCE(reporter.name,'Akun dihapus') END AS reporter_name,
        reporter.class_name AS reporter_class, counselor.name AS counselor_name,
        COALESCE(notes.items,'[]'::json) AS handling_notes,
        COALESCE(events.items,'[]'::json) AS handling_history,
        COALESCE(completed.completed_at,r.handled_at) AS completed_at
      FROM reports r
      LEFT JOIN app_users reporter ON reporter.id=r.reporter_id AND reporter."delete"=0
      LEFT JOIN app_users counselor ON counselor.id=r.assigned_to AND counselor."delete"=0
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object('id',n.id,'note',n.note,'created_at',n.created_at,'author_name',u.name) ORDER BY n.created_at DESC) AS items
        FROM report_notes n LEFT JOIN app_users u ON u.id=n.author_id AND u."delete"=0
        WHERE n.report_id=r.id AND n."delete"=0
      ) notes ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object('event_type',h.event_type,'status',h.status,'description',h.description,'created_at',h.created_at,'actor_name',u.name) ORDER BY h.created_at DESC) AS items
        FROM report_history h LEFT JOIN app_users u ON u.id=h.actor_id AND u."delete"=0
        WHERE h.report_id=r.id AND h."delete"=0
      ) events ON true
      LEFT JOIN LATERAL (
        SELECT MAX(h.created_at) AS completed_at FROM report_history h
        WHERE h.report_id=r.id AND h."delete"=0 AND h.event_type='status' AND h.status='Selesai'
      ) completed ON true
      WHERE r."delete"=0 AND r.status='Selesai'
      ORDER BY COALESCE(completed.completed_at,r.handled_at,r.updated_at) DESC,r.id DESC`);
    res.json({ reports: rows });
  } catch (error) { next(error); }
});

app.post('/api/reports', auth, allow('siswa'), async (req, res, next) => {
  try {
    const { title, category, incidentDate, incidentTime, location, victimName, victimClass, reportedPerson, description, isAnonymous, evidence } = req.body;
    if (!String(title || '').trim() || !String(category || '').trim() || !String(victimName || '').trim() || !String(victimClass || '').trim() || !String(location || '').trim() || !String(incidentDate || '').trim() || !String(description || '').trim()) return res.status(400).json({ message: 'Kategori, korban, kelas korban, lokasi, tanggal kejadian, dan kronologi wajib diisi.' });
    let evidenceData = null; let evidenceName = null; let evidenceType = null;
    if (evidence) {
      const type = String(evidence.type || '');
      const data = String(evidence.data || '');
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(type) || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return res.status(400).json({ message: 'Lampiran harus berupa PDF, JPG, PNG, atau WebP yang valid.' });
      evidenceData = Buffer.from(data, 'base64');
      if (!evidenceData.length || evidenceData.length > 5 * 1024 * 1024) return res.status(413).json({ message: 'Ukuran lampiran maksimal 5 MB.' });
      evidenceName = String(evidence.name || 'lampiran').replace(/[\\/\r\n]/g, '_').slice(0, 255);
      evidenceType = type;
    }
    const result = await db.query(`INSERT INTO reports (reporter_id,title,category,incident_date,incident_time,location,victim_name,victim_class,reported_person,description,is_anonymous,evidence_name,evidence_type,evidence_data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`, [req.user.id, String(title).trim().slice(0, 140), String(category).trim().slice(0, 40), incidentDate || null, incidentTime || null, String(location).trim().slice(0, 140), String(victimName).trim().slice(0, 180), String(victimClass).trim().slice(0, 80), String(reportedPerson || '').trim().slice(0, 180) || null, String(description).trim(), Boolean(isAnonymous), evidenceName, evidenceType, evidenceData]);
    await db.query('INSERT INTO report_history (report_id,actor_id,event_type,status,description) VALUES ($1,$2,$3,$4,$5)', [result.rows[0].id, req.user.id, 'received', result.rows[0].status, 'Laporan diterima.']);
    await recordActivity(req.user.id, `Siswa mengirim pengaduan ${reportCode(result.rows[0].id)}.`);
    res.status(201).json({ report: { ...result.rows[0], reporter_name: isAnonymous ? 'Rahasia' : req.user.name } });
  } catch (error) { next(error); }
});

app.patch('/api/reports/:id/status', auth, allow('guru_bk', 'superadmin'), async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Status pengaduan tidak valid.' });
    // Persist the status independently from optional timeline/handling metadata. Older
    // databases may not have the handled_at column yet, and a missing history table
    // must not make a valid status change appear to fail in the UI.
    const result = await db.query(`UPDATE reports SET status=$1, updated_at=NOW() WHERE id=$2 AND "delete"=0 RETURNING *`, [status, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    try {
      await db.query(`UPDATE reports SET handled_at=CASE WHEN $1='Masuk' THEN NULL ELSE COALESCE(handled_at,NOW()) END WHERE id=$2`, [status, result.rows[0].id]);
    } catch (error) {
      if (error.code !== '42703') console.error('Gagal memperbarui waktu penanganan laporan:', error.message);
    }
    try {
      await db.query('INSERT INTO report_history (report_id,actor_id,event_type,status,description) VALUES ($1,$2,$3,$4,$5)', [result.rows[0].id, req.user.id, 'status', status, `Status diubah menjadi ${STATUS_LABELS[status]}.`]);
    } catch (error) { console.error('Gagal mencatat riwayat perubahan status:', error.message); }
    try {
      await recordActivity(req.user.id, `${req.user.role === 'guru_bk' ? 'Guru BK' : 'Admin'} memperbarui status laporan ${reportCode(result.rows[0].id)} menjadi ${STATUS_LABELS[status]}.`);
    } catch (error) { console.error('Gagal mencatat aktivitas perubahan status:', error.message); }
    res.json({ report: result.rows[0] });
  } catch (error) { next(error); }
});

app.post('/api/reports/:id/notes', auth, allow('guru_bk', 'superadmin'), async (req, res, next) => {
  try {
    const note = String(req.body.note || '').trim();
    if (!note) return res.status(400).json({ message: 'Catatan tidak boleh kosong.' });
    const result = await db.query('INSERT INTO report_notes (report_id,author_id,note) SELECT id,$2,$3 FROM reports WHERE id=$1 AND "delete"=0 RETURNING id,note,created_at', [req.params.id, req.user.id, note]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    await db.query('INSERT INTO report_history (report_id,actor_id,event_type,status,description) VALUES ($1,$2,$3,NULL,$4)', [req.params.id, req.user.id, 'note', `Catatan perkembangan: ${note}`]);
    res.status(201).json({ note: result.rows[0] });
  } catch (error) { next(error); }
});

app.get('/api/counseling/students', auth, allow('guru_bk', 'superadmin'), async (_req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT u.id,u.name,u.email,u.class_name,
        COUNT(r.id) FILTER (WHERE r.status <> 'Selesai')::int AS active_reports,
        MAX(r.created_at) FILTER (WHERE r.status <> 'Selesai') AS last_open_report_at
      FROM app_users u
      LEFT JOIN reports r ON r.reporter_id=u.id AND r."delete"=0
      WHERE u.role='siswa' AND u.active=true AND u."delete"=0
      GROUP BY u.id ORDER BY active_reports DESC,u.name ASC`);
    res.json({ students: rows });
  } catch (error) { next(error); }
});

app.get('/api/counseling/sessions', auth, allow('guru_bk', 'superadmin'), async (req, res, next) => {
  try {
    const ownSessions = req.user.role === 'guru_bk';
    const { rows } = await db.query(`SELECT s.id,s.student_id,s.counselor_id,s.report_id,s.scheduled_at,s.duration_minutes,s.location,s.topic,s.result,s.status,s.created_at,s.updated_at,
        u.name AS student_name,u.email AS student_email,u.class_name,
        c.name AS counselor_name,r.title AS report_title,r.category AS report_category
      FROM counseling_sessions s
      JOIN app_users u ON u.id=s.student_id AND u."delete"=0
      LEFT JOIN app_users c ON c.id=s.counselor_id AND c."delete"=0
      LEFT JOIN reports r ON r.id=s.report_id AND r."delete"=0
      WHERE s."delete"=0 ${ownSessions ? 'AND s.counselor_id=$1' : ''}
      ORDER BY s.scheduled_at DESC,s.created_at DESC`, ownSessions ? [req.user.id] : []);
    res.json({ sessions: rows });
  } catch (error) { next(error); }
});

app.get('/api/counseling/my-sessions', auth, allow('siswa'), async (req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT s.id,s.report_id,s.scheduled_at,s.duration_minutes,s.location,s.topic,s.status,
        c.name AS counselor_name,
        CASE WHEN r.id IS NULL THEN NULL ELSE 'PGD' || LPAD(r.id::text,3,'0') END AS report_code
      FROM counseling_sessions s
      LEFT JOIN app_users c ON c.id=s.counselor_id AND c."delete"=0
      LEFT JOIN reports r ON r.id=s.report_id AND r."delete"=0
      WHERE s.student_id=$1 AND s."delete"=0
      ORDER BY s.scheduled_at ASC,s.created_at DESC`, [req.user.id]);
    res.json({ sessions: rows });
  } catch (error) { next(error); }
});

app.post('/api/counseling/sessions', auth, allow('guru_bk'), async (req, res, next) => {
  try {
    const studentId = Number(req.body.studentId);
    const scheduledAt = new Date(req.body.scheduledAt);
    const duration = Number.parseInt(req.body.durationMinutes, 10) || 30;
    const topic = String(req.body.topic || '').trim();
    const location = String(req.body.location || '').trim();
    const reportId = req.body.reportId ? Number(req.body.reportId) : null;
    if (!Number.isInteger(studentId) || !Number.isFinite(scheduledAt.getTime()) || !topic || !location) return res.status(400).json({ message: 'Siswa, jadwal, tempat, dan tujuan konseling wajib diisi.' });
    if (duration < 15 || duration > 180) return res.status(400).json({ message: 'Durasi konseling harus 15 sampai 180 menit.' });
    const student = await db.query('SELECT id FROM app_users WHERE id=$1 AND role=\'siswa\' AND active=true AND "delete"=0', [studentId]);
    if (!student.rows[0]) return res.status(404).json({ message: 'Siswa tidak ditemukan atau tidak aktif.' });
    if (reportId) {
      const report = await db.query('SELECT id FROM reports WHERE id=$1 AND reporter_id=$2 AND "delete"=0', [reportId, studentId]);
      if (!report.rows[0]) return res.status(400).json({ message: 'Pengaduan tidak cocok dengan siswa yang dipilih.' });
    }
    const { rows } = await db.query(`INSERT INTO counseling_sessions (student_id,counselor_id,report_id,scheduled_at,duration_minutes,location,topic)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [studentId, req.user.id, reportId, scheduledAt, duration, location.slice(0,180), topic.slice(0,180)]);
    await recordActivity(req.user.id, `Guru BK membuat jadwal konseling untuk siswa #${studentId} pada ${scheduledAt.toISOString()}.`);
    res.status(201).json({ session: rows[0], message: 'Jadwal konseling berhasil dibuat.' });
  } catch (error) { next(error); }
});

app.patch('/api/counseling/sessions/:id', auth, allow('guru_bk', 'superadmin'), async (req, res, next) => {
  try {
    const sessionId = Number(req.params.id);
    const current = await db.query(`SELECT id,counselor_id FROM counseling_sessions WHERE id=$1 AND "delete"=0`, [sessionId]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Jadwal konseling tidak ditemukan.' });
    if (req.user.role === 'guru_bk' && Number(current.rows[0].counselor_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Jadwal ini dibuat oleh Guru BK lain.' });

    const fields = [];
    const values = [];
    const addField = (column, value) => { values.push(value); fields.push(`${column}=$${values.length}`); };
    if (req.body.scheduledAt !== undefined) {
      const date = new Date(req.body.scheduledAt);
      if (!Number.isFinite(date.getTime())) return res.status(400).json({ message: 'Tanggal dan waktu konseling tidak valid.' });
      addField('scheduled_at', date);
    }
    if (req.body.durationMinutes !== undefined) {
      const duration = Number.parseInt(req.body.durationMinutes, 10);
      if (!Number.isInteger(duration) || duration < 15 || duration > 180) return res.status(400).json({ message: 'Durasi konseling harus 15 sampai 180 menit.' });
      addField('duration_minutes', duration);
    }
    if (req.body.location !== undefined) {
      const location = String(req.body.location || '').trim();
      if (!location) return res.status(400).json({ message: 'Tempat konseling wajib diisi.' });
      addField('location', location.slice(0,180));
    }
    if (req.body.topic !== undefined) {
      const topic = String(req.body.topic || '').trim();
      if (!topic) return res.status(400).json({ message: 'Tujuan konseling wajib diisi.' });
      addField('topic', topic.slice(0,180));
    }
    if (req.body.result !== undefined) addField('result', String(req.body.result || '').trim());
    if (req.body.status !== undefined) {
      const status = String(req.body.status);
      if (!['Terjadwal','Selesai','Dibatalkan'].includes(status)) return res.status(400).json({ message: 'Status sesi konseling tidak valid.' });
      addField('status', status);
    }
    if (!fields.length) return res.status(400).json({ message: 'Tidak ada perubahan jadwal.' });
    fields.push('updated_at=NOW()');
    values.push(sessionId);
    const { rows } = await db.query(`UPDATE counseling_sessions SET ${fields.join(',')} WHERE id=$${values.length} AND "delete"=0 RETURNING *`, values);
    await recordActivity(req.user.id, `Memperbarui sesi konseling #${sessionId}.`);
    res.json({ session: rows[0], message: 'Sesi konseling berhasil diperbarui.' });
  } catch (error) { next(error); }
});

app.get('/api/reports/:id/history', auth, async (req, res, next) => {
  try {
    const report = await db.query('SELECT reporter_id FROM reports WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!report.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    if (req.user.role === 'siswa' && Number(report.rows[0].reporter_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Tidak diizinkan.' });
    const result = await db.query(`SELECT h.event_type,h.status,h.description,h.created_at,u.name AS actor_name
      FROM report_history h LEFT JOIN app_users u ON u.id=h.actor_id AND u."delete"=0 WHERE h.report_id=$1 AND h."delete"=0 AND h.event_type <> 'note'
      UNION ALL
      SELECT 'note' AS event_type,NULL AS status,n.note AS description,n.created_at,u.name AS actor_name
      FROM report_notes n LEFT JOIN app_users u ON u.id=n.author_id AND u."delete"=0 WHERE n.report_id=$1 AND n."delete"=0
      ORDER BY created_at ASC`, [req.params.id]);
    res.json({ history: result.rows });
  } catch (error) { next(error); }
});

app.get('/api/reports/:id/evidence', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT reporter_id,evidence_name,evidence_type,evidence_data FROM reports WHERE id=$1 AND "delete"=0', [req.params.id]);
    const report = result.rows[0];
    if (!report) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    if (req.user.role === 'siswa' && Number(report.reporter_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Tidak diizinkan.' });
    if (!report.evidence_data) return res.status(404).json({ message: 'Tidak ada lampiran.' });
    res.setHeader('Content-Type', report.evidence_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${String(report.evidence_name || 'lampiran').replace(/["\\\r\n]/g, '_')}"`);
    res.send(report.evidence_data);
  } catch (error) { next(error); }
});

app.patch('/api/reports/:id/assignee', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const assignedTo = req.body.assignedTo ? Number(req.body.assignedTo) : null;
    if (assignedTo) {
      const counselor = await db.query('SELECT id,name FROM app_users WHERE id=$1 AND role=$2 AND active=true AND "delete"=0', [assignedTo, 'guru_bk']);
      if (!counselor.rows[0]) return res.status(400).json({ message: 'Pilih akun Guru BK yang aktif.' });
    }
    const result = await db.query(`UPDATE reports SET assigned_to=$1,updated_at=NOW(), handled_at=CASE WHEN $1::bigint IS NOT NULL THEN COALESCE(handled_at,NOW()) ELSE handled_at END WHERE id=$2 AND "delete"=0 RETURNING id,status,handled_at`, [assignedTo, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    const counselorName = assignedTo ? (await db.query('SELECT name FROM app_users WHERE id=$1', [assignedTo])).rows[0].name : null;
    const description = counselorName ? `Guru BK ${counselorName} ditugaskan menangani laporan.` : 'Petugas Guru BK dilepas dari laporan.';
    await db.query('INSERT INTO report_history (report_id,actor_id,event_type,status,description) VALUES ($1,$2,$3,$4,$5)', [result.rows[0].id, req.user.id, 'assignment', result.rows[0].status, description]);
    res.json({ report: { ...result.rows[0], assigned_to: assignedTo, counselor_name: counselorName } });
  } catch (error) { next(error); }
});

app.patch('/api/reports/:id/archive', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const { archived } = req.body;
    if (typeof archived !== 'boolean') return res.status(400).json({ message: 'Status arsip tidak valid.' });
    const current = await db.query('SELECT id,status FROM reports WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    if (archived && current.rows[0].status !== 'Selesai') return res.status(400).json({ message: 'Hanya pengaduan selesai yang dapat diarsipkan.' });
    const result = await db.query('UPDATE reports SET archived_at=$1 WHERE id=$2 AND "delete"=0 RETURNING id,archived_at,status', [archived ? new Date() : null, req.params.id]);
    await db.query('INSERT INTO report_history (report_id,actor_id,event_type,status,description) VALUES ($1,$2,$3,$4,$5)', [result.rows[0].id, req.user.id, archived ? 'archived' : 'restored', result.rows[0].status, archived ? 'Pengaduan diarsipkan oleh Admin.' : 'Pengaduan dikembalikan dari arsip oleh Admin.']);
    res.json({ report: result.rows[0] });
  } catch (error) { next(error); }
});

app.get('/api/reports/:id/notes', auth, async (req, res, next) => {
  try {
    const owner = await db.query('SELECT reporter_id FROM reports WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!owner.rows[0]) return res.status(404).json({ message: 'Pengaduan tidak ditemukan.' });
    if (req.user.role === 'siswa' && Number(owner.rows[0].reporter_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Tidak diizinkan.' });
    const notes = await db.query('SELECT n.id,n.note,n.created_at,u.name AS author_name FROM report_notes n LEFT JOIN app_users u ON u.id=n.author_id AND u."delete"=0 WHERE n.report_id=$1 AND n."delete"=0 ORDER BY n.created_at', [req.params.id]);
    res.json({ notes: notes.rows });
  } catch (error) { next(error); }
});

app.get('/api/users', auth, allow('superadmin'), async (_req, res, next) => {
  try { const result = await db.query('SELECT id,name,email,role,class_name,nisn,active,created_at,updated_at FROM app_users WHERE "delete"=0 ORDER BY created_at DESC'); res.json({ users: result.rows }); }
  catch (error) { next(error); }
});

app.post('/api/users', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const { name, email, password, role, className, nisn } = req.body;
    if (!String(name || '').trim() || !String(email || '').includes('@') || !String(password || '') || !ROLES.includes(role)) return res.status(400).json({ message: 'Isi nama, email valid, kata sandi, dan peran yang benar.' });
    const passwordHash = await hashPassword(password);
    const result = await db.query('INSERT INTO app_users (name,email,password_hash,role,class_name,nisn) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,name,email,role,class_name,nisn', [String(name).trim(), String(email).trim().toLowerCase(), passwordHash, role, className || null, role === 'siswa' ? String(nisn || '').trim() || null : null]);
    await recordActivity(req.user.id, `Admin membuat akun ${role === 'guru_bk' ? 'Guru BK' : role === 'siswa' ? 'Siswa' : 'Admin'}: ${result.rows[0].name}.`);
    res.status(201).json({ user: publicUser(result.rows[0]) });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Email sudah digunakan.' }); next(error); }
});

app.patch('/api/users/:id', auth, async (req, res, next) => {
  try {
    const isSelf = Number(req.params.id) === Number(req.user.id);
    if (req.user.role !== 'superadmin' && !isSelf) return res.status(403).json({ message: 'Anda tidak memiliki akses untuk memperbarui akun ini.' });
    const current = await db.query('SELECT role,class_name,nisn FROM app_users WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    const { name, email } = req.body;
    const role = isSelf ? current.rows[0].role : req.body.role;
    const canEditStudentDetails = isSelf && current.rows[0].role === 'siswa';
    const className = canEditStudentDetails ? String(req.body.className || '').trim() || null : isSelf ? current.rows[0].class_name : req.body.className;
    const nisn = req.user.role === 'superadmin' && !isSelf
      ? String(req.body.nisn || '').trim() || null
      : canEditStudentDetails ? String(req.body.nisn || '').trim() || null : current.rows[0].nisn;
    if (!String(name || '').trim() || !String(email || '').includes('@') || !ROLES.includes(role)) return res.status(400).json({ message: 'Nama, email valid, dan peran wajib diisi.' });
    if (String(className || '').length > 80 || String(nisn || '').length > 32) return res.status(400).json({ message: 'Kelas maksimal 80 karakter dan NIS/NISN maksimal 32 karakter.' });
    if (isSelf && req.body.role && req.body.role !== current.rows[0].role) return res.status(400).json({ message: 'Peran akun yang sedang digunakan tidak dapat diubah.' });
    let avatarData = null; let avatarType = null;
    if (req.body.avatar) {
      avatarType = String(req.body.avatar.type || '');
      const encoded = String(req.body.avatar.data || '');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(avatarType) || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) return res.status(400).json({ message: 'Foto harus berupa JPG, PNG, atau WebP yang valid.' });
      avatarData = Buffer.from(encoded, 'base64');
      if (!avatarData.length || avatarData.length > 2 * 1024 * 1024) return res.status(413).json({ message: 'Ukuran foto profil maksimal 2 MB.' });
    }
    const result = await db.query(`UPDATE app_users SET name=$1,email=$2,role=$3,class_name=$4,
      avatar_data=CASE WHEN $7 THEN NULL WHEN $5::bytea IS NOT NULL THEN $5 ELSE avatar_data END,
      avatar_type=CASE WHEN $7 THEN NULL WHEN $6::varchar IS NOT NULL THEN $6 ELSE avatar_type END,
      nisn=$9
      WHERE id=$8 AND "delete"=0 RETURNING id,name,email,role,class_name,nisn,active,created_at,updated_at,avatar_data,avatar_type`, [String(name).trim(), String(email).trim().toLowerCase(), role, className || null, avatarData, avatarType, req.body.clearAvatar === true, req.params.id, nisn]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    await recordActivity(req.user.id, `${isSelf ? 'Pengguna memperbarui profil sendiri' : 'Admin memperbarui data akun'}: ${result.rows[0].name}.`);
    res.json({ user: publicUser(result.rows[0]) });
  } catch (error) { if (error.code === '23505') return res.status(409).json({ message: 'Email sudah digunakan.' }); next(error); }
});

app.delete('/api/users/:id', auth, allow('superadmin'), async (req, res, next) => {
  try {
    if (Number(req.params.id) === Number(req.user.id)) return res.status(400).json({ message: 'Akun yang sedang digunakan tidak dapat dihapus.' });
    const account = await db.query('SELECT id,name,role,active FROM app_users WHERE id=$1 AND "delete"=0', [req.params.id]);
    if (!account.rows[0]) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    if (account.rows[0].role === 'superadmin' && account.rows[0].active) {
      const remaining = await db.query('SELECT COUNT(*)::int AS count FROM app_users WHERE role=$1 AND active=true AND "delete"=0 AND id<>$2', ['superadmin', req.params.id]);
      if (!remaining.rows[0].count) return res.status(409).json({ message: 'Superadmin aktif terakhir tidak dapat dihapus.' });
    }
    await markDeleted('app_users', 'id', req.params.id, req);
    await recordActivity(req.user.id, `Admin menghapus akun ${account.rows[0].role}: ${account.rows[0].name}.`);
    res.json({ message: 'Akun berhasil dihapus.' });
  } catch (error) { next(error); }
});

app.patch('/api/users/:id/status', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const { active } = req.body;
    if (typeof active !== 'boolean') return res.status(400).json({ message: 'Status akun tidak valid.' });
    if (Number(req.params.id) === Number(req.user.id) && !active) return res.status(400).json({ message: 'Akun yang sedang digunakan tidak dapat dinonaktifkan.' });
    const result = await db.query('UPDATE app_users SET active=$1 WHERE id=$2 AND "delete"=0 RETURNING id,name,email,role,class_name,active,created_at,updated_at', [active, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin ${active ? 'mengaktifkan' : 'menonaktifkan'} akun ${result.rows[0].name}.`);
    res.json({ user: result.rows[0] });
  } catch (error) { next(error); }
});

app.post('/api/users/:id/reset-password', auth, allow('superadmin'), async (req, res, next) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ message: 'Kata sandi baru minimal 8 karakter.' });
    const passwordHash = await hashPassword(password);
    const result = await db.query('UPDATE app_users SET password_hash=$1 WHERE id=$2 AND "delete"=0 RETURNING id', [passwordHash, req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    await recordActivity(req.user.id, `Admin mereset kata sandi akun #${result.rows[0].id}.`);
    res.json({ message: 'Kata sandi berhasil direset.' });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Terjadi kendala pada server.' });
});

initialize().then(() => {
  app.listen(PORT, () => console.log(`API Ngadu Buli berjalan di http://localhost:${PORT}`));
}).catch((error) => {
  console.error('Gagal menyiapkan API atau database:', error.message);
  process.exit(1);
});
