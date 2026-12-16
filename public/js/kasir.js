function kembaliKePortal() {
    window.location.href = '/portal.html';
}

function logoutAkun() {
    sessionStorage.removeItem('user_traditionalist');
    window.location.href = '/portal.html';
}

function renderQrTakeOut() {
    document.getElementById('box-qr-takeout').innerHTML = `
        <a href="/index.html?meja=takeout" class="btn-primary" style="display: inline-block; text-decoration: none; text-align: center;">
            Buka Menu Take Out
        </a>
    `;
}

async function muatPesananKasir() {
    const res = await fetch('/api/kasir/pesanan');
    const data = await res.json();
    if (data.status !== 'sukses') return;

    const siapList = data.pesanan.filter(p => p.status_pesanan === 'siap_saji');
    const siapBox = document.getElementById('list-siap-kasir');
    if (siapList.length === 0) {
        siapBox.innerHTML = '<div class="menu-meta">Belum ada pesanan siap saji dari dapur.</div>';
    } else {
        siapBox.innerHTML = siapList.map(p => {
            const labelLokasi = p.kode_meja.toLowerCase() === 'takeout' ? 'TAKE OUT' : p.kode_meja.toUpperCase();
            return `
                <div style="padding: 10px 0; border-bottom: 1px solid #978F66;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <strong>Antrian #${p.nomor_antrian} (${labelLokasi})</strong>
                        <span class="badge-meja" style="background-color: #2E6F40; font-size: 12px;">SIAP</span>
                    </div>
                    <div style="font-size: 14px; margin: 4px 0;">Pemesan: <strong>${p.nama_pemesan}</strong></div>
                    <button class="btn-primary" style="min-height: 38px; font-size: 14px; margin-top: 6px;" onclick="konfirmasiAntar(${p.id_pesanan})">
                        Konfirmasi Selesai / Diantar
                    </button>
                </div>
            `;
        }).join('');
    }

    const mejaBox = document.getElementById('list-meja-kasir');
    if (!data.meja_aktif || data.meja_aktif.length === 0) {
        mejaBox.innerHTML = '<div class="menu-meta">Semua meja kosong.</div>';
    } else {
        mejaBox.innerHTML = data.meja_aktif.map(m => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #978F66;">
                <strong>${m.kode_meja.toUpperCase()}</strong>
                <button class="tab-btn active" style="padding: 5px 12px; font-size: 13px;" onclick="tutupSesi(${m.id_sesi})">Tutup Sesi</button>
            </div>
        `).join('');
    }

    const container = document.getElementById('list-kasir');
    if (data.pesanan.length === 0) {
        container.innerHTML = '<div class="card">Belum ada transaksi masuk hari ini.</div>';
        return;
    }

    container.innerHTML = data.pesanan.map(p => {
        const isMenunggu = p.status_bayar === 'menunggu';
        const labelLokasi = p.kode_meja.toLowerCase() === 'takeout' ? 'TAKE OUT' : p.kode_meja.toUpperCase();
        const infoHp = p.no_hp ? `<div>No. HP: <strong>${p.no_hp}</strong></div>` : '';
        const itemHtml = p.items.map(i => `
            <div style="font-size: 15px; padding: 3px 0;">
                ${i.nama_menu} x${i.jumlah} ${i.catatan ? `(${i.catatan})` : ''}
            </div>
        `).join('');

        return `
            <div class="card" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between;">
                <div>
                    <div class="menu-header">
                        <div>
                            <span class="badge-meja" style="font-size: 13px;">Antrian #${p.nomor_antrian}</span>
                            <strong style="margin-left: 6px; font-size: 17px;">${labelLokasi}</strong>
                        </div>
                        <div class="menu-price">Rp ${Number(p.total_bayar).toLocaleString('id-ID')}</div>
                    </div>
                    <div style="font-size: 15px; margin: 6px 0;">
                        <div>Pemesan: <strong>${p.nama_pemesan}</strong></div>
                        ${infoHp}
                    </div>
                    <div class="menu-meta">
                        Bayar: ${p.metode_bayar.toUpperCase()} (${p.status_bayar.toUpperCase()}) | Status: ${p.status_pesanan.toUpperCase()}
                    </div>
                    <div style="border-top: 1px solid #978F66; border-bottom: 1px solid #978F66; padding: 8px 0; margin: 8px 0;">
                        ${itemHtml}
                    </div>
                </div>
                <div style="display: flex; gap: 8px; margin-top: 8px;">
                    ${isMenunggu ? `<button class="btn-primary" onclick="konfirmasiLunas(${p.id_pesanan})">Konfirmasi Lunas</button>` : ''}
                    <button class="tab-btn" style="width: 100%;" onclick="batalkanPesanan(${p.id_pesanan})">Batalkan / Refund</button>
                </div>
            </div>
        `;
    }).join('');
}

async function konfirmasiLunas(idPesanan) {
    const res = await fetch(`/api/kasir/konfirmasi/${idPesanan}`, { method: 'PATCH' });
    const data = await res.json();
    if (data.status === 'sukses') {
        alert('Pembayaran lunas. Pesanan diteruskan ke dapur.');
        muatPesananKasir();
    }
}

async function konfirmasiAntar(idPesanan) {
    const res = await fetch(`/api/kasir/antar/${idPesanan}`, { method: 'PATCH' });
    const data = await res.json();
    if (data.status === 'sukses') {
        muatPesananKasir();
    }
}

async function tutupSesi(idSesi) {
    if (!confirm('Tutup sesi meja ini?')) return;
    try {
        const res = await fetch(`/api/kasir/tutup/${idSesi}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        const hasil = await res.json();
        if (hasil.status === 'sukses') {
            location.reload();
        } else {
            alert(hasil.pesan || 'Gagal menutup sesi meja');
        }
    } catch (err) {
        alert('Terjadi kesalahan koneksi saat menutup sesi');
    }
}

async function batalkanPesanan(idPesanan) {
    if (!confirm('Yakin membatalkan pesanan ini?')) return;
    const res = await fetch(`/api/kasir/batal/${idPesanan}`, { method: 'POST' });
    const data = await res.json();
    if (data.status === 'sukses') {
        alert('Pesanan dibatalkan.');
        muatPesananKasir();
    }
}

renderQrTakeOut();
muatPesananKasir();
setInterval(muatPesananKasir, 5000);