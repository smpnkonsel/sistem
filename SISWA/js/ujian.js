/* SAKTI SISWA — Ujian (daftar, hasil, kerjakan)
   Dipanggil dari HTML: Boot(()=>SAKTIUjianSiswa.render('daftar' | 'hasil' | 'kerjakan'))
   - 'kerjakan' diteruskan ke window.SAKTIUjianKerjakan (ujian-kerjakan.js, wajib dimuat sebelum file ini).
   Membutuhkan global: fs, firebase, ME (role, nis, nama, kelas).
   fs otomatis menambah awalan 'sagu_' (ujian → sagu_ujian, siswa → sagu_siswa), sama seperti modul guru.
   TAMPILAN: daftar & hasil memakai KARTU dalam grid (.sus-cards / .sus-kt). */
window.SAKTIUjianSiswa = (() => {
 const COL = 'ujian';
 /* ---- sesuaikan nama halaman dengan struktur folder siswa ---- */
 const HAL = { daftar: 'daftar.html', hasil: 'hasil.html', kerjakan: 'kerjakan.html' };
 const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
 const dt = v => v?.toDate ? v.toDate() : v ? new Date(v) : null, ms = v => dt(v)?.getTime() || 0;
 const fmt = v => { const d = dt(v); return d && !isNaN(d) ? d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-' };
 const main = () => document.getElementById('main');
 let diag = null, ticker = null;   // diag: info teknis saat galat

 const CSS = `
 .sus{--ok:#15803d;--wr:#b45309;--in:#1d4ed8;--mt:#64748b;max-width:1000px;margin:0;padding:4px 0 40px;display:grid;gap:22px}
 .sus h1{margin:0;font-size:1.6rem;font-weight:700;letter-spacing:-.01em}
 .sus h2{margin:0;font-size:1.02rem;font-weight:650}
 .sus-sub{margin:4px 0 0;color:var(--nm-muted,var(--mt));font-size:.92rem}
 .sus-tabs{display:flex;gap:6px;flex-wrap:wrap}
 .sus-tab{padding:9px 16px;border-radius:12px;text-decoration:none;color:var(--nm-muted,var(--mt));font-weight:600;font-size:.95rem}
 .sus-tab[aria-current=page]{color:var(--ok);background:var(--nm-card,transparent);box-shadow:0 1px 0 var(--nm-line,#dcdfe8)}
 .sus-grup{display:grid;gap:12px}
 .sus-gh{display:flex;align-items:baseline;gap:8px}
 .sus-gh span{color:var(--nm-muted,var(--mt));font-size:.85rem}
 .sus-open{--c:var(--ok);display:grid;gap:14px;padding:20px 22px;border-left:6px solid var(--c)}
 .sus-open h3{margin:0;font-size:1.3rem;line-height:1.25}
 .sus-open .mp{margin:2px 0 0;color:var(--nm-muted,var(--mt))}
 .sus-sisa{font-size:1.05rem;font-weight:700;color:var(--c)}
 .sus-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px 20px;margin:0}
 .sus-dl div{display:grid;gap:2px}
 .sus-dl dt{font-size:.8rem;color:var(--nm-muted,var(--mt))}
 .sus-dl dd{margin:0;font-weight:600;font-size:.95rem}
 .sus-cta{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
 .sus-cta .btn{padding:12px 22px;font-size:1rem;text-decoration:none}
 .sus-ket{text-align:right;display:grid;gap:2px;font-size:.88rem}
 .sus-ket .st{font-weight:700}
 .sus-ket a{color:var(--ok);font-weight:600;text-decoration:none}
 .sus-nilai{font-size:2.2rem;font-weight:800;line-height:1;color:var(--ok);font-variant-numeric:tabular-nums}
 .sus-kosong{padding:24px 22px;text-align:left;display:grid;gap:6px;justify-items:start}
 .sus-kosong b{font-size:1.05rem}.sus-kosong span{color:var(--nm-muted,var(--mt))}
 .sus-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
 .sus-cards>.sus-open{grid-column:1/-1}
 .sus-kt{display:flex;flex-direction:column;gap:12px;padding:16px 18px;border-top:4px solid var(--nm-line,#cbd5e1);transition:transform .15s,box-shadow .15s}
 .sus-kt:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(15,23,42,.12)}
 .sus-kt.wr{border-top-color:var(--wr)}.sus-kt.in{border-top-color:var(--in)}.sus-kt.ok{border-top-color:var(--ok)}
 .sus-kt b{display:block;font-size:1.05rem;line-height:1.3}
 .sus-kt small{color:var(--nm-muted,var(--mt));font-size:.85rem}
 .sus-kt .sus-ket{text-align:left;margin-top:auto}
 .sus-badge{align-self:flex-start;padding:2px 10px;border-radius:999px;font-size:.78rem;font-weight:700;background:rgba(100,116,139,.14);color:var(--nm-muted,var(--mt))}
 .sus-badge.wr{background:rgba(180,83,9,.14);color:var(--wr)}.sus-badge.in{background:rgba(29,78,216,.14);color:var(--in)}.sus-badge.ok{background:rgba(21,128,61,.14);color:var(--ok)}
 @media(max-width:560px){.sus h1{font-size:1.35rem}.sus-open{padding:16px}.sus-cards{grid-template-columns:1fr}}`;

 function gaya() {
  if (document.getElementById('sus-css')) return;
  const s = document.createElement('style'); s.id = 'sus-css'; s.textContent = CSS; document.head.appendChild(s);
 }
 const nav = aktif => `<nav class="sus-tabs" aria-label="Menu ujian">
  <a class="sus-tab" href="${HAL.daftar}" ${aktif === 'daftar' ? 'aria-current="page"' : ''}>Ujian saya</a>
  <a class="sus-tab" href="${HAL.hasil}" ${aktif === 'hasil' ? 'aria-current="page"' : ''}>Hasil ujian</a></nav>`;
 const kepala = (judul, sub, aktif) => `<header><h1>${judul}</h1><p class="sus-sub">${sub}</p></header>${nav(aktif)}`;
 const kosong = (judul, teks) => `<div class="card sus-kosong"><b>${esc(judul)}</b><span>${esc(teks)}</span></div>`;

 /* sisa waktu dalam kalimat singkat */
 function sisaTeks(selisih) {
  const m = Math.floor(selisih / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return d + ' hari ' + (h % 24) + ' jam';
  if (h >= 1) return h + ' jam ' + (m % 60) + ' menit';
  return Math.max(1, m) + ' menit';
 }
 function mulaiTicker() {
  clearInterval(ticker);
  const upd = () => document.querySelectorAll('.sus-sisa[data-t]').forEach(el => {
   const sel = Number(el.dataset.t) - Date.now();
   el.textContent = (el.dataset.p || '') + (sel > 0 ? sisaTeks(sel) : 'sudah berakhir');
  });
  ticker = setInterval(upd, 30000);
  if (window.SAKTIPage) SAKTIPage.onLeave(() => clearInterval(ticker));
 }

 function galat(judul, teks) {
  clearInterval(ticker);
  main().innerHTML = `<div class="sus"><div class="card sus-kosong"><b>${esc(judul)}</b><span>${esc(teks)}</span>
   ${diag ? `<small style="word-break:break-word">Info teknis: NIS ${esc(diag.nis)}, kelas sesi "${esc(diag.kelasSesi)}", kelas di data siswa "${esc(diag.kelasDok)}", langkah gagal: ${esc(diag.langkah)}, kode: ${esc(diag.kode || '-')}</small>` : ''}
   <div class="sus-cta" style="margin-top:8px"><button class="btn" type="button" onclick="window.SAKTIRouter.refresh()">Coba lagi</button></div></div></div>`;
 }

 /* ---- ambil ujian untuk kelas siswa + jawaban siswa pada tiap ujian ---- */
 async function ambilData() {
  diag = { nis: String(ME.nis || ''), kelasSesi: String(ME.kelas || ''), kelasDok: '(belum dibaca)', langkah: 'baca data siswa', kode: '' };
  // Rules membandingkan kelas ujian dengan data siswa, jadi pakai kelas dari dokumen itu
  let kelas = String(ME.kelas || '');
  try {
   const profil = await getDok('siswa',String(ME.nis),{strict:true});
   diag.kelasDok = profil ? String(profil.kelas ?? '(kosong)') : 'DOKUMEN TIDAK ADA';
   if (profil && profil.kelas) kelas = String(profil.kelas);
  } catch (e) { diag.kelasDok = 'GAGAL BACA (' + (e.code || e.message) + ')'; console.warn('Gagal membaca data siswa, memakai kelas dari sesi:', e) }
  let daftarUjian=[];
  try {
   diag.langkah = 'query ujian terbit+selesai';
   daftarUjian = await Memo.ambilTTL(`siswa:ujian:daftar:${ME.nis}:${kelas}`,20e3,async()=>{try{const q=await fs.collection(COL).where('kelas','==',kelas).where('status','in',['terbit','selesai']).get();return q.docs.map(d=>({id:d.id,...d.data()}))}catch(e){if(e.code!=='permission-denied')throw e;const q=await fs.collection(COL).where('kelas','==',kelas).where('status','==','terbit').get();return q.docs.map(d=>({id:d.id,...d.data()}))}},false,{deps:['ujian']});
  } catch (e) { diag.kode = e.code || ''; throw e }
  diag = null;
  const list = daftarUjian.filter(e => ['terbit', 'selesai'].includes(e.status));
  await Promise.all(list.map(async e => {
   try {
    e._j = await Memo.ambilTTL(`siswa:ujian:jawaban:${e.id}:${ME.nis}`,15e3,async()=>{const j=await fs.collection(COL).doc(e.id).collection('jawaban').doc(String(ME.nis)).get();return j.exists?j.data():null},false,{deps:['ujian'],persist:false});
   } catch (err) { console.warn('Gagal membaca jawaban', e.id, err); e._j = null }
  }));
  return list;
 }

 /* Nilai tampil bila guru sudah menyimpan penilaian (status 'dinilai' dan field nilai berisi angka). */
 function nilaiTampil(j) {
  if (!j || j.status !== 'dinilai') return null;
  const n = j.nilai;
  return typeof n === 'number' ? n : null;
 }

 /* ---- halaman daftar ujian ---- */
 async function daftar() {
  main().innerHTML = `<div class="sus">${kepala('Ujian saya', 'Memuat ujian…', 'daftar')}</div>`;
  const list = await ambilData(), now = Date.now();
  const G = { buka: [], datang: [], sudah: [], tutup: [] };
  list.forEach(e => {
   const st = e._j?.status;
   if (['terkumpul', 'dinilai'].includes(st)) G.sudah.push(e);
   else if (e.status === 'terbit' && now >= ms(e.mulai) && now <= ms(e.selesai)) G.buka.push(e);
   else if (e.status === 'terbit' && now < ms(e.mulai)) G.datang.push(e);
   else G.tutup.push(e);
  });
  G.buka.sort((a, b) => ms(a.selesai) - ms(b.selesai));
  G.datang.sort((a, b) => ms(a.mulai) - ms(b.mulai));
  G.sudah.sort((a, b) => ms(b.mulai) - ms(a.mulai)); G.tutup.sort((a, b) => ms(b.mulai) - ms(a.mulai));

  const link = e => `${HAL.kerjakan}?id=${encodeURIComponent(e.id)}`;
  const kartuBuka = e => {
   const lanjut = e._j?.status === 'mengerjakan';
   return `<article class="card sus-open">
    <div><h3>${esc(e.judul || 'Ujian')}</h3><p class="mp">${esc(e.mapel || '-')}</p></div>
    <div class="sus-sisa" data-t="${ms(e.selesai)}" data-p="Ditutup dalam ">Ditutup dalam ${sisaTeks(ms(e.selesai) - now)}</div>
    <dl class="sus-dl"><div><dt>Durasi mengerjakan</dt><dd>${esc(e.durasiMenit || '-')} menit</dd></div><div><dt>Dibuka</dt><dd>${fmt(e.mulai)}</dd></div><div><dt>Ditutup</dt><dd>${fmt(e.selesai)}</dd></div></dl>
    <div class="sus-cta"><a class="btn" href="${link(e)}">${lanjut ? 'Lanjutkan mengerjakan' : 'Mulai mengerjakan'}</a>${lanjut ? '<small class="sus-sub">Waktumu sudah berjalan.</small>' : ''}</div></article>`;
  };
  const baris = (e, cls, status, ekstra) => `<article class="card sus-kt ${cls}"><span class="sus-badge ${cls}">${status}</span>
   <div><b>${esc(e.judul || 'Ujian')}</b><small>${esc(e.mapel || '-')}</small></div>
   <div class="sus-ket">${ekstra}</div></article>`;
  const grup = (judul, arr, isi) => arr.length ? `<section class="sus-grup"><div class="sus-gh"><h2>${judul}</h2><span>${arr.length}</span></div><div class="sus-cards">${arr.map(isi).join('')}</div></section>` : '';

  const semua = list.length;
  main().innerHTML = `<div class="sus">${kepala('Ujian saya', 'Kelas ' + esc(ME.kelas || '-'), 'daftar')}
   ${grup('Bisa dikerjakan sekarang', G.buka, kartuBuka)}
   ${grup('Akan dibuka', G.datang, e => baris(e, 'wr', 'Dibuka ' + fmt(e.mulai), `<span class="sus-sisa" data-t="${ms(e.mulai)}" data-p="Dalam ">Dalam ${sisaTeks(ms(e.mulai) - now)}</span>`))}
   ${grup('Sudah dikumpulkan', G.sudah, e => baris(e, 'ok', 'Terkumpul', nilaiTampil(e._j) !== null ? `<a href="${HAL.hasil}">Nilai sudah keluar</a>` : '<span>Menunggu nilai dari guru</span>'))}
   ${grup('Sudah ditutup', G.tutup, e => baris(e, 'no', 'Ditutup', '<span>Tidak ada jawaban yang terkumpul</span>'))}
   ${semua ? '' : kosong('Belum ada ujian', 'Ujian dari gurumu akan muncul di sini setelah diterbitkan.')}
   ${semua && !G.buka.length && !G.datang.length ? '<p class="sus-sub">Tidak ada ujian yang bisa dikerjakan saat ini.</p>' : ''}</div>`;
  mulaiTicker();
 }

 /* ---- halaman hasil ujian ---- */
 async function hasil() {
  main().innerHTML = `<div class="sus">${kepala('Hasil ujian', 'Memuat…', 'hasil')}</div>`;
  const list = (await ambilData()).filter(e => e._j && ['terkumpul', 'dinilai'].includes(e._j.status)).sort((a, b) => ms(b._j.dikumpulkan) - ms(a._j.dikumpulkan));
  const kartu = e => {
   const j = e._j, n = nilaiTampil(j), c = n !== null ? 'ok' : 'wr';
   return `<article class="card sus-kt ${c}"><span class="sus-badge ${c}">${n !== null ? 'Sudah dinilai' : 'Menunggu nilai'}</span>
    <div><b>${esc(e.judul || 'Ujian')}</b><small>${esc(e.mapel || '-')}, dikumpulkan ${fmt(j.dikumpulkan)}</small>${j.otomatis ? '<br><small>Terkumpul otomatis karena waktu habis</small>' : ''}${n !== null && j.catatanGuru ? `<br><small>Catatan guru: ${esc(j.catatanGuru)}</small>` : ''}</div>
    ${n !== null ? `<div class="sus-ket"><span class="sus-nilai">${esc(String(n))}</span><span>Nilai</span></div>` : '<div class="sus-ket"><span>Guru sedang memeriksa jawabanmu</span></div>'}</article>`;
  };
  main().innerHTML = `<div class="sus">${kepala('Hasil ujian', 'Kelas ' + esc(ME.kelas || '-'), 'hasil')}
   ${list.length ? `<section class="sus-grup"><div class="sus-cards">${list.map(kartu).join('')}</div></section>` : kosong('Belum ada hasil', 'Hasil muncul di sini setelah kamu mengumpulkan ujian.')}</div>`;
 }

 /* ---- pintu masuk ---- */
 async function render(mode) {
  try {
   if (typeof ME === 'undefined' || !ME) throw new Error('Data pengguna belum terbaca. Silakan login ulang.');
   if (ME.role !== 'siswa') throw new Error('Halaman ini khusus siswa.');
   gaya();
   if (mode === 'kerjakan') {
    if (!window.SAKTIUjianKerjakan) throw new Error('Modul pengerjaan ujian (ujian-kerjakan.js) belum dimuat. Periksa tag <script> di halaman.');
    return await window.SAKTIUjianKerjakan.render();
   }
   if (mode === 'hasil') return await hasil();
   return await daftar();
  } catch (e) {
   console.error(e);
   if (mode === 'kerjakan' && window.SAKTIUjianKerjakan) throw e;
   galat('Halaman belum bisa dimuat', (e && e.message ? e.message + ' ' : '') + 'Jika masih gagal, periksa koneksi internet atau hubungi admin.');
  }
 }
 return { render };
})();