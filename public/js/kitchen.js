function kembaliKePortal() {
    window.location.href = '/portal.html';
}

function logoutAkun() {
    sessionStorage.removeItem('user_traditionalist');
    window.location.href = '/portal.html';
}

let dataPesananKitchen = [];
let pesananTerpilihId = null;

async function muatAntrianKitchen() {
    const res = await fetch('/api/kitchen/pesanan');
    const data = await res.json();
    const grid = document.getElementById('grid-kitchen');

    if (data.status !== 'sukses' || data.pesanan.length === 0) {
        dataPesananKitchen = [];
        grid.innerHTML = '<div class="card">Belum ada antrian pesanan aktif di dapur.</div>';
        return;
    }

    dataPesananKitchen = data.pesanan;
    grid.innerHTML = dataPesananKitchen.map(p => {
        const labelLokasi = p.kode_meja.toLowerCase() === 'takeout' ? 'TAKE OUT' : p.kode_meja.toUpperCase();
        const ringkasanSingkat = p.items.map(i => `
            <div style="padding: 4px 0; display: flex; justify-content: space-between;">
                <span>${i.nama_menu} ${i.catatan ? `(${i.catatan})` : ''} ${i.is_selesai ? '✓' : ''}</span>
                <strong>x${i.jumlah}</strong>
            </div>
        `).join('');

        return `
            <div class="card" style="display: flex; flex-direction: column; justify-content: space-between; margin-bottom: 0;">
                <div>
                    <div class="menu-header">
                        <span class="badge-meja" style="font-size: 16px;">Antrian #${p.nomor_antrian}</span>
                        <strong style="font-size: 18px;">${labelLokasi}</strong>
                    </div>
                    <div style="border-top: 1px solid #978F66; border-bottom: 1px solid #978F66; padding: 10px 0; margin: 10px 0;">
                        ${ringkasanSingkat}
                    </div>
                </div>
                <button class="btn-primary" onclick="bukaDetailKitchen(${p.id_pesanan})">Detail Pesanan</button>
            </div>
        `;
    }).join('');
}

function bukaDetailKitchen(idPesanan) {
    pesananTerpilihId = idPesanan;
    const pesanan = dataPesananKitchen.find(p => p.id_pesanan === idPesanan);
    if (!pesanan) return;

    const labelLokasi = pesanan.kode_meja.toLowerCase() === 'takeout' ? 'TAKE OUT' : pesanan.kode_meja.toUpperCase();
    document.getElementById('judul-modal-kitchen').textContent = `Antrian #${pesanan.nomor_antrian}`;
    document.getElementById('meja-modal-kitchen').textContent = labelLokasi;
    renderKartuItem(pesanan.items);
    document.getElementById('modal-detail-kitchen').style.display = 'flex';
}

function renderKartuItem(items) {
    const container = document.getElementById('list-card-item');
    container.innerHTML = items.map(item => `
        <div class="item-card ${item.is_selesai ? 'selesai' : ''}" onclick="klikKartuItem(${item.id_detail})">
            <div class="menu-header" style="margin-bottom: 4px;">
                <strong style="font-size: 18px;">${item.nama_menu}</strong>
                <strong style="font-size: 18px;">x${item.jumlah}</strong>
            </div>
            <div style="font-size: 14px;">
                ${item.catatan ? `Catatan: ${item.catatan}` : 'Tanpa catatan tambahan'}
            </div>
            <div style="font-size: 13px; margin-top: 6px; font-weight: bold;">
                ${item.is_selesai ? 'STATUS: SELESAI DIMASAK' : 'KLIK UNTUK TANDAI SELESAI'}
            </div>
        </div>
    `).join('');
}

async function klikKartuItem(idDetail) {
    const res = await fetch(`/api/kitchen/item/${idDetail}`, { method: 'PATCH' });
    const hasil = await res.json();

    if (hasil.status === 'sukses') {
        if (hasil.semua_selesai) {
            alert('Seluruh item selesai dimasak. Pesanan siap diserahkan.');
            tutupDetailKitchen();
            muatAntrianKitchen();
        } else {
            await muatAntrianKitchen();
            const pesananBaru = dataPesananKitchen.find(p => p.id_pesanan === pesananTerpilihId);
            if (pesananBaru) {
                renderKartuItem(pesananBaru.items);
            }
        }
    }
}

function tutupDetailKitchen() {
    pesananTerpilihId = null;
    document.getElementById('modal-detail-kitchen').style.display = 'none';
}

muatAntrianKitchen();
setInterval(muatAntrianKitchen, 10000);