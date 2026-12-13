const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/data', async (req, res) => {
    try {
        const siapRes = await pool.query(`
            SELECT p.id_pesanan, p.nomor_antrian, p.waktu_pesan, m.kode_meja
            FROM pesanan p
            JOIN sesi_meja sm ON p.id_sesi = sm.id_sesi
            JOIN meja m ON sm.id_meja = m.id_meja
            WHERE p.status_pesanan = 'siap_saji'
            ORDER BY p.nomor_antrian ASC
        `);

        const pesananSiap = [];
        for (const p of siapRes.rows) {
            const detailRes = await pool.query(`
                SELECT dp.jumlah, dp.catatan, mn.nama_menu
                FROM detail_pesanan dp
                JOIN menu mn ON dp.id_menu = mn.id_menu
                WHERE dp.id_pesanan = $1
            `, [p.id_pesanan]);
            pesananSiap.push({ ...p, items: detailRes.rows });
        }

        const mejaAktifRes = await pool.query(`
            SELECT sm.id_sesi, sm.waktu_mulai, m.id_meja, m.kode_meja
            FROM sesi_meja sm
            JOIN meja m ON sm.id_meja = m.id_meja
            WHERE sm.is_aktif = TRUE
            ORDER BY m.id_meja ASC
        `);

        res.json({
            status: 'sukses',
            pesanan_siap: pesananSiap,
            meja_aktif: mejaAktifRes.rows
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.patch('/antar/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query("UPDATE pesanan SET status_pesanan = 'diantar' WHERE id_pesanan = $1", [id]);
        res.json({ status: 'sukses' });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.patch('/tutup/:id_sesi', async (req, res) => {
    const { id_sesi } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const sesiRes = await client.query(
            'UPDATE sesi_meja SET is_aktif = FALSE, waktu_selesai = CURRENT_TIMESTAMP WHERE id_sesi = $1 RETURNING id_meja',
            [id_sesi]
        );
        if (sesiRes.rows.length > 0) {
            await client.query("UPDATE meja SET status_meja = 'kosong' WHERE id_meja = $1", [sesiRes.rows[0].id_meja]);
        }
        await client.query('COMMIT');
        res.json({ status: 'sukses' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ status: 'gagal', error: err.message });
    } finally {
        client.release();
    }
});

module.exports = router;