async function muatDataPelayan() {
    const res = await fetch('/api/pelayan/data');
    const data = await res.json();
    if (data.status !== 'sukses') return;

    const siapBox = document.getElementById('list-siap');
    if (data.pesanan_siap.length === 0) {
        siapBox.innerHTML = '<div class="card">Belum ada pesanan siap saji dari dapur.</div>';
    } else {
        siapBox.innerHTML = data.pesanan_siap.map(p => `
            <div class="card">
                <div class="menu-header">
                    <div class="menu-title">Antrian #${p.nomor_antrian} (${p.kode_meja.toUpperCase()})</div>
                    <span class="badge-meja" style="background-color: #2E6F40;">SIAP SAJI</span>
                </div>
                <div style="margin: 8px 0;">
                    ${p.items.map(i => `<div>${i.nama_menu} x${i.jumlah}</div>`).join('')}
                </div>
                <button class="btn-primary" onclick="konfirmasiAntar(${p.id_pesanan})">Konfirmasi Diantar ke Meja</button>
            </div>
        `).join('');
    }

    const mejaBox = document.getElementById('list-meja-aktif');
    if (data.meja_aktif.length === 0) {
        mejaBox.innerHTML = '<div class="card">Semua meja dalam keadaan kosong.</div>';
    } else {
        mejaBox.innerHTML = data.meja_aktif.map(m => `
            <div class="card" style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <strong style="font-size: 18px;">${m.kode_meja.toUpperCase()}</strong>
                    <div class="menu-meta" style="margin: 0;">Sesi Aktif</div>
                </div>
                <button class="tab-btn active" onclick="tutupSesiMeja(${m.id_sesi})">Tutup Sesi Meja</button>
            </div>
        `).join('');
    }
}

async function konfirmasiAntar(idPesanan) {
    const res = await fetch(`/api/pelayan/antar/${idPesanan}`, { method: 'PATCH' });
    const data = await res.json();
    if (data.status === 'sukses') {
        alert('Status pesanan diperbarui menjadi diantar.');
        muatDataPelayan();
    }
}

async function tutupSesiMeja(idSesi) {
    if (!confirm('Tutup sesi meja ini setelah pelanggan selesai makan?')) return;
    const res = await fetch(`/api/pelayan/tutup/${idSesi}`, { method: 'PATCH' });
    const data = await res.json();
    if (data.status === 'sukses') {
        alert('Meja kembali kosong dan siap untuk pelanggan berikutnya.');
        muatDataPelayan();
    }
}

muatDataPelayan();