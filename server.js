const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const pool = require('./config/db');
const customerRoutes = require('./routes/customerRoutes');
const kasirRoutes = require('./routes/kasirRoutes');
const kitchenRoutes = require('./routes/kitchenRoutes');
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

app.use(cors());
app.use(express.json());
app.get('/', (req, res) => {
    if (req.query.meja) {
        return res.sendFile(path.join(__dirname, 'public', 'index.html'));
    }
    res.sendFile(path.join(__dirname, 'public', 'portal.html'));
});
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/customer', customerRoutes);
app.use('/api/kasir', kasirRoutes);
app.use('/api/kitchen', kitchenRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);

app.get('/api/cek_koneksi', async (req, res) => {
    try {
        const hasil = await pool.query('SELECT COUNT(*) AS total_meja FROM meja');
        res.json({
            status: 'sukses',
            pesan: 'Server terhubung ke db_traditionalist',
            total_meja: hasil.rows[0].total_meja
        });
    } catch (err) {
        res.status(500).json({ status: 'gagal', error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server Traditionalist berjalan pada port ${PORT}`);
    });
}

module.exports = app;