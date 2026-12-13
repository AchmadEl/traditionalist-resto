const urlParams = new URLSearchParams(window.location.search);
const kodeMeja = urlParams.get('meja') || 'meja1';

let dataSesi = null;
let semuaMenu = [];
let kategoriAktif = 'all';
let keranjang = {};

const petaGambarMenu = {
    'paket bancakan berdua': 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80',
    'nasi liwet komplit ayam bakar': 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=600&q=80',
    'empal gentong traditionalist': 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=600&q=80',
    'tahu gejrot crispy': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
    'tempe mendoan sambal kecap': 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80'
};

const petaDeskripsiPaket = {
    'paket bancakan berdua': '2 Nasi Liwet, 2 Ayam Bakar, Tahu Tempe, Lalapan & 2 Teh Tarik',
    'paket keluarga nusantara (4 porsi)': '4 Nasi Putih, Ayam Bakar Utuh, Empal Gentong, Tahu Gejrot & 4 Minuman',
    'paket hemat makan siang + es teh': '1 Nasi Liwet Ayam Bakar, Tempe Mendoan & 1 Teh Tarik Gula Aren'
};

const fallbackSvg = "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='400' height='300' fill='%23995F2F'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23E4D6A9' font-family='Times New Roman' font-size='22'%3ETraditionalist%3C/text%3E%3C/svg%3E";

async function muatDataAwal() {
    const res = await fetch(`/api/customer/init/${kodeMeja}`);
    const data = await res.json();
    if (data.status !== 'sukses') {
        alert(data.pesan || 'Gagal memuat data meja');
        return;
    }

    dataSesi = data.sesi;
    semuaMenu = data.menu;
    document.getElementById('label-meja').textContent = data.meja.kode_meja === 'takeout' ? 'TAKE OUT' : data.meja.kode_meja;

    renderTabs(data.kategori);
    renderMenu();
    muatAntrian();
}

function renderTabs(kategoriList) {
    const container = document.getElementById('kategori-tabs');
    let html = `<button class="tab-btn ${kategoriAktif === 'all' ? 'active' : ''}" onclick="pilihKategori('all', this)">Semua</button>`;
    kategoriList.forEach(kat => {
        html += `<button class="tab-btn ${kategoriAktif == kat.id_kategori ? 'active' : ''}" onclick="pilihKategori(${kat.id_kategori}, this)">${kat.nama_kategori}</button>`;
    });
    container.innerHTML = html;
}

function pilihKategori(idKat, btnEl) {
    kategoriAktif = idKat;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    renderMenu();
}

function renderMenu() {
    const container = document.getElementById('daftar-menu');
    const filtered = kategoriAktif === 'all'
        ? semuaMenu
        : semuaMenu.filter(m => m.id_kategori == kategoriAktif);

    container.innerHTML = filtered.map(m => {
        const isMinuman = Number(m.id_kategori) === 3;
        const isPaket = Number(m.id_kategori) === 1 || m.is_promo;
        const item = keranjang[m.id_menu] || { jumlah: 0, catatan: '', suhu: isMinuman ? 'Ice' : null };
        const namaLower = m.nama_menu.toLowerCase();
        const fotoUtama = petaGambarMenu[namaLower] || m.gambar_url || fallbackSvg;
        const teksDetailPaket = m.deskripsi || petaDeskripsiPaket[namaLower] || '';

        const detailPaketHtml = (isPaket && teksDetailPaket)
            ? `<div class="menu-desc" title="${teksDetailPaket}">${teksDetailPaket}</div>`
            : '';

        const radioSuhuHtml = (isMinuman && item.jumlah > 0) ? `
            <div class="temp-radio-group">
                <span>Penyajian:</span>
                <label>
                    <input type="radio" name="suhu_${m.id_menu}" value="Ice" ${item.suhu === 'Ice' ? 'checked' : ''} onchange="ubahSuhu(${m.id_menu}, 'Ice')">
                    Ice
                </label>
                <label>
                    <input type="radio" name="suhu_${m.id_menu}" value="Hot" ${item.suhu === 'Hot' ? 'checked' : ''} onchange="ubahSuhu(${m.id_menu}, 'Hot')">
                    Hot
                </label>
            </div>
        ` : '';

        return `
            <div class="menu-card">
                <img src="${fotoUtama}" alt="${m.nama_menu}" class="menu-img" onerror="this.onerror=null;this.src='${fallbackSvg}';">
                <div class="menu-body">
                    <div>
                        <div class="menu-header">
                            <div class="menu-title">${m.nama_menu}</div>
                            <div class="menu-price">Rp ${Number(m.harga_jual).toLocaleString('id-ID')}</div>
                        </div>
                        ${detailPaketHtml}
                        <div class="menu-meta">Tersedia: ${m.stok_porsi} porsi</div>
                        ${radioSuhuHtml}
                        <input type="text" class="note-input" placeholder="Catatan tambahan (opsional)"
                            value="${item.catatan}" onchange="ubahCatatan(${m.id_menu}, this.value)">
                    </div>
                    <div class="qty-control">
                        <button class="btn-qty" onclick="ubahJumlah(${m.id_menu}, -1)">-</button>
                        <strong style="font-size: 18px; min-width: 24px; text-align: center;">${item.jumlah}</strong>
                        <button class="btn-qty" onclick="ubahJumlah(${m.id_menu}, 1, ${m.stok_porsi})">+</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function ubahJumlah(idMenu, delta, maksStok = 99) {
    const menuObj = semuaMenu.find(m => m.id_menu == idMenu);
    const isMinuman = menuObj && Number(menuObj.id_kategori) === 3;

    if (!keranjang[idMenu]) {
        keranjang[idMenu] = { jumlah: 0, catatan: '', suhu: isMinuman ? 'Ice' : null };
    }
    const baru = keranjang[idMenu].jumlah + delta;
    if (baru >= 0 && baru <= maksStok) {
        keranjang[idMenu].jumlah = baru;
    }
    if (keranjang[idMenu].jumlah === 0 && !keranjang[idMenu].catatan) {
        delete keranjang[idMenu];
    }
    renderMenu();
    perbaruiBarKeranjang();
}

function ubahSuhu(idMenu, suhuPilihan) {
    if (keranjang[idMenu]) {
        keranjang[idMenu].suhu = suhuPilihan;
        perbaruiBarKeranjang();
    }
}

function ubahCatatan(idMenu, teks) {
    const menuObj = semuaMenu.find(m => m.id_menu == idMenu);
    const isMinuman = menuObj && Number(menuObj.id_kategori) === 3;
    if (!keranjang[idMenu]) {
        keranjang[idMenu] = { jumlah: 0, catatan: '', suhu: isMinuman ? 'Ice' : null };
    }
    keranjang[idMenu].catatan = teks;
    perbaruiBarKeranjang();
}

function perbaruiBarKeranjang() {
    let totalItem = 0;
    let totalHarga = 0;
    let sidebarHtml = '';

    Object.keys(keranjang).forEach(id => {
        const qty = keranjang[id].jumlah;
        if (qty > 0) {
            const menuObj = semuaMenu.find(m => m.id_menu == id);
            const sub = qty * Number(menuObj.harga_jual);
            const labelSuhu = keranjang[id].suhu ? ` (${keranjang[id].suhu})` : '';
            totalItem += qty;
            totalHarga += sub;
            sidebarHtml += `
                <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #978F66;">
                    <span>${menuObj.nama_menu}${labelSuhu} x${qty}</span>
                    <strong>Rp ${sub.toLocaleString('id-ID')}</strong>
                </div>
            `;
        }
    });

    const bar = document.getElementById('bar-keranjang');
    const sideList = document.getElementById('sidebar-keranjang-list');
    const sideTotal = document.getElementById('sidebar-total-harga');
    const sideBtn = document.getElementById('btn-sidebar-checkout');

    if (totalItem > 0) {
        bar.style.display = 'flex';
        document.getElementById('total-item').textContent = `${totalItem} Item Dipilih`;
        document.getElementById('total-harga').textContent = `Rp ${totalHarga.toLocaleString('id-ID')}`;

        sideList.innerHTML = sidebarHtml;
        sideTotal.textContent = `Rp ${totalHarga.toLocaleString('id-ID')}`;
        sideBtn.disabled = false;
        sideBtn.style.opacity = '1';
    } else {
        bar.style.display = 'none';
        sideList.innerHTML = '<p class="menu-meta">Belum ada menu yang dipilih.</p>';
        sideTotal.textContent = 'Rp 0';
        sideBtn.disabled = true;
        sideBtn.style.opacity = '0.6';
    }
}

function bukaCheckout() {
    const ringkasan = document.getElementById('ringkasan-checkout');
    let html = '';
    let total = 0;
    Object.keys(keranjang).forEach(id => {
        const item = keranjang[id];
        if (item.jumlah > 0) {
            const menuObj = semuaMenu.find(m => m.id_menu == id);
            const sub = item.jumlah * Number(menuObj.harga_jual);
            const labelSuhu = item.suhu ? ` (${item.suhu})` : '';
            total += sub;
            html += `<div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>${menuObj.nama_menu}${labelSuhu} x${item.jumlah}</span>
                <strong>Rp ${sub.toLocaleString('id-ID')}</strong>
            </div>`;
        }
    });
    html += `<div style="margin-top: 8px; font-weight: bold; text-align: right;">Total Bayar: Rp ${total.toLocaleString('id-ID')}</div>`;
    ringkasan.innerHTML = html;
    document.getElementById('modal-checkout').style.display = 'flex';
}

function tutupCheckout() {
    document.getElementById('modal-checkout').style.display = 'none';
}

async function kirimPesanan() {
    const namaPemesan = document.getElementById('input-nama-pemesan').value.trim();
    const noHp = document.getElementById('input-no-hp').value.trim();

    if (!namaPemesan) {
        alert('Nama pemesan wajib diisi terlebih dahulu.');
        document.getElementById('input-nama-pemesan').focus();
        return;
    }

    const items = [];
    Object.keys(keranjang).forEach(id => {
        if (keranjang[id].jumlah > 0) {
            items.push({
                id_menu: Number(id),
                jumlah: keranjang[id].jumlah,
                catatan: keranjang[id].catatan,
                suhu: keranjang[id].suhu
            });
        }
    });

    const metodeBayar = document.getElementById('metode-bayar').value;
    const res = await fetch('/api/customer/pesanan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            id_sesi: dataSesi.id_sesi,
            nama_pemesan: namaPemesan,
            no_hp: noHp,
            metode_bayar: metodeBayar,
            items
        })
    });

    const hasil = await res.json();
    if (hasil.status === 'sukses') {
        keranjang = {};
        document.getElementById('input-no-hp').value = '';
        tutupCheckout();
        perbaruiBarKeranjang();
        alert(`Pesanan atas nama ${hasil.pesanan.nama_pemesan} berhasil dibuat dengan Nomor Antrian #${hasil.pesanan.nomor_antrian}`);
        muatDataAwal();
    } else {
        alert(hasil.pesan || 'Gagal memproses pesanan');
    }
}

async function muatAntrian() {
    if (!dataSesi) return;
    const res = await fetch(`/api/customer/antrian/${dataSesi.id_sesi}`);
    const data = await res.json();
    if (data.status === 'sukses' && data.antrian.length > 0) {
        document.getElementById('box-antrian').style.display = 'block';
        document.getElementById('list-antrian').innerHTML = data.antrian.map(p => `
            <div style="padding: 8px 0; border-top: 1px solid #978F66;">
                <strong>Antrian #${p.nomor_antrian} (${p.nama_pemesan})</strong> | Bayar: ${p.status_bayar.toUpperCase()} | Status: ${p.status_pesanan.toUpperCase()}
            </div>
        `).join('');
    }
}

muatDataAwal();
setInterval(muatAntrian, 7000);