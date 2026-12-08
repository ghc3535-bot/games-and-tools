// Baca daftar dari penyimpanan browser dengan aman: data rusak, bukan daftar, atau penyimpanan diblokir -> daftar kosong.
// (Sebelumnya satu data rusak membuat seluruh halaman berhenti bekerja.)
function bacaDaftar(kunci) {
    try {
        const v = JSON.parse(localStorage.getItem(kunci));
        return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
}

let historyList = bacaDaftar('calcHistory');
// Stopwatch variables
let stopwatchInterval = null;
let stopwatchTime = 0;
let isRunning = false;

// TO-DO + CATATAN GABUNG - hapus 'todos' lama biar gak bentrok
let tasks = [];                 // diisi oleh muatTugas() setelah modul To-Do terdefinisi

// ==========================================================================
// DAFTAR TOOL & NAVIGASI
// Alur: layar utama (#) -> daftar tools (#tools) -> satu tool (#tools/diagram)
// Pakai # supaya tombol Kembali di HP dan tautan langsung (index.html#tools/suhu) bekerja.
// ==========================================================================
const $ = id => document.getElementById(id);

const TOOLS_UTAMA = [
    { id: 'kalkulator',      icon: '🧮', nama: 'Kalkulator',      desk: 'Hitung, akar, pecahan, lingkaran, kubus', kata: 'hitung tambah kurang kali bagi pangkat pecahan history' },
    { id: 'statistikDasar',  icon: '📊', nama: 'Stat Dasar',      desk: 'Rata-rata, median, modus, simpangan baku',  kata: 'mean median modus rata-rata persentase statistik varians simpangan baku standar deviasi sebaran' },
    { id: 'statistikLanjut', icon: '📈', nama: 'Data Persentil',  desk: 'Kuartil, IQR, outlier, persentil',         kata: 'kuartil q1 q3 iqr outlier persentil statistik' },
    { id: 'diagram',         icon: '📉', nama: 'Diagram',         desk: 'Bar, line, pie, donut, lalu ekspor',       kata: 'chart grafik bar line pie donut png jpg gambar' },
    { id: 'suhu',            icon: '🌡️', nama: 'Suhu',            desk: 'Celcius, Fahrenheit, Kelvin',              kata: 'celcius fahrenheit kelvin konversi' },
    { id: 'uang',            icon: '💱', nama: 'Uang',            desk: 'Konversi IDR, USD, EUR, JPY, SGD',         kata: 'kurs rupiah dollar euro yen konversi' },
    { id: 'catatanTodo',     icon: '📝', nama: 'Catatan & To‑Do', desk: 'Daftar tugas dan banyak catatan, bisa dicari',       kata: 'todo tugas catatan note' },
    { id: 'stopwatch',       icon: '⏱️', nama: 'Stopwatch',       desk: 'Hitung waktu dengan lap',                  kata: 'waktu timer lap detik' }
];

function pergi(hash) {
    if (location.hash === hash || (hash === '' && location.hash === '')) route();
    else location.hash = hash;
}
function keBeranda() { pergi('#'); }
function keDaftarTools() { pergi('#tools'); }
function openTool(id) { pergi('#tools/' + id); }
function switchTab(tabName) { openTool(tabName); }          // nama lama, tetap didukung

function route() {
    const bagian = location.hash.replace(/^#/, '').split('/');
    const layar = bagian[0] === 'tools' ? 'tools' : 'home';
    $('viewHome').classList.toggle('hidden', layar !== 'home');
    $('viewTools').classList.toggle('hidden', layar !== 'tools');
    $('backHome').classList.toggle('hidden', layar === 'home');
    if (layar === 'home') { renderHome(); }
    else if (TOOLS_UTAMA.some(t => t.id === bagian[1])) { tampilTool(bagian[1]); }
    else { $('toolsHome').classList.remove('hidden'); $('toolView').classList.add('hidden'); }
    window.scrollTo({ top: 0 });
}

function renderToolGrid() {
    $('toolGrid').innerHTML = TOOLS_UTAMA.map(t =>
        `<button class="tool-card" data-id="${t.id}" onclick="openTool('${t.id}')">` +
        `<span class="ico">${t.icon}</span><span class="nama">${t.nama}</span><span class="desk">${t.desk}</span></button>`
    ).join('');
}

function filterTools() {
    const q = $('toolFilter').value.trim().toLowerCase();
    let n = 0;
    document.querySelectorAll('.tool-card').forEach(c => {
        const t = TOOLS_UTAMA.find(x => x.id === c.dataset.id);
        const cocok = !q || (t.nama + ' ' + t.desk + ' ' + t.kata).toLowerCase().includes(q);
        c.classList.toggle('hidden', !cocok);
        if (cocok) n++;
    });
    $('toolEmpty').classList.toggle('hidden', n > 0);
}

function tampilTool(id) {
    const t = TOOLS_UTAMA.find(x => x.id === id);
    $('toolsHome').classList.add('hidden');
    $('toolView').classList.remove('hidden');
    document.querySelectorAll('.tool-panel').forEach(p => p.classList.toggle('hidden', p.id !== id));
    $('toolTitle').innerHTML = `<span class="t-ico">${t.icon}</span> ${t.nama}`;   // ikon di luar efek gradasi supaya tetap berwarna
    if (id === 'catatanTodo') { showTasks(); segarkanCatatan(); }
    if (id === 'diagram' && diagramDrawn && lastDiagramSpec && $('chartContainer').clientWidth !== lastDiagramWidth) renderDiagram(lastDiagramSpec);
}

// ----- layar utama -----
function renderHome() {
    perbaruiInfoCadangan();
    $('homeTanggal').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const baris = [];
    try {
        tasks = muatTugas();
        const belum = tasks.filter(t => !t.done).length, telat = hitungTerlambat(Date.now());
        if (belum > 0) baris.push(`<a class="info-baris" href="#tools/catatanTodo"><span>📝</span><span class="ib-teks">${belum} tugas belum selesai${telat ? ' · ' + telat + ' terlambat' : ''}</span><span class="ib-aksi">Buka ›</span></a>`);
    } catch (e) { /* abaikan data rusak */ }
    try {
        const catur = JSON.parse(localStorage.getItem('catur_save_v1'));
        if (catur && Array.isArray(catur.history) && catur.history.length > 0)
            baris.push(`<a class="info-baris" href="catur.html"><span>♞</span><span class="ib-teks">Game catur tersimpan · ${catur.history.length} langkah</span><span class="ib-aksi">Lanjutkan ›</span></a>`);
    } catch (e) { /* abaikan data rusak */ }
    const kotak = $('homeInfo');
    kotak.innerHTML = baris.length ? '<h3>Terakhir</h3>' + baris.join('') : '';
    kotak.classList.toggle('hidden', baris.length === 0);
}

document.addEventListener("DOMContentLoaded", () => {
    // THEME
    let savedTheme = null;
    try { savedTheme = localStorage.getItem('theme'); } catch (e) {}
    const btn = document.getElementById('themeBtn');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        if(btn) btn.innerText = '☀️ Light Mode';
    }

    // INIT
    const operator = document.getElementById("operator");
    if(operator) {
        operator.addEventListener("change", toggleAngka2);
        toggleAngka2();
    }

    // tekan Enter di kolom isian = jalankan tombol utamanya
    const enter = { angka1: 'hitung', angka2: 'hitung', dataDasar: 'hitungStatistikDasar', labelDasar: 'hitungStatistikDasar',
        dataStatistik: 'hitungStatistikLanjut', persentilInput: 'hitungStatistikLanjut', suhuInput: 'konversiSuhu', uangInput: 'konversiUang',
        taskInput: 'addTask', judulDiagram: 'gambarDiagram', labelData: 'gambarDiagram', nilaiData: 'gambarDiagram' };
    Object.keys(enter).forEach(id => {
        const el = $(id);
        if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); window[enter[id]](); } });
    });

    showTasks();
    segarkanCatatan();
    updateStopwatchDisplay();

    renderToolGrid();
    window.addEventListener('hashchange', route);
    route();
});

function toggleAngka2() {
    const op = document.getElementById("operator").value;
    const angka2 = document.getElementById("angka2");
    const wrap = document.getElementById("angka2Wrap") || angka2;
    if (op === "sqrt" || op === "lingkaran" || op === "kubus") {
        wrap.style.display = "none";
        angka2.value = "";
    } else {
        wrap.style.display = "block";
    }
}

const unicodeFractions = {
    '½': 0.5, '¼': 0.25, '¾': 0.75,
    '⅓': 1/3, '⅔': 2/3,
    '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8,
    '⅙': 1/6, '⅚': 5/6,
    '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
    '⅑': 1/9, '⅒': 0.1
};

// Membaca angka dari kolom isian. Format yang dikenali:
//   12   1,5   1.5   .5          bilangan biasa (koma atau titik sebagai desimal)
//   3/4   2 1/2   2 ½   2½       pecahan dan bilangan campuran (pecahan Unicode boleh menempel: 2½)
//   -½   -2 1/2   -3/4           minus di depan berlaku untuk seluruh nilai
// Yang tidak dikenali (mis. "1.000.000", "12abc", "--5") menghasilkan NaN supaya muncul pesan galat,
// bukan angka yang salah diam-diam (sebelumnya "2½" terbaca 2 dan "1.000.000" terbaca 1).
const RE_BULAT_PECAHAN = new RegExp('^(\\d+)\\s*([' + Object.keys(unicodeFractions).join('') + '])$');
const RE_DESIMAL = /^(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;

function parseNumber(val) {
    if (!val) return NaN;
    let s = String(val).trim();
    let tanda = 1;
    if (s[0] === '-' || s[0] === '\u2212') { tanda = -1; s = s.slice(1).trim(); }
    if (!s || s[0] === '-' || s[0] === '\u2212') return NaN;

    let hasil;
    const campur = s.match(RE_BULAT_PECAHAN);
    if (campur) {
        hasil = parseFloat(campur[1]) + unicodeFractions[campur[2]];
    } else if (/\s/.test(s)) {
        const parts = s.split(/\s+/);
        if (parts.length !== 2 || !RE_DESIMAL.test(parts[0])) return NaN;
        const whole = parseFloat(parts[0].replace(',', '.'));
        const frac = parts[1] in unicodeFractions ? unicodeFractions[parts[1]] : parseFraction(parts[1]);
        hasil = whole + frac;
    } else if (s.includes('/')) {
        hasil = parseFraction(s);
    } else if (unicodeFractions[s] !== undefined) {
        hasil = unicodeFractions[s];
    } else if (RE_DESIMAL.test(s)) {
        hasil = parseFloat(s.replace(',', '.'));
    } else {
        return NaN;
    }
    return hasil === 0 ? 0 : tanda * hasil;      // hindari -0
}

// buang noise floating point (0.1+0.2 -> 0.3)
function rapikan(n) {
    return Number.isFinite(n) ? parseFloat(n.toPrecision(12)) : n;
}

function parseFraction(frac) {
    const parts = frac.split('/');
    if (parts.length !== 2 || !RE_DESIMAL.test(parts[0].trim()) || !RE_DESIMAL.test(parts[1].trim())) return NaN;
    const num = parseFloat(parts[0].replace(',', '.'));
    const den = parseFloat(parts[1].replace(',', '.'));
    if (isNaN(num) || isNaN(den) || den === 0) return NaN;
    return num / den;
}

// DIAGRAM
let diagramDrawn = false;
let lastDiagramSpec = null;
let lastDiagramWidth = 0;

const FONT = "'Times New Roman', serif";

function gambarDiagram() {
    let labels = document.getElementById("labelData").value
        .split(',')
        .map(s => s.trim())
        .filter(s => s !== "");
    let values = document.getElementById("nilaiData").value
        .split(',')
        .map(s => parseFloat(s.trim()))
        .filter(x => !isNaN(x));

    if (values.length === 0) {
        alert("Isi label dan nilai dulu!");
        return;
    }
    if (labels.length !== values.length) {
        alert("Jumlah label dan nilai harus sama!");
        return;
    }

    // urutkan data (opsional)
    const urut = document.getElementById("urutData").value;
    if (urut !== "asli") {
        const idx = labels.map((_, i) => i);
        if (urut === "desc") idx.sort((a, b) => values[b] - values[a]);
        else if (urut === "asc") idx.sort((a, b) => values[a] - values[b]);
        else idx.sort((a, b) => labels[a].localeCompare(labels[b], 'id', {numeric: true}));
        labels = idx.map(i => labels[i]);
        values = idx.map(i => values[i]);
    }

    renderDiagram({
        labels, values,
        tipe: document.getElementById("tipeDiagram").value,
        bg: document.getElementById("bgDiagram").value,
        palet: document.getElementById("paletWarna").value,
        judul: document.getElementById("judulDiagram").value || "Diagram"
    });
}

// menggambar dari data yang sudah divalidasi (tidak membaca kolom input lagi)
function renderDiagram(spec) {
    lastDiagramSpec = spec;
    const {labels, values, tipe, bg, judul} = spec;
    const canvas = document.getElementById("canvasDiagram");
    const ctx = canvas.getContext("2d");
    const colors = getColors(spec.palet, values.length);
    const total = values.reduce((a, b) => a + b, 0);
    const mean = total / values.length;

    const wrap = document.getElementById("chartContainer");
    const availW = Math.max(300, (wrap.clientWidth || 340) - 2);
    const theme = {
        bg: bg === "gelap" ? "#1e1e2e" : "#ffffff",
        text: bg === "gelap" ? "#cdd6f4" : "#1e1e2e",
        soft: bg === "gelap" ? "rgba(205,214,244,0.65)" : "rgba(30,30,46,0.65)",
        grid: bg === "gelap" ? "rgba(205,214,244,0.16)" : "rgba(30,30,46,0.12)"
    };

    const isRound = tipe === "pie" || tipe === "donut";
    const layout = isRound ? layoutPie(labels, availW) : layoutBar(labels, values, availW, ctx);

    // tajam di layar HP (devicePixelRatio)
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(layout.w * dpr);
    canvas.height = Math.round(layout.h * dpr);
    canvas.style.width = layout.w + "px";
    canvas.style.height = layout.h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, layout.w, layout.h);

    drawHeader(ctx, layout.w, judul, mean, total, theme);

    if (tipe === "bar") drawBar(ctx, labels, values, colors, total, theme, layout);
    else if (tipe === "line") drawLine(ctx, labels, values, colors, total, theme, layout);
    else drawPie(ctx, labels, values, colors, total, theme, layout, tipe === "donut");

    // deskripsi untuk pembaca layar
    const nama = {bar: "Bar chart", line: "Line chart", pie: "Pie chart", donut: "Donut chart"}[tipe];
    canvas.setAttribute("aria-label", nama + " " + judul + ": " + labels.map((l, i) => l + " " + fmtNum(values[i])).join(", "));

    diagramDrawn = true;
    lastDiagramWidth = document.getElementById("chartContainer").clientWidth;
}

// Gambar ulang HANYA kalau lebar layar berubah (rotasi HP / ubah ukuran jendela).
// Keyboard HP yang muncul/hilang hanya mengubah tinggi, jadi diabaikan.
// Yang digambar ulang adalah data terakhir yang valid, bukan isi kolom yang sedang diketik.
window.addEventListener("resize", () => {
    if (!diagramDrawn || !lastDiagramSpec) return;
    clearTimeout(window.__diagramResize);
    window.__diagramResize = setTimeout(() => {
        const w = document.getElementById("chartContainer").clientWidth;
        if (w && w !== lastDiagramWidth) renderDiagram(lastDiagramSpec);        // w = 0 berarti panel sedang tersembunyi
    }, 200);
});

function isiContohDiagram() {
    document.getElementById("judulDiagram").value = "Penjualan Buah (kg)";
    document.getElementById("labelData").value = "Apel,Jeruk,Mangga,Pisang,Anggur,Melon";
    document.getElementById("nilaiData").value = "24,18,32,15,27,9";
    gambarDiagram();
}

function tampilStatusDiagram(teks, galat) {
    const el = document.getElementById("diagramStatus");
    if (!el) return;
    el.textContent = teks;
    el.style.color = galat ? "#e5484d" : "";
    clearTimeout(window.__diagramStatus);
    window.__diagramStatus = setTimeout(() => { el.textContent = ""; }, 3000);
}

async function salinGambar() {
    if (!diagramDrawn) {
        tampilStatusDiagram("Gambar diagram dulu sebelum disalin.", true);
        return;
    }
    const canvas = document.getElementById("canvasDiagram");
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
        tampilStatusDiagram("Browser ini belum mendukung salin gambar. Pakai Export PNG.", true);
        return;
    }
    try {
        const blob = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error("kosong")), "image/png"));
        await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]);
        tampilStatusDiagram("Gambar disalin ke clipboard.");
    } catch (e) {
        tampilStatusDiagram("Gagal menyalin gambar. Pakai Export PNG.", true);
    }
}

function getColors(palet, n) {
    const palets = {
        catppuccin: ["#89b4fa", "#a6e3a1", "#f9e2af", "#f38ba8", "#cba6f7", "#74c7ec"],
        pastel: ["#FF6B6B", "#4ECDC4", "#FFE66D", "#95E1D3", "#A18CD1", "#FBC4AB"],
        neon: ["#00FF87", "#00D4FF", "#FF00FF", "#FFFF00", "#FF6B00", "#FF007F"],
        monokrom: ["#333333", "#555555", "#777777", "#999999", "#BBBBBB", "#DDDDDD"],

        // === PALET NYENTRIK BARU ===
        cyberpunk: ["#00f5ff", "#ff00ff", "#ff1493", "#00ff88", "#ffff00", "#ff4500"],
        toxico: ["#39ff14", "#7fff00", "#adff2f", "#32cd32", "#00fa9a", "#98fb98"],
        sunset: ["#ff3c41", "#ff7e67", "#ffb347", "#ffdb58", "#ff9966", "#ff5f6d"],
        galaxy: ["#8a2be2", "#4b0082", "#9400d3", "#ff1493", "#00bfff", "#1e90ff"],
        candy: ["#ff69b4", "#ff1493", "#ffc0cb", "#ff00ff", "#ffb6c1", "#ff91af"]
    };
    let arr = palets[palet] || palets.catppuccin;
    return Array.from({length: n}, (_, i) => arr[i % arr.length]);
}

// ---------- helper ----------
function fmtNum(v) {
    return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(2)));
}

function fitText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return t + "…";
}

function hexToRgb(hex) {
    let h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
}

function isLightColor(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
}

function niceScale(max) {
    if (!(max > 0)) return {max: 1, step: 0.25};
    const exp = Math.pow(10, Math.floor(Math.log10(max)));
    const f = max / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    const niceMax = nf * exp;
    return {max: niceMax, step: niceMax / 4};
}

function fillRoundTop(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    if (h <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
}

function drawHeader(ctx, w, judul, mean, total, theme) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = theme.text;
    ctx.font = "bold 17px " + FONT;
    ctx.fillText(fitText(ctx, judul, w - 32), w / 2, 28);
    ctx.fillStyle = theme.soft;
    ctx.font = "12px " + FONT;
    ctx.fillText("Total: " + fmtNum(total) + "  |  Rata-rata: " + mean.toFixed(2), w / 2, 48);
}

// ---------- layout bar & line (sama) ----------
function layoutBar(labels, values, availW, ctx) {
    const n = labels.length;
    // lebar kolom sumbu Y menyesuaikan angka terpanjang (nilai besar tidak terpotong)
    const sc = niceScale(Math.max(...values, 0));
    ctx.font = "11px " + FONT;
    let tickW = 0;
    for (let i = 0; i <= 4; i++) tickW = Math.max(tickW, ctx.measureText(fmtNum(sc.step * i)).width);
    const padL = Math.max(46, Math.ceil(tickW) + 20), padR = 16;
    const slot = n > 40 ? 22 : n > 20 ? 30 : n > 10 ? 44 : 60;
    const innerW = n * slot;
    const w = Math.max(availW, padL + padR + innerW);
    // label dimiringkan kalau slot sempit atau teks panjang
    ctx.font = "12px " + FONT;
    const longest = Math.max(...labels.map(l => ctx.measureText(l).width));
    const rotate = slot < 50 || longest > slot - 8;
    const labelH = rotate ? Math.round(Math.min(90, Math.max(46, longest * 0.72 + 14))) : 28;
    const plotTop = 96;
    // tinggi ikut lebar: data banyak -> canvas melebar DAN meninggi, rasio tetap proporsional
    const plotH = Math.round(Math.max(170, Math.min(460, (w - padL - padR) * 0.5)));
    return {w, h: plotTop + plotH + labelH, padL, padR, slot, innerW, plotTop, plotH, rotate, n,
            offsetX: padL + Math.max(0, (w - padL - padR - innerW) / 2)};
}

// garis bantu + angka sumbu Y; mengembalikan skala dan garis dasar
function drawAxis(ctx, values, theme, L) {
    const sc = niceScale(Math.max(...values, 0));
    const baseY = L.plotTop + L.plotH;
    ctx.font = "11px " + FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= 4; i++) {
        const v = sc.step * i;
        const y = baseY - (v / sc.max) * L.plotH;
        ctx.strokeStyle = i === 0 ? theme.soft : theme.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L.padL - 6, y + 0.5);
        ctx.lineTo(L.w - L.padR, y + 0.5);
        ctx.stroke();
        ctx.fillStyle = theme.soft;
        ctx.fillText(fmtNum(v), L.padL - 10, y);
    }
    return {sc, baseY};
}

function drawCategoryLabel(ctx, text, cx, baseY, theme, L) {
    ctx.fillStyle = theme.text;
    ctx.font = (L.slot < 30 ? "10px " : "12px ") + FONT;
    if (L.rotate) {
        ctx.save();
        ctx.translate(cx + 3, baseY + 12);
        ctx.rotate(-Math.PI / 4);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(fitText(ctx, text, 100), 0, 0);
        ctx.restore();
    } else {
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(fitText(ctx, text, L.slot - 6), cx, baseY + 18);
    }
}

// ---------- BAR ----------
function drawBar(ctx, labels, values, colors, total, theme, L) {
    const {sc, baseY} = drawAxis(ctx, values, theme, L);
    const barW = Math.min(L.slot * 0.64, 46);
    const showValue = L.slot >= 30;
    const showPercent = L.slot >= 54;

    values.forEach((v, i) => {
        const h = sc.max > 0 ? (Math.max(v, 0) / sc.max) * L.plotH : 0;
        const x = L.offsetX + i * L.slot + (L.slot - barW) / 2;
        const cx = x + barW / 2;

        ctx.fillStyle = colors[i];
        fillRoundTop(ctx, x, baseY - h, barW, h, 5);

        if (showValue) {
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = theme.text;
            ctx.font = "bold 11px " + FONT;
            ctx.fillText(fmtNum(v), cx, baseY - h - (showPercent ? 17 : 6));
            if (showPercent) {
                const persen = total > 0 ? (Math.max(v, 0) / total * 100).toFixed(1) : "0.0";
                ctx.fillStyle = theme.soft;
                ctx.font = "10px " + FONT;
                ctx.fillText(persen + "%", cx, baseY - h - 5);
            }
        }
        drawCategoryLabel(ctx, labels[i], cx, baseY, theme, L);
    });
}

// ---------- LINE ----------
function drawLine(ctx, labels, values, colors, total, theme, L) {
    const {sc, baseY} = drawAxis(ctx, values, theme, L);
    const pts = values.map((v, i) => ({
        x: L.offsetX + i * L.slot + L.slot / 2,
        y: baseY - (sc.max > 0 ? (Math.max(v, 0) / sc.max) * L.plotH : 0)
    }));
    const main = colors[0];
    const [r, g, b] = hexToRgb(main);

    // area di bawah garis
    const grad = ctx.createLinearGradient(0, L.plotTop, 0, baseY);
    grad.addColorStop(0, "rgba(" + r + "," + g + "," + b + ",0.35)");
    grad.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, baseY);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, baseY);
    ctx.closePath();
    ctx.fill();

    // garis
    ctx.strokeStyle = main;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();

    // titik + nilai
    const rad = L.slot >= 30 ? 4 : 2.5;
    const showValue = L.slot >= 30;
    pts.forEach((p, i) => {
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.bg;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (showValue) {
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = theme.text;
            ctx.font = "bold 11px " + FONT;
            ctx.fillText(fmtNum(values[i]), p.x, p.y - 10);
        }
        drawCategoryLabel(ctx, labels[i], p.x, baseY, theme, L);
    });
}

// ---------- PIE & DONUT ----------
function layoutPie(labels, availW) {
    const w = availW;
    const r = Math.max(70, Math.min(110, (w - 40) / 2));
    const cols = Math.max(1, Math.floor((w - 24) / 170));
    const rows = Math.ceil(labels.length / cols);
    const cy = 66 + r + 6;
    const legendTop = cy + r + 24;
    return {w, h: legendTop + rows * 24 + 14, r, cols, rows, cy, legendTop};
}

function drawPie(ctx, labels, values, colors, total, theme, L, donut) {
    const cx = L.w / 2;
    const inner = donut ? L.r * 0.56 : 0;
    let start = -Math.PI / 2;

    values.forEach((v, i) => {
        const angle = total > 0 ? (Math.max(v, 0) / total) * Math.PI * 2 : 0;
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        if (donut) {
            ctx.arc(cx, L.cy, L.r, start, start + angle);
            ctx.arc(cx, L.cy, inner, start + angle, start, true);
        } else {
            ctx.moveTo(cx, L.cy);
            ctx.arc(cx, L.cy, L.r, start, start + angle);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = theme.bg;
        ctx.lineWidth = 2;
        ctx.stroke();

        // persen di dalam irisan (hanya kalau cukup lebar)
        const pct = total > 0 ? v / total * 100 : 0;
        if (pct >= (donut ? 7 : 6)) {
            const mid = start + angle / 2;
            const rr = donut ? (L.r + inner) / 2 : L.r * 0.65;
            ctx.fillStyle = isLightColor(colors[i]) ? "#111" : "#fff";
            ctx.font = "bold 12px " + FONT;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(pct.toFixed(1) + "%", cx + Math.cos(mid) * rr, L.cy + Math.sin(mid) * rr);
        }
        start += angle;
    });

    // total di tengah donut
    if (donut) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = theme.soft;
        ctx.font = "12px " + FONT;
        ctx.fillText("Total", cx, L.cy - 12);
        ctx.fillStyle = theme.text;
        ctx.font = "bold 18px " + FONT;
        ctx.fillText(fitText(ctx, fmtNum(total), inner * 1.8), cx, L.cy + 9);
    }

    // legenda selalu di bawah, rapi per kolom
    const colW = (L.w - 24) / L.cols;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    labels.forEach((label, i) => {
        const row = Math.floor(i / L.cols);
        const col = i % L.cols;
        const x = 12 + col * colW;
        const y = L.legendTop + row * 24;
        const persen = total > 0 ? (values[i] / total * 100).toFixed(1) : "0.0";

        ctx.fillStyle = colors[i];
        ctx.fillRect(x, y - 6, 12, 12);
        ctx.fillStyle = theme.text;
        ctx.font = "12px " + FONT;
        ctx.fillText(fitText(ctx, label + ": " + fmtNum(values[i]) + " (" + persen + "%)", colW - 24), x + 18, y);
    });
}

// STATISTIK DASAR
// Ukuran sebaran data. Dua langkah (hitung rata-rata dulu, baru selisihnya) supaya tetap akurat untuk angka besar:
// mis. 1000000004, 1000000007, ... tidak kehilangan ketelitian seperti rumus "rata-rata kuadrat - kuadrat rata-rata".
function hitungSebaran(values) {
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    let ss = 0, min = values[0], max = values[0];
    for (const v of values) {
        const d = v - mean;
        ss += d * d;
        if (v < min) min = v;
        if (v > max) max = v;
    }
    const varPop = ss / n;
    const varSampel = n > 1 ? ss / (n - 1) : NaN;       // varians sampel butuh minimal 2 data
    return {
        n, mean, min, max, rentang: max - min, ss, varPop, varSampel,
        sdPop: Math.sqrt(varPop), sdSampel: n > 1 ? Math.sqrt(varSampel) : NaN
    };
}

// angka bersih untuk ditampilkan: 6 angka penting, tanpa nol di belakang
const fmtSebaran = x => (Number.isNaN(x) ? '—' : String(Number(x.toPrecision(6))));

function hitungStatistikDasar() {
    const dataInput = document.getElementById("dataDasar").value.trim();
    const labelInput = document.getElementById("labelDasar").value.trim();
    const hasil = document.getElementById("hasilStatistikDasar");

    if (!dataInput) {
        hasil.innerText = "Masukkan data!";
        hasil.classList.add("error");
        hasil.style.display = "block";
        return;
    }

    const mentah = dataInput.split(',').map(s => s.trim()).filter(s => s !== '');
    const diurai = mentah.map(s => parseNumber(s));
    const values = diurai.filter(x => !isNaN(x));
    const diabaikan = mentah.filter((s, i) => isNaN(diurai[i]));
    if (values.length === 0) {
        hasil.innerText = "Data tidak valid! Pakai angka dipisah koma, contoh: 1,2,3";
        hasil.classList.add("error");
        hasil.style.display = "block";
        return;
    }
    const labels = labelInput? labelInput.split(',').map(s => s.trim()) : [];
    const sorted = [...values].sort((a, b) => a - b);
    const total = values.reduce((a, b) => a + b, 0);
    const mean = total / values.length;
    const median = sorted.length % 2 === 0
  ? (sorted[sorted.length/2 - 1] + sorted[sorted.length/2]) / 2
      : sorted[Math.floor(sorted.length/2)];

    const freq = {};
    values.forEach(v => freq[v] = (freq[v] || 0) + 1);
    const maxFreq = Math.max(...Object.values(freq));
    const modus = Object.keys(freq).filter(k => freq[k] === maxFreq).join(", ");

    const sb = hitungSebaran(values);
    let langkah = `JALAN PENYELESAIAN STATISTIK DASAR:\n`;
    if (diabaikan.length > 0) {
        const contoh = diabaikan.slice(0, 5).join(", ") + (diabaikan.length > 5 ? ", …" : "");
        langkah += `⚠ ${diabaikan.length} isian diabaikan karena bukan angka: ${contoh}\n`;
    }
    langkah += `Data: ${values.join(", ")}\n`;
    langkah += `Total: ${total}\nMean: ${mean.toFixed(2)}\nMedian: ${median}\nModus: ${modus}\n`;
    langkah += `Jumlah data (n): ${sb.n}\nMin: ${fmtSebaran(sb.min)} | Maks: ${fmtSebaran(sb.max)} | Rentang: ${fmtSebaran(sb.rentang)}\n\n`;
    langkah += `SEBARAN DATA:\n`;
    langkah += `Σ(x − mean)² = ${fmtSebaran(sb.ss)}\n`;
    langkah += `Varians populasi (σ²) = ${fmtSebaran(sb.ss)} / ${sb.n} = ${fmtSebaran(sb.varPop)}\n`;
    langkah += sb.n > 1
        ? `Varians sampel (s²) = ${fmtSebaran(sb.ss)} / ${sb.n - 1} = ${fmtSebaran(sb.varSampel)}\n`
        : `Varians sampel (s²) = — (butuh minimal 2 data)\n`;
    langkah += `Simpangan baku populasi (σ) = ${fmtSebaran(sb.sdPop)}\n`;
    langkah += sb.n > 1
        ? `Simpangan baku sampel (s) = ${fmtSebaran(sb.sdSampel)}\n\n`
        : `Simpangan baku sampel (s) = — (butuh minimal 2 data)\n\n`;
    langkah += `PERSENTASE:\n`;
    values.forEach((v, i) => {
        let persen = total > 0? (v / total * 100).toFixed(1) : 0;
        let label = labels[i] || `Data ${i+1}`;
        langkah += `${label}: ${persen}%\n`;
    });

    hasil.style.display = "block";
    hasil.classList.remove("error");
    hasil.innerText = langkah;
}

// STATISTIK LANJUT
function persentil(sorted, p) {
    if (sorted.length === 0) return 0;
    if (sorted.length === 1) return sorted[0];
    const pos = (p / 100) * (sorted.length - 1);
    const bawah = Math.floor(pos);
    const atas = Math.ceil(pos);
    const fraksi = pos - bawah;
    if (bawah === atas) return sorted[bawah];
    return sorted[bawah] + fraksi * (sorted[atas] - sorted[bawah]);
}

function hitungStatistikLanjut() {
    const dataInput = document.getElementById("dataStatistik").value.trim();
    const persentilInput = document.getElementById("persentilInput").value.trim();
    const hasil = document.getElementById("hasilStatistikLanjut");
    const langkahDiv = document.getElementById("langkahStatistik");

    if (!dataInput) {
        hasil.innerText = "Masukkan data!";
        hasil.classList.add("error");
        hasil.style.display = "block";
        langkahDiv.style.display = "none";
        return;
    }

    const values = dataInput.split(',').map(s => parseFloat(s.trim())).filter(x =>!isNaN(x));
    if (values.length === 0) {
        hasil.innerText = "Data tidak valid! Pakai angka dipisah koma, contoh: 1,2,3";
        hasil.classList.add("error");
        hasil.style.display = "block";
        langkahDiv.style.display = "none";
        return;
    }
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    const q1 = persentil(sorted, 25);
    const q2 = persentil(sorted, 50);
    const q3 = persentil(sorted, 75);
    const iqr = q3 - q1;
    const batasBawah = q1 - 1.5 * iqr;
    const batasAtas = q3 + 1.5 * iqr;
    const outlier = sorted.filter(x => x < batasBawah || x > batasAtas);

    // satu baris per <br> (tanpa baris baru tambahan, supaya tidak muncul jarak ganda di kotak hasil)
    hasil.innerHTML = `<b>Hasil:</b><br>Q1: ${q1.toFixed(2)}<br>Q2/Median: ${q2.toFixed(2)}<br>Q3: ${q3.toFixed(2)}<br>` +
        `IQR: ${iqr.toFixed(2)}<br>Outlier: ${outlier.length > 0? outlier.join(", ") : "Tidak ada"}`;
    hasil.style.display = "block";
    hasil.classList.remove("error");

    let langkah = `<h4>📝 Langkah Penyelesaian:</h4>`;
    langkah += `<b>1. Data terurut:</b> ${sorted.join(", ")}<br><br>`;
    langkah += `<b>2. Q1, Q2, Q3:</b><br>`;
    langkah += `Posisi Q1 = 25% dari ${n-1} = ${(0.25*(n-1)).toFixed(2)} → Q1 = ${q1.toFixed(2)}<br>`;
    langkah += `Posisi Q2 = 50% dari ${n-1} = ${(0.5*(n-1)).toFixed(2)} → Q2 = ${q2.toFixed(2)}<br>`;
    langkah += `Posisi Q3 = 75% dari ${n-1} = ${(0.75*(n-1)).toFixed(2)} → Q3 = ${q3.toFixed(2)}<br><br>`;
    langkah += `<b>3. IQR = Q3 - Q1 = ${q3.toFixed(2)} - ${q1.toFixed(2)} = ${iqr.toFixed(2)}</b><br>`;
    langkah += `<b>4. Batas outlier:</b><br>`;
    langkah += `Bawah = Q1 - 1.5×IQR = ${batasBawah.toFixed(2)}<br>`;
    langkah += `Atas = Q3 + 1.5×IQR = ${batasAtas.toFixed(2)}<br>`;
    langkah += `Outlier: ${outlier.length > 0? outlier.join(", ") : "Tidak ada"}<br><br>`;

    if (persentilInput) {
        const persentilMau = persentilInput.split(',').map(s => parseFloat(s.trim())).filter(x =>!isNaN(x) && x >= 0 && x <= 100);
        langkah += `<b>5. Persentil Custom:</b><br>`;
        persentilMau.forEach(p => {
            const val = persentil(sorted, p);
            const pos = (p/100)*(n-1);
            langkah += `P${p}: posisi ${pos.toFixed(2)} → ${val.toFixed(2)}<br>`;
        });
    }

    langkahDiv.innerHTML = langkah;
    langkahDiv.style.display = "block";
}

// KALKULATOR
function hitung() {
    let angka1 = document.getElementById("angka1").value.trim();
    let angka2 = document.getElementById("angka2").value.trim();
    let operator = document.getElementById("operator").value;
    let hasil = document.getElementById("hasil");
    hasil.style.display = "block";
    hasil.classList.remove("error");

    if (!angka1) {
        hasil.innerText = "Masukkan angka pertama!";
        hasil.classList.add("error");
        return;
    }

    angka1 = parseNumber(angka1);
    angka2 = parseNumber(angka2);

    if (isNaN(angka1) || (operator!== "sqrt" && operator!== "lingkaran" && operator!== "kubus" && isNaN(angka2))) {
        hasil.innerText = "Input tidak valid!";
        hasil.classList.add("error");
        return;
    }

    let result, display;
    switch (operator) {
        case "+": result = rapikan(angka1 + angka2); display = `${angka1} + ${angka2} = ${result}`; break;
        case "-": result = rapikan(angka1 - angka2); display = `${angka1} - ${angka2} = ${result}`; break;
        case "*": result = rapikan(angka1 * angka2); display = `${angka1} × ${angka2} = ${result}`; break;
        case "/":
            if (angka2 === 0) { hasil.innerText = "Tidak bisa bagi 0!"; hasil.classList.add("error"); return; }
            result = rapikan(angka1 / angka2); display = `${angka1} ÷ ${angka2} = ${result}`; break;
        case "**": result = rapikan(Math.pow(angka1, angka2)); display = `${angka1}^${angka2} = ${result}`; break;
        case "sqrt":
            if (angka1 < 0) { hasil.innerText = "Tidak bisa akar bilangan negatif!"; hasil.classList.add("error"); return; }
            result = rapikan(Math.sqrt(angka1)); display = `√${angka1} = ${result}`; break;
        case "lingkaran":
            let luas = Math.PI * angka1 * angka1;
            let keliling = 2 * Math.PI * angka1;
            display = `Lingkaran r=${angka1}\nLuas: ${luas.toFixed(2)}\nKeliling: ${keliling.toFixed(2)}`;
            break;
        case "kubus":
            let volume = Math.pow(angka1, 3);
            let luasPermukaan = 6 * angka1 * angka1;
            display = `Kubus s=${angka1}\nVolume: ${volume}\nLuas Permukaan: ${luasPermukaan}`;
            break;
    }

    hasil.innerText = display;

    historyList = bacaDaftar('calcHistory');
    historyList.push(display);
    if (historyList.length > 50) historyList.shift();
    localStorage.setItem('calcHistory', JSON.stringify(historyList));
}

function tampilHistory() {
    let historyDiv = document.getElementById("history");
    historyDiv.style.display = "block";
    if (historyList.length === 0) {
        historyDiv.innerHTML = "<div>Tidak ada history</div>";
        return;
    }
    historyDiv.innerHTML = historyList.map(h => `<div class="list-item">${escapeHTML(h)}</div>`).join("");
}

function clearHistory() {
    historyList = [];
    localStorage.removeItem('calcHistory');
    document.getElementById("history").innerHTML = "<div>History dihapus</div>";
}

// ==========================================================================
// TO-DO: tenggat, prioritas, pengingat
// Pengingat: (1) notifikasi saat Toolkit sedang terbuka, (2) berkas kalender (.ics) untuk alarm yang
// tepat waktu di aplikasi Kalender HP. Browser tidak bisa menjadwalkan notifikasi saat aplikasi tertutup
// tanpa server, jadi hal itu sengaja tidak dijanjikan.
// Bentuk tugas: { id, text, done, due?: 'YYYY-MM-DD' | 'YYYY-MM-DDTHH:MM', prio?, ingat?: menit sebelum }
// Tugas lama (hanya text & done) tetap berfungsi.
// ==========================================================================
const PRIO_LIST = ['tinggi', 'sedang', 'rendah'];
const PRIO_LABEL = { tinggi: 'Tinggi', sedang: 'Sedang', rendah: 'Rendah' };
const INGAT_OPSI = [0, 15, 60, 1440];
const INGAT_LABEL = { 0: 'Saat tenggat', 15: '15 menit sebelum', 60: '1 jam sebelum', 1440: '1 hari sebelum' };
const JAM_DEFAULT = 8;                      // tugas tanpa jam: pengingat & kalender pukul 08.00, terlambat setelah hari itu berakhir
const MAKS_TUGAS = 2000, MAKS_TEKS_TUGAS = 500;
const RE_DUE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/;
const idTugas = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hariKe = ms => { const d = new Date(ms); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
let tugasUrut = 'tenggat', tugasFilter = 'semua', tugasEdit = null;

// 'YYYY-MM-DD[THH:MM]' (waktu lokal) -> { ms, adaJam, batas } atau null kalau tidak sah (mis. 31 Februari)
function uraiDue(due) {
    const m = RE_DUE.exec(String(due || ''));
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3], adaJam = m[4] !== undefined, h = adaJam ? +m[4] : JAM_DEFAULT, mi = adaJam ? +m[5] : 0;
    if (h > 23 || mi > 59) return null;
    const tgl = new Date(y, mo - 1, d, h, mi, 0, 0);
    if (tgl.getFullYear() !== y || tgl.getMonth() !== mo - 1 || tgl.getDate() !== d) return null;
    return { ms: tgl.getTime(), adaJam, batas: adaJam ? tgl.getTime() : new Date(y, mo - 1, d, 23, 59, 59, 999).getTime() };
}

function bersihTugas(t) {
    const o = { id: (typeof t.id === 'string' && /^[\w-]{1,40}$/.test(t.id)) ? t.id : '', text: t.text, done: t.done === true };
    if (typeof t.due === 'string' && uraiDue(t.due)) o.due = t.due;
    if (PRIO_LIST.includes(t.prio)) o.prio = t.prio;
    if (INGAT_OPSI.includes(t.ingat) && o.due) o.ingat = t.ingat;
    return o;
}

// membaca tugas dari penyimpanan; tugas lama diberi id tetap (dibutuhkan untuk kalender & pengurutan)
function muatTugas() {
    const lihat = new Set(), out = [];
    let berubah = false;
    bacaDaftar('tasks').forEach(t => {
        if (!t || typeof t.text !== 'string') { berubah = true; return; }
        const b = bersihTugas(t);
        if (!b.id || lihat.has(b.id)) { b.id = idTugas(); berubah = true; }
        lihat.add(b.id);
        out.push(b);
    });
    if (berubah) { try { localStorage.setItem('tasks', JSON.stringify(out)); } catch (e) { /* abaikan */ } }
    return out;
}
function saveTasks() { try { localStorage.setItem('tasks', JSON.stringify(tasks)); } catch (e) { tugasPesan('Penyimpanan penuh atau diblokir: perubahan terakhir mungkin belum tersimpan.'); } }
function tugasPesan(teks) { const el = $('tugasPesan'); if (el) el.textContent = teks || ''; }

// status: selesai | tanpa | terlambat | hariini | besok | nanti
function statusTugas(t, now) {
    if (t.done) return 'selesai';
    const u = uraiDue(t.due);
    if (!u) return 'tanpa';
    if (now > u.batas) return 'terlambat';
    const selisih = hariKe(u.ms) - hariKe(now);
    return selisih <= 0 ? 'hariini' : selisih === 1 ? 'besok' : 'nanti';
}
const jamTeks = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); };
function tglPendek(ms, now) {
    const o = { day: 'numeric', month: 'short' };
    if (new Date(ms).getFullYear() !== new Date(now).getFullYear()) o.year = 'numeric';
    return new Date(ms).toLocaleDateString('id-ID', o);
}
function labelTenggat(t, now) {
    const u = uraiDue(t.due);
    if (!u) return '';
    const jam = u.adaJam ? ' ' + jamTeks(u.ms) : '';
    if (t.done) return tglPendek(u.ms, now) + jam;
    const st = statusTugas(t, now), lewat = hariKe(now) - hariKe(u.ms);
    if (st === 'terlambat') return lewat >= 1 ? 'Terlambat ' + lewat + ' hari' : 'Terlambat' + jam;
    if (st === 'hariini') return 'Hari ini' + jam;
    if (st === 'besok') return 'Besok' + jam;
    return tglPendek(u.ms, now) + jam;
}
const hitungTerlambat = now => tasks.filter(t => statusTugas(t, now) === 'terlambat').length;

const opsiPrio = pilih => '<option value="">Tanpa</option>' + PRIO_LIST.map(p => '<option value="' + p + '"' + (p === pilih ? ' selected' : '') + '>' + PRIO_LABEL[p] + '</option>').join('');
const opsiIngat = pilih => INGAT_OPSI.map(m => '<option value="' + m + '"' + (m === (pilih || 0) ? ' selected' : '') + '>' + INGAT_LABEL[m] + '</option>').join('');

// ----- tampilan -----
function tugasTerurut(now) {
    let daftar = tasks.map((t, idx) => ({ t, idx, st: statusTugas(t, now) }));
    if (tugasFilter === 'belum') daftar = daftar.filter(x => !x.t.done);
    else if (tugasFilter === 'hariini') daftar = daftar.filter(x => x.st === 'hariini');
    else if (tugasFilter === 'terlambat') daftar = daftar.filter(x => x.st === 'terlambat');
    else if (tugasFilter === 'selesai') daftar = daftar.filter(x => x.t.done);
    const prio = t => { const i = PRIO_LIST.indexOf(t.prio); return i < 0 ? 3 : i; };
    const due = t => { const u = uraiDue(t.due); return u ? u.ms : Infinity; };
    daftar.sort((a, b) => (a.t.done - b.t.done) || (
        tugasUrut === 'prioritas' ? (prio(a.t) - prio(b.t)) || (due(a.t) - due(b.t))
        : tugasUrut === 'terbaru' ? (b.idx - a.idx)
        : (due(a.t) - due(b.t)) || (prio(a.t) - prio(b.t))) || (a.idx - b.idx));
    return daftar;
}

function showTasks() {
    const list = document.getElementById('taskList');
    if (!list) return;
    const now = Date.now();
    const daftar = tugasTerurut(now);
    list.innerHTML = daftar.length === 0 ? '' : daftar.map(({ t, st }) => {
        const id = escapeHTML(t.id);
        if (t.id === tugasEdit) {
            const u = uraiDue(t.due), tgl = u ? t.due.slice(0, 10) : '', jam = u && u.adaJam ? t.due.slice(11, 16) : '';
            return '<li class="tugas-edit" data-id="' + id + '"><label class="lbl" for="eTeks">Tugas</label>' +
                '<input type="text" id="eTeks" maxlength="' + MAKS_TEKS_TUGAS + '" value="' + escapeHTML(t.text) + '" autocomplete="off">' +
                '<div class="opsi-grid"><div><label class="lbl" for="eTgl">Tanggal tenggat</label><input type="date" id="eTgl" value="' + tgl + '"></div>' +
                '<div><label class="lbl" for="eJam">Jam (opsional)</label><input type="time" id="eJam" value="' + jam + '"></div>' +
                '<div><label class="lbl" for="ePrio">Prioritas</label><select id="ePrio">' + opsiPrio(t.prio) + '</select></div>' +
                '<div><label class="lbl" for="eIngat">Ingatkan</label><select id="eIngat">' + opsiIngat(t.ingat) + '</select></div></div>' +
                '<div class="two"><button type="button" class="btn-accent" onclick="simpanEditTugas(\'' + id + '\')">Simpan</button>' +
                '<button type="button" class="btn-soft" onclick="batalEditTugas()">Batal</button></div>' +
                '<div id="tugasPesanEdit" class="task-info galat-teks" role="status"></div></li>';
        }
        const meta = (t.due ? '<span class="lencana ' + st + '">' + escapeHTML(labelTenggat(t, now)) + '</span>' : '') +
            (t.prio ? '<span class="lencana p-' + t.prio + '">' + PRIO_LABEL[t.prio] + '</span>' : '');
        return '<li class="' + (t.done ? 'done' : '') + '" data-id="' + id + '">' +
            '<input type="checkbox" ' + (t.done ? 'checked' : '') + ' onchange="toggleTask(\'' + id + '\')" aria-label="Tandai selesai">' +
            '<div class="tugas-isi"><span class="tugas-teks" onclick="toggleTask(\'' + id + '\')">' + escapeHTML(t.text) + '</span>' +
            (meta ? '<span class="tugas-meta">' + meta + '</span>' : '') +
            '<span class="tugas-aksi"><button type="button" onclick="editTugas(\'' + id + '\')" aria-label="Ubah tugas, tenggat, atau prioritas">✏️</button>' +
            (t.due && !t.done ? '<button type="button" onclick="tugasKeKalender(\'' + id + '\')" aria-label="Tambahkan ke kalender">📆</button>' : '') +
            '<button type="button" class="hapus" onclick="deleteTask(\'' + id + '\')" aria-label="Hapus tugas">✕</button></span></div></li>';
    }).join('');
    if (daftar.length === 0 && tasks.length > 0) list.innerHTML = '<li class="tugas-kosong">Tidak ada tugas pada tampilan ini.</li>';
    const info = document.getElementById('taskInfo');
    if (info) {
        const selesai = tasks.filter(t => t.done).length, telat = hitungTerlambat(now);
        info.textContent = tasks.length === 0 ? 'Belum ada tugas.' : `${tasks.length} tugas · ${selesai} selesai` + (telat ? ` · ${telat} terlambat` : '');
    }
}

function ubahTampilanTugas() {
    tugasUrut = $('taskUrut').value; tugasFilter = $('taskFilter').value;
    try { localStorage.setItem('tugas_tampilan', JSON.stringify({ urut: tugasUrut, filter: tugasFilter })); } catch (e) { /* abaikan */ }
    showTasks();
}
function muatTampilanTugas() {
    try {
        const v = JSON.parse(localStorage.getItem('tugas_tampilan'));
        if (v && ['tenggat', 'prioritas', 'terbaru'].includes(v.urut)) tugasUrut = v.urut;
        if (v && ['semua', 'belum', 'hariini', 'terlambat', 'selesai'].includes(v.filter)) tugasFilter = v.filter;
    } catch (e) { /* abaikan */ }
    if ($('taskUrut')) { $('taskUrut').value = tugasUrut; $('taskFilter').value = tugasFilter; }
}

function ringkasOpsiTugas() {
    const tgl = $('taskTgl').value, jam = $('taskJam').value, prio = $('taskPrio').value, bagian = [];
    if (tgl) { const u = uraiDue(tgl + (jam ? 'T' + jam : '')); if (u) bagian.push('Tenggat ' + tglPendek(u.ms, Date.now()) + (u.adaJam ? ' ' + jamTeks(u.ms) : '')); }
    if (prio) bagian.push(PRIO_LABEL[prio]);
    $('opsiTugasRingkas').textContent = '⚙️ ' + (bagian.length ? bagian.join(' · ') : 'Tenggat, prioritas & pengingat');
}

// membaca & memeriksa isian tenggat/prioritas/ingat; mengembalikan {due, prio, ingat} atau {galat}
function bacaOpsiTugas(tgl, jam, prio, ingat) {
    const o = {};
    if (jam && !tgl) return { galat: 'Isi tanggal tenggat dulu kalau ingin memakai jam.' };
    if (tgl) {
        o.due = tgl + (jam ? 'T' + jam : '');
        if (!uraiDue(o.due)) return { galat: 'Tanggal atau jam tenggat tidak valid.' };
    }
    if (prio) o.prio = prio;
    if (o.due && Number(ingat) > 0) o.ingat = Number(ingat);
    return o;
}

function addTask() {
    const input = document.getElementById('taskInput');
    if (!input) return;
    const text = input.value.trim();
    if (text === '') return;
    if (text.length > MAKS_TEKS_TUGAS) { tugasPesan('Tugas terlalu panjang (maksimal ' + MAKS_TEKS_TUGAS + ' karakter).'); return; }
    if (tasks.length >= MAKS_TUGAS) { tugasPesan('Batas ' + MAKS_TUGAS + ' tugas tercapai. Hapus beberapa tugas dulu.'); return; }
    const opsi = bacaOpsiTugas($('taskTgl').value, $('taskJam').value, $('taskPrio').value, $('taskIngat').value);
    if (opsi.galat) { tugasPesan(opsi.galat); $('opsiTugas').open = true; return; }
    tasks.push(Object.assign({ id: idTugas(), text, done: false }, opsi));
    input.value = '';
    ['taskTgl', 'taskJam', 'taskPrio'].forEach(id => { $(id).value = ''; });
    $('taskIngat').value = '0';
    ringkasOpsiTugas();
    tugasPesan('');
    saveTasks();
    showTasks();
    cekTenggat();
}

const cariTugas = id => tasks.find(t => t.id === id);
function toggleTask(id) { const t = cariTugas(id); if (!t) return; t.done = !t.done; saveTasks(); showTasks(); }
function deleteTask(id) {
    const i = tasks.findIndex(t => t.id === id);
    if (i < 0) return;
    tasks.splice(i, 1);
    if (tugasEdit === id) tugasEdit = null;
    saveTasks(); showTasks();
}
function editTugas(id) { tugasEdit = id; showTasks(); const e = $('eTeks'); if (e) e.focus(); }
function batalEditTugas() { tugasEdit = null; showTasks(); }
function simpanEditTugas(id) {
    const t = cariTugas(id);
    if (!t) return;
    const text = $('eTeks').value.trim();
    const salah = m => { $('tugasPesanEdit').textContent = m; };
    if (!text) return salah('Tugas tidak boleh kosong.');
    if (text.length > MAKS_TEKS_TUGAS) return salah('Tugas terlalu panjang (maksimal ' + MAKS_TEKS_TUGAS + ' karakter).');
    const opsi = bacaOpsiTugas($('eTgl').value, $('eJam').value, $('ePrio').value, $('eIngat').value);
    if (opsi.galat) return salah(opsi.galat);
    t.text = text;
    delete t.due; delete t.prio; delete t.ingat;
    Object.assign(t, opsi);
    tugasEdit = null;
    saveTasks(); showTasks(); cekTenggat();
}

// ----- kalender (.ics) -----
const icsEscape = x => String(x).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function icsLipat(baris) {                          // RFC 5545: maks 75 oktet per baris; sambungan diawali spasi; jangan memotong karakter
    const enc = new TextEncoder();
    if (enc.encode(baris).length <= 75) return baris;
    const out = []; let cur = '', len = 0;
    for (const ch of baris) {
        const b = enc.encode(ch).length;
        if (len + b > 75) { out.push(cur); cur = ' '; len = 1; }
        cur += ch; len += b;
    }
    out.push(cur);
    return out.join('\r\n');
}
const icsUtc = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
function buatIcs(t, sekarang) {
    const u = uraiDue(t.due);
    if (!u) return null;
    const mulai = u.ms, akhir = u.ms + 30 * 60000, ingat = INGAT_OPSI.includes(t.ingat) ? t.ingat : 0;
    const desk = ['Dari Toolkit' + (t.prio ? ' · Prioritas ' + PRIO_LABEL[t.prio] : '')];
    const baris = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toolkit//Tugas//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT', 'UID:' + t.id + '@toolkit', 'DTSTAMP:' + icsUtc(sekarang), 'DTSTART:' + icsUtc(mulai), 'DTEND:' + icsUtc(akhir),
        'SUMMARY:' + icsEscape(t.text), 'DESCRIPTION:' + icsEscape(desk.join('\n'))
    ];
    if (t.prio) baris.push('PRIORITY:' + { tinggi: 1, sedang: 5, rendah: 9 }[t.prio]);
    baris.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(t.text), 'TRIGGER:' + (ingat > 0 ? '-PT' + ingat + 'M' : 'PT0S'), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
    return baris.map(icsLipat).join('\r\n') + '\r\n';
}
function tugasKeKalender(id) {
    const t = cariTugas(id);
    if (!t) return;
    const isi = buatIcs(t, Date.now());
    if (!isi) { tugasPesan('Tenggat tugas ini tidak valid, jadi tidak bisa dibuat pengingat kalender.'); return; }
    const slug = t.text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'pengingat';
    const url = URL.createObjectURL(new Blob([isi], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'tugas-' + slug + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    tugasPesan('Berkas pengingat diunduh (tugas-' + slug + '.ics). Buka berkas itu dari Unduhan agar masuk ke aplikasi Kalender HP-mu.');
}

// ----- notifikasi saat aplikasi terbuka -----
const KUNCI_NOTIF = 'tugas_notif';          // { kunci: waktu } tugas yang sudah diberi tahu (tidak ikut cadangan)
function bacaNotifSudah() { try { const v = JSON.parse(localStorage.getItem(KUNCI_NOTIF)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
const kunciNotif = t => t.id + '|' + t.due + '|' + (t.ingat || 0);     // ganti tenggat/ingat -> kunci baru -> boleh diberi tahu lagi
function waktuNotif(t) { const u = uraiDue(t.due); return u ? u.ms - (INGAT_OPSI.includes(t.ingat) ? t.ingat : 0) * 60000 : null; }

function statusNotif() {
    if (!('Notification' in window)) return 'tak-didukung';
    return Notification.permission;       // default | granted | denied
}
function perbaruiStatusNotif() {
    const el = $('notifStatus'), tb = $('notifTombol');
    if (!el || !tb) return;
    const st = statusNotif();
    el.textContent = st === 'granted' ? '🔔 Notifikasi aktif (muncul saat Toolkit terbuka)' :
        st === 'denied' ? '🔕 Notifikasi diblokir. Izinkan lewat pengaturan situs di browser.' :
        st === 'tak-didukung' ? '🔕 Browser ini tidak mendukung notifikasi.' : '🔔 Notifikasi belum diaktifkan';
    tb.classList.toggle('hidden', st === 'denied' || st === 'tak-didukung');
    tb.textContent = st === 'granted' ? 'Coba' : 'Aktifkan';
}
async function tampilkanNotifikasi(judul, isi, tag) {
    if (statusNotif() !== 'granted') return false;
    const opsi = { body: isi, tag, icon: 'icon-192.png', badge: 'favicon-48.png', data: { url: 'index.html#tools/catatanTodo' } };
    try {
        const reg = ('serviceWorker' in navigator) ? await navigator.serviceWorker.getRegistration() : null;
        if (reg) { await reg.showNotification(judul, opsi); return true; }
    } catch (e) { /* coba cara lain */ }
    try { new Notification(judul, opsi); return true; } catch (e) { return false; }
}
async function aktifkanNotif() {
    if (statusNotif() === 'default') { try { await Notification.requestPermission(); } catch (e) { /* abaikan */ } }
    perbaruiStatusNotif();
    if (statusNotif() === 'granted') await tampilkanNotifikasi('Notifikasi Toolkit aktif', 'Pengingat tugas akan muncul di sini saat Toolkit terbuka.', 'toolkit-uji');
}
function tutupBannerTugas() { const el = $('tugasBanner'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; } }
function bukaTugasDariBanner() { tutupBannerTugas(); openTool('catatanTodo'); }
function tampilBannerTugas(daftar) {
    const el = $('tugasBanner');
    if (!el) return;
    const n = daftar.length;
    el.innerHTML = '<span>⏰ <b>' + (n === 1 ? 'Tugas jatuh tempo' : n + ' tugas jatuh tempo') + ':</b> ' +
        daftar.slice(0, 3).map(t => escapeHTML(t.text)).join(', ') + (n > 3 ? ' …' : '') + '</span>' +
        '<span class="banner-aksi"><button type="button" class="tautan" onclick="bukaTugasDariBanner()">Buka</button>' +
        '<button type="button" class="tautan" onclick="tutupBannerTugas()" aria-label="Tutup">✕</button></span>';
    el.classList.remove('hidden');
}
// isi notifikasi: "hari ini 09.30", "besok 10.00", "9 Des 08.00 · terlambat" (terlambat hanya bila lewat > 5 menit dari batasnya)
function teksTenggatNotif(t, now) {
    const u = uraiDue(t.due);
    if (!u) return '';
    const sel = hariKe(u.ms) - hariKe(now);
    const hari = sel === 0 ? 'hari ini' : sel === 1 ? 'besok' : tglPendek(u.ms, now);
    return hari + (u.adaJam ? ' ' + jamTeks(u.ms) : '') + (now - u.batas > 5 * 60000 ? ' · terlambat' : '');
}
// Pemeriksaan dilakukan bergantian antar tab/jendela (Web Locks): tanpa ini dua tab bisa membaca daftar "sudah diberi tahu"
// bersamaan, sama-sama memutuskan belum, lalu sama-sama memberi notifikasi (ganda).
function cekTenggat() {
    if (navigator.locks && navigator.locks.request) {
        navigator.locks.request('toolkit-cek-tenggat', () => { cekTenggatInti(); }).catch(() => cekTenggatInti());
    } else cekTenggatInti();
}
function cekTenggatInti() {
    tasks = muatTugas();                          // data terbaru dari penyimpanan (tab lain mungkin sudah mengubahnya)
    const now = Date.now(), sudah = bacaNotifSudah(), baru = [];
    tasks.forEach(t => {
        if (t.done || !t.due) return;
        const w = waktuNotif(t);
        if (w === null || now < w) return;
        const k = kunciNotif(t);
        if (sudah[k]) return;
        sudah[k] = now; baru.push(t);
    });
    if (!baru.length) return;
    const kadaluarsa = now - 45 * 86400000;                       // buang catatan lama berdasarkan UMUR (bukan isi daftar tugas milik tab ini:
    Object.keys(sudah).forEach(k => { if (!(sudah[k] > kadaluarsa)) delete sudah[k]; });   // tab lain yang datanya basi tidak boleh menghapus catatan tab ini)
    try { localStorage.setItem(KUNCI_NOTIF, JSON.stringify(sudah)); } catch (e) { /* abaikan */ }
    tampilBannerTugas(baru);
    const judul = baru.length === 1 ? baru[0].text : baru.length + ' tugas jatuh tempo';
    const isi = baru.length === 1 ? 'Tenggat: ' + teksTenggatNotif(baru[0], now) :
        baru.slice(0, 3).map(t => '• ' + t.text).join('\n') + (baru.length > 3 ? '\n…' : '');
    tampilkanNotifikasi(judul, isi, 'toolkit-tugas-' + now);
}

tasks = muatTugas();
// tab/jendela lain mengubah tugas (mis. aplikasi terpasang + tab browser): segarkan daftar di sini
window.addEventListener('storage', e => { if (e.key === 'tasks' || e.key === null) { tasks = muatTugas(); showTasks(); } });
setInterval(() => cekTenggat(), 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { cekTenggat(); showTasks(); } });
setTimeout(() => { muatTampilanTugas(); perbaruiStatusNotif(); showTasks(); cekTenggat(); }, 0);

// ==========================================================================
// CATATAN: banyak catatan berjudul + pencarian
// Disimpan di 'catatan_v2'. Catatan panjang versi lama ('note') dipindahkan otomatis sekali
// menjadi "Catatan lama" (data lama tidak dihapus).
// ==========================================================================
const MAKS_CATATAN = 500, MAKS_JUDUL = 100, MAKS_ISI = 50000;
let catatan = [];                 // semua catatan
let catatanAktif = null;          // catatan yang sedang dibuka di editor
let catatanAktifBaru = false;     // true = catatan baru yang belum terisi (belum masuk daftar)
let catatanTimer = null;
let catatanTerhapus = null, catatanTimerUrungkan = null;

const idCatatan = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function rapikanCatatan(n) {
    const sekarang = Date.now();
    return {
        id: String(n.id).slice(0, 40),
        judul: String(n.judul == null ? '' : n.judul).slice(0, MAKS_JUDUL),
        isi: String(n.isi == null ? '' : n.isi).slice(0, MAKS_ISI),
        dibuat: Number.isFinite(n.dibuat) ? n.dibuat : sekarang,
        diubah: Number.isFinite(n.diubah) ? n.diubah : sekarang,
        sematkan: n.sematkan === true
    };
}

function pesanCatatan(teks, galat) {
    const st = $('catatanStatus');
    if (!st) return;
    st.textContent = teks;
    st.classList.toggle('galat-teks', !!galat);
}

function simpanCatatan() {
    const ok = simpanKunci('catatan_v2', JSON.stringify(catatan));
    pesanCatatan(ok ? '' : 'Penyimpanan penuh atau diblokir: perubahan terakhir mungkin belum tersimpan.', !ok);
    return ok;
}

function muatCatatan() {
    const mentah = bacaKunci('catatan_v2');
    if (mentah !== null) {
        try {
            const a = JSON.parse(mentah);
            if (Array.isArray(a)) {
                const lihat = new Set();
                catatan = a.filter(n => n && typeof n === 'object' && typeof n.id === 'string' && n.id).map(rapikanCatatan).slice(0, MAKS_CATATAN);
                catatan.forEach(n => { if (lihat.has(n.id)) n.id = idCatatan(); lihat.add(n.id); });   // id kembar -> id baru
                return;
            }
        } catch (e) { /* rusak: lanjut ke bawah */ }
        simpanKunci('catatan_v2_rusak', mentah);           // simpan salinan data rusak supaya tidak hilang diam-diam
    }
    catatan = [];
    const lama = bacaKunci('note');                        // pindahkan catatan panjang lama (sekali)
    if (lama && lama.trim()) {
        const t = Date.now();
        catatan.push({ id: idCatatan(), judul: 'Catatan lama', isi: lama.slice(0, MAKS_ISI), dibuat: t, diubah: t, sematkan: false });
        simpanCatatan();
    }
}

// buang edit yang tertunda (dipakai setelah pemulihan, supaya tidak menimpa data yang baru dipulihkan)
function segarkanCatatan(dariPemulihan) {
    if (dariPemulihan) { clearTimeout(catatanTimer); catatanTimer = null; }
    else simpanEditor();
    catatanAktif = null; catatanAktifBaru = false;
    muatCatatan();
    if ($('catatanEditor')) { tampilEditor(false); tampilCatatan(); }
}

// ----- tampilan daftar -----
const kataCari = () => (($('catatanCari') && $('catatanCari').value) || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

function sorot(teks, kata) {
    if (!kata.length) return escapeHTML(teks);
    const re = new RegExp('(' + kata.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return teks.split(re).map((b, i) => i % 2 ? '<mark>' + escapeHTML(b) + '</mark>' : escapeHTML(b)).join('');
}

function cuplikanCatatan(isi, kata) {
    const rata = isi.replace(/\s+/g, ' ').trim();
    if (!rata) return '(kosong)';
    let mulai = 0;
    if (kata.length) {
        const low = rata.toLowerCase();
        const pos = kata.map(k => low.indexOf(k)).filter(p => p >= 0);
        if (pos.length) mulai = Math.max(0, Math.min.apply(null, pos) - 30);
    }
    return (mulai > 0 ? '…' : '') + rata.slice(mulai, mulai + 110) + (mulai + 110 < rata.length ? '…' : '');
}

const judulTampil = n => n.judul.trim() || n.isi.trim().split('\n')[0].slice(0, 40) || '(Tanpa judul)';
const tglCatatan = ms => new Date(ms).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const urutCatatan = () => catatan.slice().sort((a, b) => (b.sematkan - a.sematkan) || (b.diubah - a.diubah));

function tampilCatatan() {
    const el = $('catatanDaftar');
    if (!el) return;
    const kata = kataCari();
    const daftar = urutCatatan().filter(n => !kata.length || kata.every(k => (n.judul + ' ' + n.isi).toLowerCase().includes(k)));
    $('catatanJumlah').textContent = catatan.length === 0 ? '' : (kata.length ? daftar.length + ' dari ' + catatan.length : catatan.length + ' catatan');
    if (catatan.length === 0) { el.innerHTML = '<p class="kosong-catatan">Belum ada catatan. Ketuk "+ Baru" untuk mulai.</p>'; return; }
    if (daftar.length === 0) { el.innerHTML = '<p class="kosong-catatan">Tidak ada catatan yang cocok.</p>'; return; }
    el.innerHTML = daftar.map(n =>
        '<button type="button" class="catatan-kartu" data-id="' + escapeHTML(n.id) + '" onclick="bukaCatatan(this.dataset.id)">' +
        '<span class="ck-judul">' + (n.sematkan ? '📌 ' : '') + sorot(judulTampil(n), kata) + '</span>' +
        '<span class="ck-cuplikan">' + sorot(cuplikanCatatan(n.isi, kata), kata) + '</span>' +
        '<span class="ck-tgl">' + tglCatatan(n.diubah) + '</span></button>').join('');
}

// ----- editor -----
function tampilEditor(tampil) {
    $('catatanEditor').classList.toggle('hidden', !tampil);
    $('catatanDaftarView').classList.toggle('hidden', tampil);
}
function isiEditor() {
    $('catatanJudul').value = catatanAktif.judul;
    $('catatanIsi').value = catatanAktif.isi;
    $('catatanSemat').textContent = catatanAktif.sematkan ? '📌 Lepas' : '📌 Semat';
    $('catatanSimpan').textContent = '';
}
function catatanBaru() {
    if (catatan.length >= MAKS_CATATAN) { pesanCatatan('Batas ' + MAKS_CATATAN + ' catatan tercapai. Hapus beberapa catatan dulu.', true); return; }
    const t = Date.now();
    catatanAktif = { id: idCatatan(), judul: '', isi: '', dibuat: t, diubah: t, sematkan: false };
    catatanAktifBaru = true;
    isiEditor(); tampilEditor(true);
    $('catatanJudul').focus();
}
function bukaCatatan(id) {
    const n = catatan.find(x => x.id === id);
    if (!n) return;
    catatanAktif = n; catatanAktifBaru = false;
    isiEditor(); tampilEditor(true);
}
function catatanUbah() {
    if (!catatanAktif) return;
    clearTimeout(catatanTimer);
    catatanTimer = setTimeout(simpanEditor, 350);        // simpan otomatis setelah berhenti mengetik
}
function simpanEditor() {
    clearTimeout(catatanTimer); catatanTimer = null;
    if (!catatanAktif || !$('catatanJudul')) return;
    const judul = $('catatanJudul').value.slice(0, MAKS_JUDUL), isi = $('catatanIsi').value.slice(0, MAKS_ISI);
    if (judul === catatanAktif.judul && isi === catatanAktif.isi) return;      // tidak ada perubahan: tanggal tidak berubah
    catatanAktif.judul = judul; catatanAktif.isi = isi; catatanAktif.diubah = Date.now();
    if (catatanAktifBaru) {
        if (!judul.trim() && !isi.trim()) return;        // catatan baru yang masih kosong tidak disimpan
        catatan.push(catatanAktif); catatanAktifBaru = false;
    }
    if (simpanCatatan()) {
        const s = $('catatanSimpan');
        s.textContent = 'tersimpan ✓';
        clearTimeout(s._t);
        s._t = setTimeout(() => { s.textContent = ''; }, 1400);
    }
}
function tutupEditor() {
    simpanEditor();
    catatanAktif = null; catatanAktifBaru = false;
    tampilEditor(false); tampilCatatan();
}
function catatanSematkan() {
    if (!catatanAktif) return;
    simpanEditor();
    if (catatanAktifBaru) return;                        // belum ada isi: belum bisa disematkan
    catatanAktif.sematkan = !catatanAktif.sematkan;
    simpanCatatan();
    $('catatanSemat').textContent = catatanAktif.sematkan ? '📌 Lepas' : '📌 Semat';
}
async function catatanSalin(tombol) {
    if (!catatanAktif) return;
    const teks = [$('catatanJudul').value, $('catatanIsi').value].filter(x => x.trim()).join('\n\n');
    let ok = false;
    try { await navigator.clipboard.writeText(teks); ok = true; }
    catch (e) {
        try { const ta = document.createElement('textarea'); ta.value = teks; ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
    }
    if (tombol.dataset.lama === undefined) tombol.dataset.lama = tombol.textContent;
    tombol.textContent = ok ? 'Tersalin ✓' : 'Gagal menyalin';
    clearTimeout(tombol._t);
    tombol._t = setTimeout(() => { tombol.textContent = tombol.dataset.lama; }, 1400);
}
function catatanHapus() {
    if (!catatanAktif) return;
    clearTimeout(catatanTimer); catatanTimer = null;
    if (!catatanAktifBaru) {
        const i = catatan.indexOf(catatanAktif);
        if (i >= 0) {
            catatanTerhapus = { nota: catatanAktif, index: i };
            catatan.splice(i, 1);
            simpanCatatan();
            $('catatanUrungkan').classList.remove('hidden');
            clearTimeout(catatanTimerUrungkan);
            catatanTimerUrungkan = setTimeout(() => { catatanTerhapus = null; $('catatanUrungkan').classList.add('hidden'); }, 8000);
        }
    }
    catatanAktif = null; catatanAktifBaru = false;
    tampilEditor(false); tampilCatatan();
}
function catatanUrungkanHapus() {
    if (!catatanTerhapus) return;
    const { nota, index } = catatanTerhapus;
    catatanTerhapus = null;
    clearTimeout(catatanTimerUrungkan);
    $('catatanUrungkan').classList.add('hidden');
    if (catatan.length >= MAKS_CATATAN) { pesanCatatan('Batas ' + MAKS_CATATAN + ' catatan tercapai, catatan tidak bisa dikembalikan.', true); return; }
    catatan.splice(Math.min(index, catatan.length), 0, nota);
    simpanCatatan(); tampilCatatan();
}
// catatan panjang dari cadangan versi lama (satu catatan) dijadikan satu catatan baru
function tambahCatatanDariCadangan(isi) {
    muatCatatan();
    if (!isi || !isi.trim() || catatan.some(n => n.isi === isi) || catatan.length >= MAKS_CATATAN) return;
    const t = Date.now();
    catatan.push({ id: idCatatan(), judul: 'Catatan dari cadangan', isi: isi.slice(0, MAKS_ISI), dibuat: t, diubah: t, sematkan: false });
    simpanCatatan();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) simpanEditor(); });
window.addEventListener('pagehide', () => simpanEditor());

// SUHU
function konversiSuhu() {
    let val = parseNumber(document.getElementById("suhuInput").value.trim());
    let from = document.getElementById("suhuFrom").value;
    let to = document.getElementById("suhuTo").value;
    let hasil = document.getElementById("hasilSuhu");
    hasil.style.display = "block";

    if (isNaN(val)) {
        hasil.innerText = "Masukkan suhu valid!";
        hasil.classList.add("error");
        return;
    }

    let celsius = from === "C"? val : from === "F"? (val - 32) * 5/9 : val - 273.15;
    let result = to === "C"? celsius : to === "F"? celsius * 9/5 + 32 : celsius + 273.15;
    hasil.innerText = `${val}°${from} = ${result.toFixed(2)}°${to}`;
    hasil.classList.remove("error");
}

// STOPWATCH
function updateStopwatchDisplay() {
    const ms = stopwatchTime % 1000;
    const totalSeconds = Math.floor(stopwatchTime / 1000);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    const mss = String(ms).padStart(3, '0');
    const display = document.getElementById('stopwatchDisplay');
    if(display) display.textContent = `${hh}:${mm}:${ss}.${mss}`;
}

function startStopwatch() {
    if (isRunning) return;
    isRunning = true;
    const startTime = Date.now() - stopwatchTime;
    stopwatchInterval = setInterval(() => {
        stopwatchTime = Date.now() - startTime;
        updateStopwatchDisplay();
    }, 10);
}

function pauseStopwatch() {
    isRunning = false;
    clearInterval(stopwatchInterval);
}

function resetStopwatch() {
    pauseStopwatch();
    stopwatchTime = 0;
    updateStopwatchDisplay();
    const lapList = document.getElementById('lapList');
    if(lapList) lapList.innerHTML = '';
}

function lapStopwatch() {
    if (!isRunning) return;
    const lapTime = document.getElementById('stopwatchDisplay').textContent;
    const lapItem = document.createElement('div');
    lapItem.className = 'list-item';
    lapItem.textContent = `Lap: ${lapTime}`;
    const lapList = document.getElementById('lapList');
    if(lapList) lapList.prepend(lapItem);
}

// ----- tombol pecahan: keyboard angka di HP tidak punya "/" maupun "½" -----
let kolomKalkulator = null;      // kolom kalkulator yang terakhir diketuk
document.addEventListener('focusin', e => {
    if (e.target && (e.target.id === 'angka1' || e.target.id === 'angka2')) kolomKalkulator = e.target;
});

// sisipkan karakter di posisi kursor kolom aktif (angka kedua tersembunyi pada akar/lingkaran/kubus -> angka pertama)
function sisipkanPecahan(ch) {
    let el = kolomKalkulator;
    let pindah = false;                                    // true = bukan kolom yang sedang diketik pengguna
    if (!el || el.offsetParent === null) { el = document.getElementById('angka1'); pindah = true; }
    el.focus();
    // kolom yang baru dipilih otomatis: tambahkan di akhir (posisi kursor lamanya tidak relevan)
    const mulai = pindah ? el.value.length : (typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length);
    const akhir = pindah ? mulai : (typeof el.selectionEnd === 'number' ? el.selectionEnd : mulai);
    el.value = el.value.slice(0, mulai) + ch + el.value.slice(akhir);
    const pos = mulai + ch.length;
    try { el.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ }
    el.dispatchEvent(new Event('input', { bubbles: true }));
}


// ----- perbarui aplikasi: bersihkan semua cache lalu muat ulang dengan berkas terbaru -----
// Dipakai kalau berkas sudah diganti di server tetapi browser masih menampilkan versi lama.
async function perbaruiAplikasi() {
    const tombol = document.getElementById('perbaruiApp');
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Memperbarui…'; }
    try {
        if ('serviceWorker' in navigator) {
            const daftarSw = await navigator.serviceWorker.getRegistrations();
            await Promise.all(daftarSw.map(r => r.unregister()));
        }
        if (window.caches) {
            const nama = await caches.keys();
            await Promise.all(nama.map(n => caches.delete(n)));
        }
        // segarkan juga cache HTTP browser: berkas dari daftar di sw.js + yang dirujuk halaman ini (termasuk ?v=)
        let daftar = ['index.html', 'style.css', 'script.js', 'pwa.js', 'manifest.webmanifest'];
        try {
            const teks = await (await fetch('sw.js', { cache: 'reload' })).text();
            const m = teks.match(/const ASSETS = \[([\s\S]*?)\];/);
            if (m) daftar = (m[1].match(/'([^']+)'/g) || []).map(x => x.slice(1, -1)).filter(x => x !== './');
        } catch (e) { /* pakai daftar bawaan */ }
        document.querySelectorAll('link[rel="stylesheet"][href], script[src]').forEach(el => daftar.push(el.getAttribute('href') || el.getAttribute('src')));
        await Promise.all(daftar.map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
    } catch (e) { /* tetap lanjut memuat ulang */ }
    location.reload();
}

// ==========================================================================
// CADANGKAN & PULIHKAN DATA
// Semua data tersimpan di browser HP ini saja (localStorage). Satu berkas JSON melindunginya
// kalau data situs terhapus atau HP diganti. Berkas diperiksa dulu sebelum menimpa apa pun.
// ==========================================================================
const KUNCI_CADANGAN = ['tasks', 'note', 'catatan_v2', 'calcHistory', 'theme', 'catur_save_v1', 'catur_anim'];
const MAKS_BERKAS_CADANGAN = 3 * 1024 * 1024;
let cadanganMenunggu = null;      // hasil pemeriksaan yang menunggu konfirmasi
let sebelumPemulihan = null;      // salinan data sebelum dipulihkan, untuk "Urungkan"

function bacaKunci(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function simpanKunci(k, v) {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; }
    catch (e) { return false; }
}

// tiap pemeriksa mengembalikan teks yang sudah dibersihkan, atau null kalau isinya tidak sah
function daftarAman(s, maksItem, ubah) {
    let a; try { a = JSON.parse(s); } catch (e) { return null; }
    if (!Array.isArray(a) || a.length > maksItem) return null;
    const out = [];
    for (const x of a) { const y = ubah(x); if (y === undefined) return null; out.push(y); }
    return JSON.stringify(out);
}
const VALIDASI_CADANGAN = {
    tasks: s => daftarAman(s, MAKS_TUGAS, t => (t && typeof t.text === 'string' && t.text.length <= MAKS_TEKS_TUGAS) ? bersihTugas(t) : undefined),
    calcHistory: s => daftarAman(s, 2000, x => (typeof x === 'string' && x.length <= 500) ? x : undefined),
    note: s => s.length <= 200000 ? s : null,
    catatan_v2: s => {
        let a; try { a = JSON.parse(s); } catch (e) { return null; }
        if (!Array.isArray(a) || a.length > MAKS_CATATAN) return null;
        const ids = new Set(), out = [];
        for (const n of a) {
            if (!n || typeof n !== 'object' || typeof n.id !== 'string' || !/^[\w-]{1,40}$/.test(n.id) ||
                typeof n.isi !== 'string' || n.isi.length > MAKS_ISI || (n.judul != null && (typeof n.judul !== 'string' || n.judul.length > MAKS_JUDUL))) return null;
            const id = ids.has(n.id) ? idCatatan() : n.id;
            ids.add(id);
            out.push({ id, judul: n.judul || '', isi: n.isi, dibuat: Number.isFinite(n.dibuat) ? n.dibuat : Date.now(), diubah: Number.isFinite(n.diubah) ? n.diubah : Date.now(), sematkan: n.sematkan === true });
        }
        return JSON.stringify(out);
    },
    theme: s => (s === 'dark' || s === 'light') ? s : null,
    catur_anim: s => (s === 'on' || s === 'off') ? s : null,
    catur_save_v1: s => {
        if (s.length > 2 * 1024 * 1024) return null;
        let o; try { o = JSON.parse(s); } catch (e) { return null; }
        const ok = o && o.v === 1 && Array.isArray(o.board) && o.board.length === 8 && o.board.every(r => Array.isArray(r) && r.length === 8) &&
            (o.turn === 'w' || o.turn === 'b') && Array.isArray(o.history) && o.history.length > 0 && Array.isArray(o.moveLog) &&
            Array.isArray(o.positionLog) && o.castling && typeof o.castling === 'object' && (o.gameMode === 'pvp' || o.gameMode === 'bot');
        return ok ? s : null;
    }
};

// kalimat singkat tentang isi satu kunci, mis. "3 tugas"
function fraseKunci(k, v) {
    try {
        if (k === 'tasks') return JSON.parse(v).length + ' tugas';
        if (k === 'note') return v.trim() ? 'catatan panjang (versi lama)' : 'catatan kosong';
        if (k === 'catatan_v2') return JSON.parse(v).length + ' catatan';
        if (k === 'calcHistory') return JSON.parse(v).length + ' riwayat hitung';
        if (k === 'catur_save_v1') return 'game catur ' + JSON.parse(v).history.length + ' langkah';
        if (k === 'theme') return 'tema ' + (v === 'dark' ? 'gelap' : 'terang');
        if (k === 'catur_anim') return 'animasi catur ' + (v === 'off' ? 'mati' : 'nyala');
    } catch (e) { /* abaikan */ }
    return k;
}

function periksaCadangan(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj.app !== 'toolkit')
        return { galat: 'Ini bukan berkas cadangan Toolkit.' };
    if (obj.versi !== 1) return { galat: 'Versi berkas cadangan ini belum dikenali.' };
    const d = obj.data;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return { galat: 'Berkas cadangan rusak: bagian data tidak ditemukan.' };
    const bersih = {}, dilewati = [];
    KUNCI_CADANGAN.forEach(k => {
        if (!(k in d)) return;
        const hasil = typeof d[k] === 'string' ? VALIDASI_CADANGAN[k](d[k]) : null;
        if (hasil === null) dilewati.push(k); else bersih[k] = hasil;
    });
    if (Object.keys(bersih).length === 0) return { galat: 'Tidak ada data yang bisa dipulihkan dari berkas ini.' };
    return { bersih, dilewati };
}

function tampilCadangan(teks, galat) {
    const el = document.getElementById('cadanganStatus');
    if (!el) return;
    el.textContent = teks;
    el.classList.toggle('galat-teks', !!galat);
}

function perbaruiInfoCadangan() {
    const el = document.getElementById('cadanganInfo');
    if (!el) return;
    const t = Number(bacaKunci('cadangan_terakhir'));
    el.textContent = t ? 'Cadangan terakhir: ' + new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum pernah dicadangkan.';
}

function unduhCadangan() {
    const data = {};
    KUNCI_CADANGAN.forEach(k => { const v = bacaKunci(k); if (v !== null) data[k] = v; });
    if (Object.keys(data).length === 0) { tampilCadangan('Belum ada data yang bisa dicadangkan.', true); return; }
    const paket = { app: 'toolkit', versi: 1, dibuat: new Date().toISOString(), data };
    const t = new Date();
    const nama = 'toolkit-cadangan-' + t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0') + '.json';
    const url = URL.createObjectURL(new Blob([JSON.stringify(paket, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    simpanKunci('cadangan_terakhir', String(Date.now()));
    perbaruiInfoCadangan();
    tampilCadangan('Cadangan diunduh (' + nama + '): ' + Object.keys(data).map(k => fraseKunci(k, data[k])).join(', ') + '.');
}

function pilihBerkasCadangan() { document.getElementById('berkasCadangan').click(); }

async function bacaBerkasCadangan(input) {
    const berkas = input.files && input.files[0];
    input.value = '';                       // supaya berkas yang sama bisa dipilih lagi
    if (!berkas) return;
    batalkanCadangan(true);
    if (berkas.size > MAKS_BERKAS_CADANGAN) { tampilCadangan('Berkas terlalu besar (maksimal 3 MB), jadi bukan cadangan Toolkit.', true); return; }
    let obj;
    try { obj = JSON.parse(await berkas.text()); }
    catch (e) { tampilCadangan('Berkas ini bukan JSON yang valid. Pilih berkas yang diunduh dari tombol "Cadangkan".', true); return; }
    const r = periksaCadangan(obj);
    if (r.galat) { tampilCadangan(r.galat, true); return; }
    cadanganMenunggu = r;
    const daftar = document.getElementById('cadanganDaftar');
    daftar.innerHTML = Object.keys(r.bersih).map(k => {
        const sekarang = bacaKunci(k);
        return '<li>' + escapeHTML(fraseKunci(k, r.bersih[k])) + ' <span class="muted-kecil">(sekarang: ' + escapeHTML(sekarang !== null ? fraseKunci(k, sekarang) : 'kosong') + ')</span></li>';
    }).join('') + (r.dilewati.length ? '<li class="peringatan">Dilewati karena rusak atau tidak sah: ' + escapeHTML(r.dilewati.join(', ')) + '</li>' : '');
    document.getElementById('cadanganKonfirmasi').classList.remove('hidden');
    tampilCadangan('');
}

function batalkanCadangan(diam) {
    cadanganMenunggu = null;
    const k = document.getElementById('cadanganKonfirmasi');
    if (k) k.classList.add('hidden');
    if (!diam) tampilCadangan('Pemulihan dibatalkan. Data tidak diubah.');
}

function segarkanSetelahPemulihan() {
    tasks = muatTugas();
    historyList = bacaDaftar('calcHistory');
    showTasks();
    segarkanCatatan(true);
    const dark = bacaKunci('theme') === 'dark';
    const btn = document.getElementById('themeBtn');
    if (dark) { document.body.setAttribute('data-theme', 'dark'); if (btn) btn.innerText = '☀️ Light Mode'; }
    else { document.body.removeAttribute('data-theme'); if (btn) btn.innerText = '🌙 Dark Mode'; }
    renderHome();
}

function terapkanCadangan() {
    if (!cadanganMenunggu) return;
    const bersih = cadanganMenunggu.bersih, gagal = [];
    sebelumPemulihan = {};
    Object.keys(bersih).forEach(k => { sebelumPemulihan[k] = bacaKunci(k); if (!simpanKunci(k, bersih[k])) gagal.push(k); });
    // cadangan versi lama hanya berisi satu catatan panjang: jadikan satu catatan baru (tanpa menghapus catatan yang ada)
    if ('note' in bersih && !('catatan_v2' in bersih)) {
        if (!('catatan_v2' in sebelumPemulihan)) sebelumPemulihan.catatan_v2 = bacaKunci('catatan_v2');
        tambahCatatanDariCadangan(bersih.note);
    }
    const ringkas = Object.keys(bersih).map(k => fraseKunci(k, bersih[k])).join(', ');
    batalkanCadangan(true);
    segarkanSetelahPemulihan();
    document.getElementById('cadanganUrungkan').classList.remove('hidden');
    tampilCadangan(gagal.length ? 'Sebagian gagal disimpan (penyimpanan penuh atau diblokir): ' + gagal.join(', ') + '.' : 'Data dipulihkan: ' + ringkas + '.', gagal.length > 0);
}

function urungkanPemulihan() {
    if (!sebelumPemulihan) return;
    Object.keys(sebelumPemulihan).forEach(k => simpanKunci(k, sebelumPemulihan[k]));
    sebelumPemulihan = null;
    document.getElementById('cadanganUrungkan').classList.add('hidden');
    segarkanSetelahPemulihan();
    tampilCadangan('Pemulihan diurungkan: data kembali seperti sebelumnya.');
}

function tukarSuhu() {
    const a = document.getElementById("suhuFrom"), b = document.getElementById("suhuTo");
    const t = a.value; a.value = b.value; b.value = t;
    if (document.getElementById("suhuInput").value.trim()) konversiSuhu();
}

function tukarUang() {
    const a = document.getElementById("uangFrom"), b = document.getElementById("uangTo");
    const t = a.value; a.value = b.value; b.value = t;
    if (document.getElementById("uangInput").value.trim()) konversiUang();
}

// UANG
function konversiUang() {
    const rates = { IDR: 1, USD: 0.00005543, EUR: 0.000057, JPY: 0.0091, SGD: 0.000083 };
    let val = parseNumber(document.getElementById("uangInput").value.trim());
    let from = document.getElementById("uangFrom").value;
    let to = document.getElementById("uangTo").value;
    let hasil = document.getElementById("hasilUang");
    hasil.style.display = "block";

    if (isNaN(val)) {
        hasil.innerText = "Masukkan jumlah valid!";
        hasil.classList.add("error");
        return;
    }

    let inIDR = val / rates[from];
    let result = inIDR * rates[to];
    hasil.innerText = `${val} ${from} = ${result.toFixed(1)} ${to}`;
    hasil.classList.remove("error");
}

// EXPORT
function exportPNG() {
    const canvas = document.getElementById("canvasDiagram");
    const link = document.createElement("a");
    link.download = "diagram.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
}

function exportJPG() {
    const canvas = document.getElementById("canvasDiagram");
    const link = document.createElement("a");
    link.download = "diagram.jpg";
    link.href = canvas.toDataURL("image/jpeg", 0.9);
    link.click();
}

// THEME
function toggleTheme() {
    const body = document.body;
    const btn = document.getElementById('themeBtn');
    if (body.hasAttribute('data-theme')) {
        body.removeAttribute('data-theme');
        btn.innerText = '🌙 Dark Mode';
        localStorage.setItem('theme', 'light');
    } else {
        body.setAttribute('data-theme', 'dark');
        btn.innerText = '☀️ Light Mode';
        localStorage.setItem('theme', 'dark');
    }
}

// SEARCH
function doSearch() {
    const query = document.getElementById("searchInput").value.trim().toLowerCase();
    const resultsDiv = document.getElementById("searchResults");

    if (!query) {
        resultsDiv.style.display = "none";
        return;
    }

    let results = [];
    const note = localStorage.getItem('note') || "";
    const calcHistory = bacaDaftar('calcHistory');

    if (note.toLowerCase().includes(query)) {
        results.push(`📝 <b>Catatan:</b>\n${highlightText(note, query)}`);
    }

    tasks.forEach((t, i) => {
        if (t.text.toLowerCase().includes(query)) {
            results.push(`✅ <b>To-Do ${i+1}:</b> ${highlightText(t.text, query)} ${t.done? '[Selesai]' : ''}`);
        }
    });

    calcHistory.forEach((h, i) => {
        if (h.toLowerCase().includes(query)) {
            results.push(`🧮 <b>History ${i+1}:</b> ${highlightText(h, query)}`);
        }
    });

    if (results.length === 0) {
        resultsDiv.innerHTML = `Gak ketemu hasil untuk "<b>${escapeHTML(query)}</b>"`;
    } else {
        resultsDiv.innerHTML = `<b>Ditemukan ${results.length} hasil:</b>\n\n` + results.join("\n\n");
    }
    resultsDiv.style.display = "block";
}

function escapeHTML(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function highlightText(text, query) {
    const safe = escapeHTML(text);
    const q = escapeHTML(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(`(${q})`, "gi"), "<mark>$1</mark>");
}