const { Pool } = require('pg');
// Keep Docker/host-provided settings authoritative. The local .env file only
// supplies values that are not already present in the process environment.
require('dotenv').config();

const db = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

db.connect()
    .then((client) => {
        console.log('Database Ngadu Buli berhasil terhubung!');
        client.release();
    })
    .catch((err) => {
        console.error('Koneksi database gagal:', err.message);
    });

module.exports = db;
