const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const crypto = require('crypto');

router.get('/init/:kode_meja', async (req, res) => {
    const { kode_meja } = req.params;
    try {
        const mejaRes = await pool.query('SELECT * FROM meja WHERE kode_meja = $1', [kode_meja.toLowerCase()]);
        if (mejaRes.rows.length === 0) {
            return res.status(404).json({ status: 'gagal', pesan: 'Kode meja tidak ditemukan' });
        }
        const meja = mejaRes.rows[0];
        const isTakeOut = meja.kode_meja.toLowerCase() === 'takeout';

        let sesi;
        if (isTakeOut) {
            const tokenBaru = crypto.randomBytes(16).toString('hex');
            const insertSesi = await pool.query(
                'INSERT INTO sesi_meja (id_meja, token_sesi) VALUES ($1, $2) RETURNING *',
                [meja.id_meja, tokenBaru]
            );
            sesi = insertSesi.rows[0];
        } else {
            let sesiRes = await pool.query(
                'SELECT * FROM sesi_meja WHERE id_meja = $1 AND is_aktif = TRUE ORDER BY id_sesi DESC LIMIT 1',
                [meja.id_meja]
            );

            if (sesiRes.rows.length === 0) {
                const tokenBaru = crypto.randomBytes(16).toString('hex');
                const insertSesi = await pool.query(
                    'INSERT INTO sesi_meja (id_meja, token_sesi) VALUES ($1, $2) RETURNING *',
                    [meja.id_meja, tokenBaru]
                );
                sesi = insertSesi.rows[0];
                await pool.query("UPDATE meja SET status_meja = 'terisi' WHERE id_meja = $1", [meja.id_meja]);
            } else {
                sesi = sesiRes.rows[0];
            }
        }

        const kategoriRes = await pool.query('SELECT * FROM kategori_menu ORDER BY id_kategori ASC');
        const menuRes = await pool.query(
            'SELECT * FROM menu WHERE is_tersedia = TRUE AND stok_porsi > 0 ORDER BY id_kategori ASC, id_menu ASC'
        );

        res.json({
            status: 'sukses',
            meja,
            sesi,
            kategori: kategoriRes.rows,
            menu: menuRes.rows
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.post('/pesanan', async (req, res) => {
    const { id_sesi, nama_pemesan, no_hp, metode_bayar, items } = req.body;

    if (!nama_pemesan || !nama_pemesan.trim()) {
        return res.status(400).json({ status: 'gagal', pesan: 'Nama pemesan wajib diisi' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const antrianRes = await client.query(
            'SELECT COALESCE(MAX(nomor_antrian), 0) + 1 AS nomor_baru FROM pesanan WHERE DATE(waktu_pesan) = CURRENT_DATE'
        );
        const nomorAntrian = antrianRes.rows[0].nomor_baru;

        let totalBayar = 0;
        const detailValid = [];

        for (const item of items) {
            const menuDb = await client.query('SELECT * FROM menu WHERE id_menu = $1', [item.id_menu]);
            if (menuDb.rows.length === 0) continue;
            const dataMenu = menuDb.rows[0];
            const subtotal = Number(dataMenu.harga_jual) * Number(item.jumlah);
            totalBayar += subtotal;

            let catatanFinal = item.catatan ? item.catatan.trim() : '';
            if (item.suhu) {
                catatanFinal = catatanFinal ? `${item.suhu} - ${catatanFinal}` : item.suhu;
            }

            detailValid.push({
                id_menu: dataMenu.id_menu,
                jumlah: item.jumlah,
                harga_satuan: dataMenu.harga_jual,
                hpp_modal: dataMenu.hpp_modal,
                catatan: catatanFinal,
                subtotal
            });
        }

        const noHpBersih = no_hp && no_hp.trim() !== '' ? no_hp.trim() : null;

        const pesananRes = await client.query(
            `INSERT INTO pesanan (nomor_antrian, id_sesi, nama_pemesan, no_hp, total_bayar, metode_bayar, status_bayar, status_pesanan)
             VALUES ($1, $2, $3, $4, $5, $6, 'menunggu', 'antri') RETURNING id_pesanan, nomor_antrian, nama_pemesan, total_bayar, metode_bayar, status_bayar, status_pesanan`,
            [nomorAntrian, id_sesi, nama_pemesan.trim(), noHpBersih, totalBayar, metode_bayar]
        );
        const pesananBaru = pesananRes.rows[0];

        for (const d of detailValid) {
            await client.query(
                `INSERT INTO detail_pesanan (id_pesanan, id_menu, jumlah, harga_satuan_pesan, hpp_pesan, catatan, subtotal)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [pesananBaru.id_pesanan, d.id_menu, d.jumlah, d.harga_satuan, d.hpp_modal, d.catatan, d.subtotal]
            );
        }

        if (metode_bayar === 'ewallet' || metode_bayar === 'qris') {
            await client.query(
                "UPDATE pesanan SET status_bayar = 'lunas' WHERE id_pesanan = $1",
                [pesananBaru.id_pesanan]
            );
            pesananBaru.status_bayar = 'lunas';
        }

        await client.query('COMMIT');
        res.json({ status: 'sukses', pesanan: pesananBaru });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ status: 'gagal', error: err.message });
    } finally {
        client.release();
    }
});

router.get('/antrian/:id_sesi', async (req, res) => {
    const { id_sesi } = req.params;
    try {
        const hasil = await pool.query(
            'SELECT id_pesanan, nomor_antrian, nama_pemesan, status_bayar, status_pesanan FROM pesanan WHERE id_sesi = $1 ORDER BY id_pesanan DESC',
            [id_sesi]
        );
        res.json({ status: 'sukses', antrian: hasil.rows });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

module.exports = router;