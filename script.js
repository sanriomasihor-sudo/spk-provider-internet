'use strict';

/* ==========================================================
   SPK Pemilihan Provider Internet (metode SAW)
   Alur: data -> hitungSAW() -> tampilkan ke halaman
   ========================================================== */

/* ---------- 1. Data ---------- */

const STORAGE_KEY = 'spk-saw-provider-v4';

// Data dari hasil kuesioner (10 responden mahasiswa), sesuai Tabel II dan Tabel III laporan.
// Nilai alternatif = jumlah responden yang memilih provider tersebut (0-10),
// berurutan sesuai urutan kriteria C1 sampai C4.
const DATA_AWAL = {
  kriteria: [
    { nama: 'Tingkat penggunaan provider', bobot: 40, jenis: 'benefit' },
    { nama: 'Kelancaran jaringan di Gedung Agustinus', bobot: 20, jenis: 'benefit' },
    { nama: 'Kelancaran jaringan di Gedung Theodorus', bobot: 20, jenis: 'benefit' },
    { nama: 'Kelancaran jaringan di Gedung Josephus', bobot: 20, jenis: 'benefit' },
  ],
  alternatif: [
    { nama: 'Telkomsel', nilai: [4, 7, 5, 4] },
    { nama: 'IM3', nilai: [0, 0, 0, 0] },
    { nama: 'XL', nilai: [3, 3, 4, 4] },
    { nama: 'Tri (3)', nilai: [3, 0, 1, 2] },
  ],
};

// Skenario bobot (dalam %) untuk analisis sensitivitas: Tabel VI pada laporan.
// Urutan bobot mengikuti urutan kriteria C1 sampai C4.
const SKENARIO = [
  { nama: 'Dasar', bobot: null },
  { nama: 'Bobot sama', bobot: [25, 25, 25, 25] },
  { nama: 'Gedung dominan', bobot: [10, 30, 30, 30] },
  { nama: 'Penggunaan dominan', bobot: [70, 10, 10, 10] },
];

// Ringkasan jawaban kuesioner (jumlah responden dari 10), ditampilkan di menu Survei
const JUMLAH_RESPONDEN = 10;
const DATA_SURVEI = [
  { tanya: 'Provider yang paling sering digunakan', opsi: [['Telkomsel', 4], ['IM3', 0], ['XL', 3], ['Tri (3)', 3]] },
  { tanya: 'Provider paling lancar di Gedung Agustinus', opsi: [['Telkomsel', 7], ['IM3', 0], ['XL', 3], ['Tri (3)', 0]] },
  { tanya: 'Provider paling lancar di Gedung Theodorus', opsi: [['Telkomsel', 5], ['IM3', 0], ['XL', 4], ['Tri (3)', 1]] },
  { tanya: 'Provider paling lancar di Gedung Josephus', opsi: [['Telkomsel', 4], ['IM3', 0], ['XL', 4], ['Tri (3)', 2]] },
  { tanya: 'Lama menggunakan provider tersebut', opsi: [['Kurang dari 6 bulan', 0], ['6-12 bulan', 1], ['Lebih dari 1 tahun', 9]] },
  { tanya: 'Pengeluaran paket internet per bulan', opsi: [['Kurang dari Rp50.000', 0], ['Rp50.000 - Rp100.000', 10], ['Lebih dari Rp100.000', 0]] },
  { tanya: 'Penggunaan internet paling sering', opsi: [['Kebutuhan kuliah', 2], ['Media sosial', 6], ['Streaming', 2], ['Game', 0]] },
  { tanya: 'Fakultas responden', opsi: [['Teknik (termasuk Teknik Informatika)', 8], ['Keperawatan', 1], ['Pariwisata', 1]] },
];

// Diisi di bagian "Mulai" (paling bawah), setelah semua fungsi siap
let state = null;

/* ---------- 2. Fungsi bantu ---------- */

const $ = (id) => document.getElementById(id);

const salin = (obj) => JSON.parse(JSON.stringify(obj));

const angka = (nilai) => Number(nilai) || 0;

const format4 = (x) =>
  x.toLocaleString('id-ID', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

// Mencegah teks dari input merusak HTML
function esc(teks) {
  const pengganti = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return String(teks).replace(/[&<>"]/g, (c) => pengganti[c]);
}

/* ---------- 3. Penyimpanan di browser ---------- */

function muatData() {
  try {
    const mentah = localStorage.getItem(STORAGE_KEY);
    if (mentah) {
      const data = JSON.parse(mentah);
      if (Array.isArray(data.kriteria) && Array.isArray(data.alternatif)) return data;
    }
  } catch (e) {
    /* abaikan, pakai data contoh */
  }
  return salin(DATA_AWAL);
}

function simpanData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    /* penyimpanan tidak tersedia, aplikasi tetap jalan */
  }
}

/* ---------- 4. Perhitungan SAW ---------- */

function hitungSAW() {
  const { kriteria, alternatif } = state;

  // Bobot dijadikan proporsi (total = 1)
  const totalBobot = kriteria.reduce((t, k) => t + angka(k.bobot), 0);
  const bobot = kriteria.map((k) => (totalBobot > 0 ? angka(k.bobot) / totalBobot : 0));

  // Nilai max (benefit) dan min positif (cost) untuk tiap kriteria
  const ekstrem = kriteria.map((_, j) => {
    const kolom = alternatif.map((a) => angka(a.nilai[j]));
    const positif = kolom.filter((v) => v > 0);
    return {
      max: kolom.length ? Math.max(...kolom) : 0,
      min: positif.length ? Math.min(...positif) : 0,
    };
  });

  // Normalisasi: benefit = x / max, cost = min / x
  const normal = alternatif.map((a) =>
    kriteria.map((k, j) => {
      const x = angka(a.nilai[j]);
      if (k.jenis === 'cost') return x > 0 ? ekstrem[j].min / x : 0;
      return ekstrem[j].max > 0 ? x / ekstrem[j].max : 0;
    })
  );

  // Nilai preferensi: V = jumlah (bobot x nilai normalisasi)
  const nilaiV = normal.map((baris) => baris.reduce((t, r, j) => t + r * bobot[j], 0));

  // Urutan indeks alternatif dari nilai V terbesar
  const urutan = alternatif
    .map((_, i) => i)
    .sort((a, b) => nilaiV[b] - nilaiV[a]);

  return { totalBobot, bobot, normal, nilaiV, urutan, ekstrem };
}

// Nilai preferensi V untuk satu set bobot (dalam %), memakai matriks ternormalisasi yang sama
function hitungV(normal, bobotPersen) {
  const total = bobotPersen.reduce((t, w) => t + angka(w), 0);
  return normal.map((baris) =>
    baris.reduce((t, r, j) => t + r * (total > 0 ? angka(bobotPersen[j]) / total : 0), 0)
  );
}

/* ---------- 5. Tampilan: form input ---------- */

function tampilkanInput() {
  // Kartu kriteria
  $('critBody').innerHTML = state.kriteria
    .map(
      (k, j) => `
      <div class="item">
        <input type="text" class="nama-input" data-k="${j}" data-f="nama" value="${esc(k.nama)}" aria-label="Nama kriteria ${j + 1}">
        <div class="item-row">
          <label class="mini"><span>Bobot (%)</span>
            <input type="number" min="0" max="100" step="1" data-k="${j}" data-f="bobot" value="${k.bobot}"></label>
          <label class="mini"><span>Jenis</span>
            <select data-k="${j}" data-f="jenis">
              <option value="benefit"${k.jenis === 'benefit' ? ' selected' : ''}>Benefit</option>
              <option value="cost"${k.jenis === 'cost' ? ' selected' : ''}>Cost</option>
            </select></label>
        </div>
      </div>`
    )
    .join('');

  // Kartu provider
  $('altTable').innerHTML =
    state.alternatif
      .map(
        (a, i) => `
      <div class="item">
        <div class="item-head">
          <input type="text" class="nama-input" data-a="${i}" data-f="nama" value="${esc(a.nama)}" aria-label="Nama provider">
          <button class="hapus" type="button" data-hapus="${i}" aria-label="Hapus ${esc(a.nama)}">×</button>
        </div>
        <div class="nilai-grid">
          ${a.nilai
            .map(
              (v, j) => `
            <label class="mini"><span>${esc(state.kriteria[j] ? state.kriteria[j].nama : 'C' + (j + 1))}</span>
              <input type="number" min="0" max="10" step="1" data-a="${i}" data-n="${j}" value="${v}"></label>`
            )
            .join('')}
        </div>
      </div>`
      )
      .join('') || '<p class="hint">Belum ada provider. Tambahkan lewat kolom di atas.</p>';
}

/* ---------- 6. Tampilan: hasil ---------- */

function tampilkanHasil() {
  const { totalBobot, bobot, normal, nilaiV, urutan, ekstrem } = hitungSAW();
  const { kriteria, alternatif } = state;

  // Status total bobot
  const sesuai = totalBobot === 100;
  $('wStatus').className = 'status ' + (sesuai ? 'ok' : 'bad');
  $('wStatus').textContent = sesuai ? 'Total bobot 100%' : `Total bobot ${totalBobot}%, sebaiknya 100%`;

  // Kartu rekomendasi dan perankingan
  if (alternatif.length === 0) {
    $('juaraNama').textContent = 'Belum ada provider';
    $('juaraNilai').textContent = '';
    $('ranking').innerHTML = '<p class="hint">Tambahkan minimal satu provider di menu Provider.</p>';
  } else {
    const juara = urutan[0];
    $('juaraNama').textContent = alternatif[juara].nama;
    $('juaraNilai').textContent = `Nilai ${format4(nilaiV[juara])}`;
    $('ranking').innerHTML = urutan
      .map(
        (i, posisi) => `
        <div class="rank${posisi === 0 ? ' pertama' : ''}">
          <span class="badge">${posisi + 1}</span>
          <div class="rank-body">
            <div class="rank-head">
              <span class="nama">${esc(alternatif[i].nama)}</span>
              <span class="nilai">${format4(nilaiV[i])}</span>
            </div>
            <div class="track"><div class="bar" style="width:${Math.round(nilaiV[i] * 100)}%"></div></div>
          </div>
        </div>`
      )
      .join('');
  }

  // Tabel langkah perhitungan
  const kepalaC = kriteria.map((_, j) => `<th class="num">C${j + 1}</th>`).join('');
  const barisNormal = alternatif
    .map(
      (a, i) => `
      <tr><td>${esc(a.nama)}</td>${normal[i].map((r) => `<td class="num">${format4(r)}</td>`).join('')}</tr>`
    )
    .join('');

  $('normTable').innerHTML = `
    <thead><tr><th>Provider</th>${kepalaC}</tr></thead>
    <tbody>
      <tr><td><em>Bobot</em></td>${bobot.map((w) => `<td class="num">${format4(w)}</td>`).join('')}</tr>
      ${barisNormal}
    </tbody>`;

  $('finalTable').innerHTML = `
    <thead><tr><th>Peringkat</th><th>Provider</th><th class="num">Nilai V</th></tr></thead>
    <tbody>
      ${urutan
        .map(
          (i, posisi) =>
            `<tr><td>${posisi + 1}</td><td>${esc(alternatif[i].nama)}</td><td class="num">${format4(nilaiV[i])}</td></tr>`
        )
        .join('')}
    </tbody>`;

  // Kode kriteria dan matriks keputusan (X) dengan baris maksimum
  $('kodeKriteria').textContent = kriteria.map((k, j) => `C${j + 1} = ${k.nama}`).join('; ') + '.';
  $('matrixTable').innerHTML = `
    <thead><tr><th>Provider</th>${kepalaC}</tr></thead>
    <tbody>
      ${alternatif
        .map(
          (a) =>
            `<tr><td>${esc(a.nama)}</td>${kriteria.map((_, j) => `<td class="num">${angka(a.nilai[j])}</td>`).join('')}</tr>`
        )
        .join('')}
      <tr><td><em>Maksimum</em></td>${ekstrem.map((e) => `<td class="num">${e.max}</td>`).join('')}</tr>
    </tbody>`;

  tampilkanSensitivitas(normal, nilaiV, urutan);
  simpanData();
}

// Analisis sensitivitas: hitung ulang V dengan skenario bobot lain (Tabel VI)
function tampilkanSensitivitas(normal, nilaiV, urutan) {
  const { kriteria, alternatif } = state;
  if (alternatif.length === 0 || kriteria.length !== SKENARIO[1].bobot.length) {
    $('sensTable').innerHTML = '';
    $('sensCatatan').textContent = 'Analisis sensitivitas tersedia untuk 4 kriteria dan minimal 1 provider.';
    return;
  }

  const hasil = SKENARIO.map((s) => {
    const bobotPakai = s.bobot || kriteria.map((k) => angka(k.bobot));
    const v = s.bobot ? hitungV(normal, s.bobot) : nilaiV;
    const urut = alternatif.map((_, i) => i).sort((a, b) => v[b] - v[a]);
    return { nama: s.nama, ket: bobotPakai.join(' / ') + ' (%)', v, urut };
  });

  $('sensTable').innerHTML = `
    <thead><tr><th>Skenario</th>${alternatif.map((a) => `<th class="num">${esc(a.nama)}</th>`).join('')}</tr></thead>
    <tbody>
      ${hasil
        .map(
          (h) => `
        <tr><td>${h.nama}<span class="sub">${h.ket}</span></td>${h.v.map((x) => `<td class="num">${format4(x)}</td>`).join('')}</tr>`
        )
        .join('')}
    </tbody>`;

  const beda = hasil.filter((h) => h.urut.join() !== urutan.join()).map((h) => h.nama);
  $('sensCatatan').textContent = beda.length === 0
    ? 'Urutan peringkat tidak berubah pada semua skenario: ' + urutan.map((i) => alternatif[i].nama).join(', ') + '.'
    : 'Urutan peringkat berubah pada skenario: ' + beda.join(', ') + '.';
}

/* ---------- 6b. Tampilan: ringkasan survei ---------- */

function tampilkanSurvei() {
  $('survei').innerHTML = DATA_SURVEI
    .map(
      (q) => `
      <div class="item">
        <h3 class="survei-judul">${esc(q.tanya)}</h3>
        ${q.opsi
          .map(
            ([label, n]) => `
          <div class="opsi">
            <span>${esc(label)}</span>
            <div class="track"><div class="bar" style="width:${(n / JUMLAH_RESPONDEN) * 100}%"></div></div>
            <b>${n}</b>
          </div>`
          )
          .join('')}
      </div>`
    )
    .join('');
}

function tampilkanSemua() {
  tampilkanInput();
  tampilkanHasil();
}

/* ---------- 7. Aksi pengguna ---------- */

// Mengetik di kolom nama, bobot, atau nilai: hitung ulang tanpa menggambar ulang form
document.addEventListener('input', (e) => {
  const d = e.target.dataset;

  if (d.k !== undefined) {
    const kriteria = state.kriteria[Number(d.k)];
    kriteria[d.f] = d.f === 'bobot' ? angka(e.target.value) : e.target.value;
    if (d.f === 'nama') {
      document.querySelectorAll('.nilai-grid').forEach((grid) => {
        const label = grid.children[Number(d.k)];
        if (label) label.querySelector('span').textContent = e.target.value;
      });
    }
  } else if (d.a !== undefined) {
    const alt = state.alternatif[Number(d.a)];
    if (d.n !== undefined) alt.nilai[Number(d.n)] = angka(e.target.value);
    else alt.nama = e.target.value;
  } else {
    return;
  }
  tampilkanHasil();
});

// Mengganti jenis kriteria (benefit atau cost)
document.addEventListener('change', (e) => {
  const d = e.target.dataset;
  if (d.k !== undefined && d.f === 'jenis') {
    state.kriteria[Number(d.k)].jenis = e.target.value;
    tampilkanHasil();
  }
});

// Tombol hapus provider
document.addEventListener('click', (e) => {
  const indeks = e.target.dataset.hapus;
  if (indeks === undefined) return;
  state.alternatif.splice(Number(indeks), 1);
  tampilkanSemua();
});

// Tambah provider baru dengan nilai awal 0
$('addAlt').addEventListener('click', () => {
  const kolom = $('newAlt');
  const nama = kolom.value.trim();
  if (!nama) {
    kolom.focus();
    return;
  }
  state.alternatif.push({ nama, nilai: state.kriteria.map(() => 0) });
  kolom.value = '';
  tampilkanSemua();
});

// Samakan total bobot menjadi 100% (selisih pembulatan masuk ke kriteria terakhir)
$('normW').addEventListener('click', () => {
  const total = state.kriteria.reduce((t, k) => t + angka(k.bobot), 0);
  if (total > 0) {
    let terpakai = 0;
    state.kriteria.forEach((k, j) => {
      const terakhir = j === state.kriteria.length - 1;
      k.bobot = terakhir ? 100 - terpakai : Math.round((angka(k.bobot) / total) * 100);
      terpakai += k.bobot;
    });
  }
  tampilkanSemua();
});

// Kembalikan data contoh
$('reset').addEventListener('click', () => {
  state = salin(DATA_AWAL);
  tampilkanSemua();
});

// Pindah tab lewat menu bawah
document.querySelector('.nav').addEventListener('click', (e) => {
  const tombol = e.target.closest('button[data-tab]');
  if (!tombol) return;
  const tujuan = tombol.dataset.tab;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('aktif', t.id === 'tab-' + tujuan));
  document.querySelectorAll('.nav button').forEach((b) => {
    const aktif = b === tombol;
    b.classList.toggle('aktif', aktif);
    if (aktif) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0 });
});

/* ---------- 8. Mulai ---------- */

state = muatData();
tampilkanSurvei();
tampilkanSemua();