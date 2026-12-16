const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/pesanan', async (req, res) => {
    try {
        const pesananRes = await pool.query(`
            SELECT p.id_pesanan, p.nomor_antrian, p.nama_pemesan, p.no_hp, p.waktu_pesan,
                   p.total_bayar, p.metode_bayar, p.status_bayar, p.status_pesanan, m.kode_meja
            FROM pesanan p
            JOIN sesi_meja sm ON p.id_sesi = sm.id_sesi
            JOIN meja m ON sm.id_meja = m.id_meja
            WHERE DATE(p.waktu_pesan) = CURRENT_DATE AND p.status_pesanan <> 'batal'
            ORDER BY
                CASE WHEN p.status_bayar = 'menunggu' THEN 1
                     WHEN p.status_pesanan = 'siap_saji' THEN 2
                     ELSE 3 END,
                p.nomor_antrian ASC
        `);

        const daftarPesanan = [];
        for (const p of pesananRes.rows) {
            const detailRes = await pool.query(`
                SELECT dp.jumlah, dp.catatan, dp.subtotal, mn.nama_menu
                FROM detail_pesanan dp
                JOIN menu mn ON dp.id_menu = mn.id_menu
                WHERE dp.id_pesanan = $1
            `, [p.id_pesanan]);
            daftarPesanan.push({ ...p, items: detailRes.rows });
        }

        const mejaAktifRes = await pool.query(`
            SELECT sm.id_sesi, sm.waktu_mulai, m.id_meja, m.kode_meja
            FROM sesi_meja sm
            JOIN meja m ON sm.id_meja = m.id_meja
            WHERE sm.is_aktif = TRUE AND m.kode_meja <> 'takeout'
            ORDER BY m.id_meja ASC
        `);

        res.json({
            status: 'sukses',
            pesanan: daftarPesanan,
            meja_aktif: mejaAktifRes.rows
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.patch('/konfirmasi/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const hasil = await pool.query(
            "UPDATE pesanan SET status_bayar = 'lunas' WHERE id_pesanan = $1 RETURNING *",
            [id]
        );
        res.json({ status: 'sukses', pesanan: hasil.rows[0] });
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

router.post('/tutup/:id', async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const sesiRes = await client.query(
            'UPDATE sesi_meja SET is_aktif = FALSE, waktu_selesai = CURRENT_TIMESTAMP WHERE id_sesi = $1 RETURNING id_meja',
            [id]
        );
        if (sesiRes.rows.length > 0) {
            const idMeja = sesiRes.rows[0].id_meja;
            const cekSisa = await client.query(
                'SELECT COUNT(*) FROM sesi_meja WHERE id_meja = $1 AND is_aktif = TRUE',
                [idMeja]
            );
            if (parseInt(cekSisa.rows[0].count, 10) === 0) {
                await client.query(
                    "UPDATE meja SET status_meja = 'kosong' WHERE id_meja = $1",
                    [idMeja]
                );
            }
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

router.post('/batal/:id', async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const cekRes = await client.query('SELECT * FROM pesanan WHERE id_pesanan = $1', [id]);
        if (cekRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ status: 'gagal', pesan: 'Pesanan ga ditemukan' });
        }
        const pesanan = cekRes.rows[0];

        if (pesanan.status_bayar === 'lunas') {
            await client.query(`
                UPDATE menu m
                SET stok_porsi = m.stok_porsi + dp.jumlah, is_tersedia = TRUE
                FROM detail_pesanan dp
                WHERE dp.id_pesanan = $1 AND m.id_menu = dp.id_menu
            `, [id]);

            await client.query(
                `INSERT INTO arus_kas_keluar (id_pesanan_refund, keterangan, jenis_pengeluaran, nominal)
                 VALUES ($1, $2, 'Refund Pelanggan', $3)`,
                [id, `Refund Antrian #${pesanan.nomor_antrian} (${pesanan.nama_pemesan})`, pesanan.total_bayar]
            );
        }

        await client.query("UPDATE pesanan SET status_pesanan = 'batal' WHERE id_pesanan = $1", [id]);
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