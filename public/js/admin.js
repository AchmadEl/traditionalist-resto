function kembaliKePortal() {
    window.location.href = '/portal.html';
}

function logoutAkun() {
    sessionStorage.removeItem('user_traditionalist');
    window.location.href = '/portal.html';
}
async function muatDashboardAdmin() {
    const boxPesan = document.getElementById('pesan-koneksi-admin');
    try {
        const res = await fetch('/api/admin/overview');
        if (!res.ok) {
            boxPesan.style.display = 'block';
            boxPesan.textContent = 'Gagal memuat API admin. Pastikan server berjalan.';
            return;
        }

        const data = await res.json();
        if (data.status !== 'sukses') return;
        boxPesan.style.display = 'none';

        const bv = data.bird_view;
        document.getElementById('bv-meja').textContent = `${bv.meja_terisi} / ${bv.total_meja} Meja`;
        document.getElementById('bv-dapur').textContent = `${bv.antrian_dapur} Antrian`;
        document.getElementById('bv-siap').textContent = `${bv.siap_saji} Pesanan`;
        document.getElementById('bv-transaksi').textContent = `${bv.transaksi_lunas} Transaksi`;

        const keu = data.keuangan;
        document.getElementById('keu-masuk').textContent = `Rp ${keu.pemasukan_kotor.toLocaleString('id-ID')}`;
        document.getElementById('keu-hpp').textContent = `Rp ${keu.total_hpp.toLocaleString('id-ID')}`;
        document.getElementById('keu-keluar').textContent = `Rp ${keu.total_pengeluaran.toLocaleString('id-ID')}`;

        const labaEl = document.getElementById('keu-laba');
        const labelLaba = document.getElementById('label-status-laba');
        if (keu.laba_bersih >= 0) {
            labelLaba.textContent = 'Prediksi Status: UNTUNG BERSIH';
            labaEl.style.color = '#2E6F40';
            labaEl.textContent = `+ Rp ${keu.laba_bersih.toLocaleString('id-ID')}`;
        } else {
            labelLaba.textContent = 'Prediksi Status: RUGI BERSIH';
            labaEl.style.color = '#9E2A2B';
            labaEl.textContent = `- Rp ${Math.abs(keu.laba_bersih).toLocaleString('id-ID')}`;
        }

        const tabelMasuk = document.getElementById('tabel-masuk');
        if (!data.riwayat_masuk || data.riwayat_masuk.length === 0) {
            tabelMasuk.innerHTML = '<tr><td colspan="4">Belum ada pemasukan transaksi lunas.</td></tr>';
        } else {
            tabelMasuk.innerHTML = data.riwayat_masuk.map(m => `
                <tr>
                    <td><strong>#${m.nomor_antrian}</strong> (${m.kode_meja.toUpperCase()})</td>
                    <td>${m.rincian_menu}</td>
                    <td>${m.metode_bayar.toUpperCase()}</td>
                    <td style="color: #2E6F40; font-weight: bold;">+ Rp ${Number(m.total_bayar).toLocaleString('id-ID')}</td>
                </tr>
            `).join('');
        }

        const chartBox = document.getElementById('chart-pendapatan');
        if (data.statistik_harian.length === 0) {
            chartBox.innerHTML = '<div>Belum ada data pendapatan harian.</div>';
        } else {
            const maks = Math.max(...data.statistik_harian.map(s => Number(s.pendapatan)), 1);
            chartBox.innerHTML = data.statistik_harian.map(s => {
                const persen = Math.round((Number(s.pendapatan) / maks) * 100);
                return `
                    <div class="bar-row">
                        <div style="display: flex; justify-content: space-between;">
                            <strong>${s.tanggal}</strong>
                            <span>Rp ${Number(s.pendapatan).toLocaleString('id-ID')}</span>
                        </div>
                        <div class="bar-track">
                            <div class="bar-fill" style="width: ${persen}%;"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        const tabelKeluar = document.getElementById('tabel-keluar');
        if (data.riwayat_keluar.length === 0) {
            tabelKeluar.innerHTML = '<tr><td colspan="4">Belum ada catatan arus kas keluar.</td></tr>';
        } else {
            tabelKeluar.innerHTML = data.riwayat_keluar.map(k => `
                <tr>
                    <td>${new Date(k.tanggal_transaksi).toLocaleDateString('id-ID')}</td>
                    <td>${k.keterangan}</td>
                    <td>${k.jenis_pengeluaran}</td>
                    <td>Rp ${Number(k.nominal).toLocaleString('id-ID')}</td>
                </tr>
            `).join('');
        }

        document.getElementById('tabel-menu-admin').innerHTML = data.daftar_menu.map(mn => `
            <tr>
                <td><strong>${mn.nama_menu}</strong><div style="font-size: 13px; color: #978F66;">${mn.nama_kategori}</div></td>
                <td>Rp ${Number(mn.harga_jual).toLocaleString('id-ID')}</td>
                <td><strong>${mn.stok_porsi}</strong></td>
                <td>
                    <button class="tab-btn active" style="padding: 5px 10px; font-size: 13px;" onclick="tambahStokMenu(${mn.id_menu})">+10</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        boxPesan.style.display = 'block';
        boxPesan.textContent = 'Gagal terhubung ke server.';
    }
}

async function simpanPengeluaran() {
    const keterangan = document.getElementById('input-ket-keluar').value;
    const jenis_pengeluaran = document.getElementById('input-jenis-keluar').value;
    const nominal = document.getElementById('input-nominal-keluar').value;

    if (!keterangan || !nominal) {
        alert('Isi keterangan dan nominal pengeluaran terlebih dahulu.');
        return;
    }

    const res = await fetch('/api/admin/pengeluaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keterangan, jenis_pengeluaran, nominal })
    });
    const hasil = await res.json();
    if (hasil.status === 'sukses') {
        document.getElementById('input-ket-keluar').value = '';
        document.getElementById('input-nominal-keluar').value = '';
        alert('Pengeluaran berhasil dicatat.');
        muatDashboardAdmin();
    }
}

async function tambahStokMenu(idMenu) {
    const res = await fetch(`/api/admin/menu/stok/${idMenu}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tambah_stok: 10 })
    });
    const hasil = await res.json();
    if (hasil.status === 'sukses') {
        muatDashboardAdmin();
    }
}

muatDashboardAdmin();
setInterval(muatDashboardAdmin, 5000);