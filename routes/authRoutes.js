const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const userRes = await pool.query(
            'SELECT id_pengguna, nama_lengkap, username, peran FROM pengguna WHERE username = $1 AND password_hash = $2',
            [username, password]
        );

        if (userRes.rows.length === 0) {
            return res.status(401).json({ status: 'gagal', pesan: 'Username atau password salah' });
        }

        res.json({
            status: 'sukses',
            pengguna: userRes.rows[0]
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.get('/meja', async (req, res) => {
    try {
        const mejaRes = await pool.query('SELECT * FROM meja ORDER BY id_meja ASC');
        res.json({ status: 'sukses', meja: mejaRes.rows });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

module.exports = router;