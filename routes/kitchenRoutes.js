const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/pesanan', async (req, res) => {
    try {
        const pesananRes = await pool.query(`
            SELECT p.id_pesanan, p.nomor_antrian, p.waktu_pesan, m.kode_meja
            FROM pesanan p
            JOIN sesi_meja sm ON p.id_sesi = sm.id_sesi
            JOIN meja m ON sm.id_meja = m.id_meja
            WHERE p.status_bayar = 'lunas' AND p.status_pesanan = 'antri'
            ORDER BY p.nomor_antrian ASC
        `);

        const daftarAntrian = [];
        for (const p of pesananRes.rows) {
            const detailRes = await pool.query(`
                SELECT dp.id_detail, dp.jumlah, dp.catatan, dp.is_selesai, mn.nama_menu
                FROM detail_pesanan dp
                JOIN menu mn ON dp.id_menu = mn.id_menu
                WHERE dp.id_pesanan = $1
                ORDER BY dp.id_detail ASC
            `, [p.id_pesanan]);
            daftarAntrian.push({ ...p, items: detailRes.rows });
        }

        res.json({ status: 'sukses', pesanan: daftarAntrian });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.patch('/item/:id_detail', async (req, res) => {
    const { id_detail } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const toggleRes = await client.query(
            'UPDATE detail_pesanan SET is_selesai = NOT is_selesai WHERE id_detail = $1 RETURNING id_pesanan, is_selesai',
            [id_detail]
        );

        if (toggleRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ status: 'gagal', pesan: 'Item ga ditemukan' });
        }

        const idPesanan = toggleRes.rows[0].id_pesanan;

        const cekSisaRes = await client.query(
            'SELECT COUNT(*) AS belum_selesai FROM detail_pesanan WHERE id_pesanan = $1 AND is_selesai = FALSE',
            [idPesanan]
        );

        const semuaSelesai = Number(cekSisaRes.rows[0].belum_selesai) === 0;
        if (semuaSelesai) {
            await client.query(
                "UPDATE pesanan SET status_pesanan = 'siap_saji' WHERE id_pesanan = $1",
                [idPesanan]
            );
        }

        await client.query('COMMIT');
        res.json({
            status: 'sukses',
            is_selesai: toggleRes.rows[0].is_selesai,
            semua_selesai: semuaSelesai
        });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ status: 'gagal', error: err.message });
    } finally {
        client.release();
    }
});

module.exports = router;