# Ruang Aman — Ngadu Buli

Aplikasi web responsif untuk siswa menyampaikan laporan perundungan dengan aman, guru BK meninjau dan menindaklanjuti laporan, serta superadmin mengelola akun.

## Jalankan dengan Docker

Pastikan Docker Desktop berjalan, kemudian dari folder proyek:

```sh
docker compose up --build -d
```

- Web: http://localhost:5173
- API: http://localhost:3000/api/health
- pgAdmin: http://localhost:5050
- PostgreSQL dari komputer host: `localhost:5433`, database `buli`, user `admin`

## Jalankan frontend dan backend dengan `npm start`

Pastikan Docker Desktop berjalan, lalu jalankan dari folder utama proyek:

```sh
npm start
```

Perintah ini membangun dan menyalakan PostgreSQL, API, dan frontend melalui Docker Compose. Buka `http://localhost:5173`. Layanan berjalan di latar belakang; hentikan dengan:

```sh
docker compose stop backend frontend postgres
```

Database awal `ngadu_buli` tetap dibuat oleh PostgreSQL Compose. Skrip `database/init/01-create-buli.sql` membuat database aplikasi `buli` saat volume database pertama kali dibuat.

## Akun demo lokal

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Superadmin | `superadmin@buli.com` | `superadmin` |
| Guru BK | `gurubk@buli.com` | `gurubk` |
| Siswa | `siswa@buli.com` | `siswa` |

Akun demo hanya untuk pengembangan lokal. Sebelum deployment publik, atur `TOKEN_SECRET`, nonaktifkan `SEED_DEMO_USERS`, gunakan rahasia yang kuat, dan buat akun awal melalui environment `SEED_*`.

## Fitur

- Siswa mengirim laporan, memilih kategori, dan dapat menyembunyikan namanya dari daftar petugas.
- Siswa memantau status laporan yang dibuatnya.
- Guru BK meninjau laporan, mengubah status, dan menambahkan catatan tindak lanjut.
- Superadmin memantau laporan dan membuat akun siswa, guru BK, atau superadmin.
- API membatasi akses laporan dan fitur menurut peran akun.
