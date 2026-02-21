// ============================================================
//   PEGADAIAN E-AUCTION — SCRIPT (Redesign + Chart)
// ============================================================

// --- 1. DATA & INIT ---
let products = JSON.parse(localStorage.getItem('products')) || [];
let currentUser = localStorage.getItem('currentUser') || null;
let isAdmin = localStorage.getItem('isAdmin') === 'true';

const OUTLETS = ['CP Manado Selatan', 'UPC Ranotana', 'UPC Sario', 'UPC Bahu'];

const OUTLET_COLORS = {
    'CP Manado Selatan': '#00A550',
    'UPC Ranotana':      '#D4A017',
    'UPC Sario':         '#2c3e50',
    'UPC Bahu':          '#e74c3c',
};

// --- UTILS ---
function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);
}
function saveData() { localStorage.setItem('products', JSON.stringify(products)); }

// --- STAT COUNT ---
function updateHeroStat() {
    const el = document.getElementById('stat-count');
    if (el) el.textContent = products.length;
}

// --- RENDER PRODUK ---
function renderProducts(filter = 'all') {
    const container = document.getElementById('product-list');
    const emptyState = document.getElementById('empty-state');
    container.innerHTML = '';

    const filtered = filter === 'all' ? products : products.filter(p => p.category === filter);

    if (filtered.length === 0) {
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
        filtered.forEach(p => {
            const card = document.createElement('div');
            card.className = 'card';
            card.onclick = () => openModal(p.id);

            let deleteBtn = '';
            if (isAdmin) {
                deleteBtn = `<button class="delete-btn" onclick="deleteProduct(${p.id}, event)" title="Hapus Barang">🗑️</button>`;
            }

            card.innerHTML = `
                <div class="img-wrapper">
                    ${deleteBtn}
                    <span class="badge-overlay">${p.category.toUpperCase()}</span>
                    <img src="${p.image}" alt="${p.name}" onerror="this.src='https://placehold.co/300?text=No+Image'">
                </div>
                <div class="card-body">
                    <h3 class="card-title">${p.name}</h3>
                    <div class="card-price">${formatRupiah(p.currentBid)}</div>
                    <span class="card-timer" id="timer-${p.id}">Memuat...</span>
                </div>
            `;
            container.appendChild(card);
        });
    }
    updateHeroStat();
    renderChart();
}

// --- HAPUS BARANG ---
function deleteProduct(id, event) {
    event.stopPropagation();
    if (confirm("⚠️ Yakin ingin menghapus barang ini?")) {
        products = products.filter(p => p.id !== id);
        saveData();
        renderProducts();
        showToast("🗑️ Barang berhasil dihapus!");
    }
}

// --- FILTER ---
function filterBarang(cat, btn) {
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderProducts(cat);
}

// --- ADMIN MODAL ---
function openAdminModal() {
    document.getElementById('adminModal').style.display = 'flex';
}

function handleAddNewProduct(e) {
    e.preventDefault();
    const name     = document.getElementById('add-name').value;
    const category = document.getElementById('add-category').value;
    const price    = parseInt(document.getElementById('add-price').value);
    const duration = parseInt(document.getElementById('add-duration').value);
    const desc     = document.getElementById('add-desc').value;
    const fileInput = document.getElementById('add-image');

    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function(ev) {
            const newProduct = {
                id: Date.now(),
                name, category,
                basePrice: price,
                currentBid: price,
                image: ev.target.result,
                description: desc,
                endTime: new Date().getTime() + (duration * 3600000),
                history: []
            };
            products.push(newProduct);
            saveData();
            renderProducts();
            closeModal('adminModal');
            showToast("✅ Barang berhasil ditambahkan!");
            document.getElementById('addProductForm').reset();
            document.getElementById('preview-image').style.display = 'none';
            document.getElementById('file-upload-text').textContent = '📁 Klik untuk memilih gambar...';
        };
        reader.readAsDataURL(fileInput.files[0]);
    }
}

document.getElementById('add-image').addEventListener('change', function() {
    const preview = document.getElementById('preview-image');
    const label   = document.getElementById('file-upload-text');
    if (this.files && this.files[0]) {
        label.textContent = '✅ ' + this.files[0].name;
        const reader = new FileReader();
        reader.onload = ev => {
            preview.src = ev.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(this.files[0]);
    }
});

// --- BIDDING ---
let selectedId = null;

function openModal(id) {
    selectedId = id;
    const p = products.find(x => x.id === id);
    if (!p) return;

    document.getElementById('productModal').style.display = 'flex';
    document.getElementById('modal-img').src = p.image;
    document.getElementById('modal-title').innerText = p.name;
    document.getElementById('modal-desc').innerText = p.description;
    document.getElementById('modal-cat').innerText = p.category.toUpperCase();
    document.getElementById('modal-base-price').innerText = formatRupiah(p.basePrice);
    document.getElementById('modal-current-bid').innerText = formatRupiah(p.currentBid);

    const list = document.getElementById('bid-history-list');
    list.innerHTML = '';
    if (p.history.length === 0) {
        list.innerHTML = `<li style="font-size:0.78rem; color:#94a3b8; text-align:center; padding: 10px 0;">Belum ada penawaran</li>`;
    } else {
        [...p.history].reverse().slice(0, 3).forEach(h => {
            list.innerHTML += `
                <li>
                    <b>${h.user}</b>: ${formatRupiah(h.amount)}<br>
                    <small>${h.timeStr}</small>
                </li>`;
        });
    }
}

function ajukanTawaran() {
    if (!currentUser) { showToast("⚠️ Login dulu untuk menawar!"); toggleAuth(); return; }

    const pIdx = products.findIndex(x => x.id === selectedId);
    const p = products[pIdx];
    const val = parseInt(document.getElementById('bid-input').value);
    const outlet = document.getElementById('bid-outlet').value;

    if (new Date().getTime() > p.endTime) { showToast("❌ Waktu lelang telah habis!"); return; }
    if (!val || val <= p.currentBid) { showToast("⚠️ Tawaran harus lebih tinggi dari posisi saat ini!"); return; }
    if (!outlet) { showToast("⚠️ Pilih lokasi outlet pembayaran!"); return; }

    const now = new Date();
    const timeString = now.toLocaleDateString('id-ID') + ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    p.currentBid = val;
    p.history.push({ user: currentUser, amount: val, outlet, timestamp: now.getTime(), timeStr: timeString });
    saveData();

    document.getElementById('modal-current-bid').innerText = formatRupiah(val);
    document.getElementById('bid-input').value = '';
    renderProducts();

    const list = document.getElementById('bid-history-list');
    list.insertAdjacentHTML('afterbegin', `
        <li>
            <b>${currentUser}</b>: ${formatRupiah(val)}<br>
            <small>${timeString}</small>
        </li>`);

    showToast("✅ Penawaran berhasil dikirim!");
    renderChart();
}

// --- USER HISTORY ---
function openUserHistory() {
    if (!currentUser) { showToast("⚠️ Login untuk melihat riwayat!"); toggleAuth(); return; }

    const modal   = document.getElementById('userHistoryModal');
    const content = document.getElementById('user-history-content');
    modal.style.display = 'flex';
    content.innerHTML = '';
    let hasHistory = false;

    products.forEach(p => {
        const myBids = p.history.filter(h => h.user === currentUser);
        if (myBids.length > 0) {
            hasHistory = true;
            const lastBid = myBids[myBids.length - 1];
            const isActive = new Date().getTime() < p.endTime;
            const card = document.createElement('div');
            card.className = 'history-card';
            card.innerHTML = `
                <h4>${p.name}</h4>
                <p>Status: ${isActive ? "<b style='color:var(--green)'>Sedang Berjalan</b>" : "<b style='color:var(--danger)'>Selesai</b>"}</p>
                <p class="history-price">Bid Anda: ${formatRupiah(lastBid.amount)}</p>
                <p>Waktu: ${lastBid.timeStr}</p>
                <div style="margin-top:8px;">
                    <span class="history-outlet">📍 ${lastBid.outlet}</span>
                </div>
            `;
            content.prepend(card);
        }
    });

    if (!hasHistory) {
        content.innerHTML = `<p style='text-align:center; color:var(--mid); padding: 40px 20px;'>Anda belum pernah melakukan penawaran.</p>`;
    }
}

// --- AUTH ---
function toggleAuth() {
    if (currentUser) {
        if (confirm("Yakin ingin keluar?")) {
            currentUser = null; isAdmin = false;
            localStorage.removeItem('currentUser');
            localStorage.removeItem('isAdmin');
            checkLoginState();
            showToast("👋 Berhasil logout");
            showHome(null);
        }
    } else {
        document.getElementById('loginModal').style.display = 'flex';
    }
}

function handleLogin(e) {
    e.preventDefault();
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;

    if (u === 'admin' && p === '123') {
        currentUser = 'Admin Toko'; isAdmin = true; finishLogin();
    } else if (u === 'user' && p === '123') {
        currentUser = 'Cleantha Polii'; isAdmin = false; finishLogin();
    } else {
        showToast("❌ Username atau password salah!");
    }
}

function finishLogin() {
    localStorage.setItem('currentUser', currentUser);
    localStorage.setItem('isAdmin', isAdmin);
    closeModal('loginModal');
    checkLoginState();
    renderProducts();
    showToast(`✅ Selamat datang, ${currentUser}!`);
}

function checkLoginState() {
    const btn   = document.getElementById('authBtn');
    const label = document.getElementById('userNameDisplay');
    const fab   = document.getElementById('adminFab');

    if (currentUser) {
        btn.innerText = "Keluar";
        btn.style.background = '#e74c3c';
        btn.style.color = 'white';
        label.style.display = 'inline';
        label.innerText = `Halo, ${currentUser}`;
    } else {
        btn.innerText = "Masuk";
        btn.style.background = '';
        btn.style.color = '';
        label.style.display = 'none';
    }

    if (isAdmin) {
        fab.style.display = 'flex';
        document.getElementById('empty-state').innerHTML = `
            <div class="empty-icon">📦</div>
            <h3>Belum ada barang lelang</h3>
            <p>Tekan tombol <b>+ Tambah Barang</b> di kanan bawah.</p>`;
    } else {
        fab.style.display = 'none';
        document.getElementById('empty-state').innerHTML = `
            <div class="empty-icon">📦</div>
            <h3>Belum ada barang lelang</h3>
            <p>Mohon tunggu Admin menginput barang.</p>`;
    }
}

// --- CORE UTILS ---
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function showToast(msg) {
    const t = document.getElementById('toast');
    t.innerText = msg;
    t.className = 'toast show';
    setTimeout(() => t.className = 'toast', 3200);
}

function showHome(navEl) {
    closeModal('userHistoryModal');
    renderProducts();
    if (navEl) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        navEl.classList.add('active');
    }
}

function scrollToChart(navEl) {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    if (navEl) navEl.classList.add('active');
    document.getElementById('chart-section').scrollIntoView({ behavior: 'smooth' });
}

// ============================================================
//   CHART SECTION
// ============================================================
let chartInstance = null;
let currentChartType = 'bar';

function getOutletData() {
    const counts  = {};
    const amounts = {};
    OUTLETS.forEach(o => { counts[o] = 0; amounts[o] = 0; });

    products.forEach(p => {
        p.history.forEach(h => {
            if (OUTLETS.includes(h.outlet)) {
                counts[h.outlet]++;
                amounts[h.outlet] += h.amount;
            }
        });
    });
    return { counts, amounts };
}

function renderChart() {
    const { counts, amounts } = getOutletData();
    const labels  = OUTLETS;
    const colors  = OUTLETS.map(o => OUTLET_COLORS[o]);
    const totalBids = Object.values(counts).reduce((a, b) => a + b, 0);

    // Legend
    const legendEl = document.getElementById('chart-legend');
    legendEl.innerHTML = OUTLETS.map(o => `
        <div class="legend-item">
            <div class="legend-dot" style="background:${OUTLET_COLORS[o]}"></div>
            <span>${o}</span>
        </div>`).join('');

    // Summary cards
    const summaryEl = document.getElementById('chart-summary');
    summaryEl.innerHTML = OUTLETS.map(o => `
        <div class="summary-item">
            <div class="s-label">${o.replace('UPC ', '')}</div>
            <div class="s-val">${counts[o]}</div>
            <div class="s-count">${totalBids > 0 ? Math.round(counts[o]/totalBids*100) : 0}%</div>
        </div>`).join('');

    const canvas = document.getElementById('outletChart');
    const ctx = canvas.getContext('2d');

    if (chartInstance) { chartInstance.destroy(); }

    const datasets = currentChartType === 'bar'
        ? [{
            label: 'Jumlah Penawaran',
            data: OUTLETS.map(o => counts[o]),
            backgroundColor: colors.map(c => c + 'cc'),
            borderColor: colors,
            borderWidth: 2,
            borderRadius: 8,
            borderSkipped: false,
          }]
        : [{
            data: OUTLETS.map(o => counts[o]),
            backgroundColor: colors.map(c => c + 'dd'),
            borderColor: '#fff',
            borderWidth: 3,
            hoverOffset: 8,
          }];

    const options = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#1a2332',
                titleColor: '#f1f5f9',
                bodyColor: '#94a3b8',
                padding: 12,
                cornerRadius: 8,
                callbacks: {
                    label: function(ctx) {
                        const outlet = OUTLETS[ctx.dataIndex];
                        const count  = counts[outlet];
                        const total  = amounts[outlet];
                        if (currentChartType === 'bar') {
                            return [` Penawaran: ${count}`, ` Total: ${formatRupiah(total)}`];
                        }
                        return ` ${count} penawaran — ${totalBids > 0 ? Math.round(count/totalBids*100) : 0}%`;
                    }
                }
            }
        },
        scales: currentChartType === 'bar' ? {
            x: { grid: { display: false }, ticks: { font: { family: 'DM Sans', size: 11 }, color: '#64748b' } },
            y: { grid: { color: '#f1f5f9' }, ticks: { font: { family: 'DM Sans', size: 11 }, color: '#64748b', stepSize: 1, precision: 0 }, beginAtZero: true }
        } : {}
    };

    chartInstance = new Chart(ctx, {
        type: currentChartType === 'bar' ? 'bar' : 'doughnut',
        data: { labels, datasets },
        options
    });
}

function switchChart(type, btn) {
    currentChartType = type;
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderChart();
}

// ============================================================
//   TIMER LOOP
// ============================================================
setInterval(() => {
    const now = new Date().getTime();
    products.forEach(p => {
        const el      = document.getElementById(`timer-${p.id}`);
        const modalEl = document.getElementById('modal-timer-badge');
        const dist    = p.endTime - now;

        if (el) {
            if (dist < 0) {
                el.innerText = '🔴 Selesai';
                el.classList.add('ended');
                if (selectedId === p.id && modalEl) modalEl.innerText = 'WAKTU HABIS';
            } else {
                const h = Math.floor(dist / 3600000);
                const m = Math.floor((dist % 3600000) / 60000);
                const s = Math.floor((dist % 60000) / 1000);
                const txt = `⏳ ${h}j ${m}m ${s}d`;
                el.innerText = txt;
                el.classList.remove('ended');
                if (selectedId === p.id && modalEl) modalEl.innerText = txt;
            }
        }
    });
}, 1000);

// ============================================================
//   INIT
// ============================================================
window.onload = () => {
    checkLoginState();
    renderProducts();
    renderChart();
};
