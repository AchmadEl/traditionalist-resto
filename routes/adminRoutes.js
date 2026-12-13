const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/overview', async (req, res) => {
    try {
        const mejaRes = await pool.query("SELECT * FROM meja WHERE kode_meja <> 'takeout' ORDER BY id_meja ASC");
        const antrianDapurRes = await pool.query(
            "SELECT COUNT(*) AS total FROM pesanan WHERE status_bayar = 'lunas' AND status_pesanan = 'antri'"
        );
        const siapSajiRes = await pool.query(
            "SELECT COUNT(*) AS total FROM pesanan WHERE status_pesanan = 'siap_saji'"
        );
        const transaksiLunasRes = await pool.query(
            "SELECT COUNT(*) AS total FROM pesanan WHERE status_bayar = 'lunas' AND status_pesanan <> 'batal'"
        );

        const pemasukanRes = await pool.query(
            "SELECT COALESCE(SUM(total_bayar), 0) AS total FROM pesanan WHERE status_bayar = 'lunas' AND status_pesanan <> 'batal'"
        );
        const hppRes = await pool.query(`
            SELECT COALESCE(SUM(dp.jumlah * dp.hpp_pesan), 0) AS total
            FROM detail_pesanan dp
            JOIN pesanan p ON dp.id_pesanan = p.id_pesanan
            WHERE p.status_bayar = 'lunas' AND p.status_pesanan <> 'batal'
        `);
        const pengeluaranRes = await pool.query(
            'SELECT COALESCE(SUM(nominal), 0) AS total FROM arus_kas_keluar'
        );

        const pemasukanKotor = Number(pemasukanRes.rows[0].total);
        const totalHpp = Number(hppRes.rows[0].total);
        const totalPengeluaran = Number(pengeluaranRes.rows[0].total);
        const labaBersih = pemasukanKotor - totalHpp - totalPengeluaran;

        const riwayatMasukRes = await pool.query(`
            SELECT p.id_pesanan, p.nomor_antrian, p.waktu_pesan, p.metode_bayar, p.total_bayar,
                   m.kode_meja,
                   STRING_AGG(mn.nama_menu || ' x' || dp.jumlah, ', ') AS rincian_menu
            FROM pesanan p
            JOIN sesi_meja sm ON p.id_sesi = sm.id_sesi
            JOIN meja m ON sm.id_meja = m.id_meja
            JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
            JOIN menu mn ON dp.id_menu = mn.id_menu
            WHERE p.status_bayar = 'lunas' AND p.status_pesanan <> 'batal'
            GROUP BY p.id_pesanan, p.nomor_antrian, p.waktu_pesan, p.metode_bayar, p.total_bayar, m.kode_meja
            ORDER BY p.id_pesanan DESC
            LIMIT 15
        `);

        const statistikHarianRes = await pool.query(`
            SELECT TO_CHAR(DATE(waktu_pesan), 'DD Mon') AS tanggal,
                   COALESCE(SUM(total_bayar), 0) AS pendapatan
            FROM pesanan
            WHERE status_bayar = 'lunas' AND status_pesanan <> 'batal'
            GROUP BY DATE(waktu_pesan)
            ORDER BY DATE(waktu_pesan) DESC
            LIMIT 7
        `);

        const riwayatKeluarRes = await pool.query(
            'SELECT * FROM arus_kas_keluar ORDER BY id_kas_keluar DESC LIMIT 10'
        );

        const menuRes = await pool.query(`
            SELECT m.*, k.nama_kategori
            FROM menu m
            JOIN kategori_menu k ON m.id_kategori = k.id_kategori
            ORDER BY m.id_menu ASC
        `);

        res.json({
            status: 'sukses',
            bird_view: {
                daftar_meja: mejaRes.rows,
                meja_terisi: mejaRes.rows.filter(m => m.status_meja === 'terisi').length,
                total_meja: mejaRes.rows.length,
                antrian_dapur: Number(antrianDapurRes.rows[0].total),
                siap_saji: Number(siapSajiRes.rows[0].total),
                transaksi_lunas: Number(transaksiLunasRes.rows[0].total)
            },
            keuangan: {
                pemasukan_kotor: pemasukanKotor,
                total_hpp: totalHpp,
                total_pengeluaran: totalPengeluaran,
                laba_bersih: labaBersih
            },
            riwayat_masuk: riwayatMasukRes.rows,
            statistik_harian: statistikHarianRes.rows.reverse(),
            riwayat_keluar: riwayatKeluarRes.rows,
            daftar_menu: menuRes.rows
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.post('/pengeluaran', async (req, res) => {
    const { keterangan, jenis_pengeluaran, nominal } = req.body;
    try {
        await pool.query(
            'INSERT INTO arus_kas_keluar (keterangan, jenis_pengeluaran, nominal) VALUES ($1, $2, $3)',
            [keterangan, jenis_pengeluaran, nominal]
        );
        res.json({ status: 'sukses' });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

router.patch('/menu/stok/:id', async (req, res) => {
    const { id } = req.params;
    const { tambah_stok } = req.body;
    try {
        await pool.query(
            'UPDATE menu SET stok_porsi = stok_porsi + $1, is_tersedia = TRUE WHERE id_menu = $2',
            [Number(tambah_stok), id]
        );
        res.json({ status: 'sukses' });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

module.exports = router;