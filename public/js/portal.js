async function muatQrMeja() {
    const res = await fetch('/api/auth/meja');
    const data = await res.json();
    const container = document.getElementById('container-qr-meja');

    if (data.status !== 'sukses') {
        container.innerHTML = '<div>Gagal memuat daftar meja.</div>';
        return;
    }

    const mejaDineIn = data.meja.filter(m => m.kode_meja.toLowerCase() !== 'takeout');
    const baseUrl = window.location.origin;

    container.innerHTML = mejaDineIn.map(m => {
        const targetUrl = `${baseUrl}/index.html?meja=${m.kode_meja}`;
        const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(targetUrl)}`;

        return `
            <div class="qr-card">
                <strong style="font-size: 17px; text-transform: uppercase;">${m.kode_meja}</strong>
                <div>
                    <img src="${qrImgUrl}" alt="QR ${m.kode_meja}">
                </div>
                <a href="/index.html?meja=${m.kode_meja}" class="tab-btn active" style="display: inline-block; text-decoration: none; font-size: 14px; padding: 6px 12px;">
                    Buka Menu
                </a>
            </div>
        `;
    }).join('');
}

async function prosesLogin(event) {
    event.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (data.status !== 'sukses') {
        alert(data.pesan || 'Login gagal');
        return;
    }

    sessionStorage.setItem('user_traditionalist', JSON.stringify(data.pengguna));

    const peran = data.pengguna.peran;
    if (peran === 'admin') {
        window.location.href = '/admin.html';
    } else if (peran === 'kasir') {
        window.location.href = '/kasir.html';
    } else if (peran === 'kitchen') {
        window.location.href = '/kitchen.html';
    }
}

muatQrMeja();