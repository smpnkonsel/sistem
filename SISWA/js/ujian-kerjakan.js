/* SAKTI SISWA — Mengerjakan Ujian (alur seperti remedial: petunjuk → OK → timer → navigasi soal → kumpulkan)
   Dua mode:
   1. Soal Bank Soal manual : ujian/<id>/soal (tanpa kunci), jawaban teks per nomor; dikoreksi di perangkat guru.
   2. Soal DOCX (E.soalFile) : soal dibaca langsung dari Drive (gambar, PG, PG kompleks, benar/salah, menjodohkan),
                               DINILAI OTOMATIS di perangkat siswa; nilai langsung disimpan (status 'dinilai') dan
                               tampil di halaman Hasil Ujian siswa. Guru tetap bisa mengoreksi nilai di Hasil Ujian.
   Menulis : ujian/<id>/jawaban/<nis>  (status: 'mengerjakan' → 'terkumpul' (manual) / 'dinilai' (DOCX)).
   Membutuhkan global: fs, firebase, ME (nis, nama, kelas).
   CATATAN: Firestore Rules harus mengizinkan siswa menulis status 'dinilai' dan field nilai/nilaiOtomatis/skor/benar/jumlahSoal. */
window.SAKTIUjianKerjakan = (() => {
 const COL = 'ujian';   // fs otomatis menambah awalan 'sagu_' (di Firestore menjadi sagu_ujian), sama seperti modul guru
 const $ = n => document.getElementById('kj-' + n);
 const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
 const show = n => $(n)?.classList.remove('kj-hide'), hide = n => $(n)?.classList.add('kj-hide');
 const HURUF = 'ABCDEF', DAFTAR = 'daftar.html', HASIL = 'hasil.html';   // sesuaikan dengan nama halaman siswa
 const dt = v => v?.toDate ? v.toDate() : v ? new Date(v) : null, ms = v => dt(v)?.getTime() || 0;
 const fmt = v => { const d = dt(v); return d && !isNaN(d) ? d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-' };
 const fmtT = s => Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
 const polos = h => String(h ?? '').replace(/<[^>]+>/g, '');

 let id = '', U = {}, KEY = '', E = null, Q = [], ans = [], flag = [], cur = 0, endAt = 0, mulaiMs = 0, tick = null, docx = false;
 let running = false, done = false, saved = false, otomatis = false, pel = 0, mengirim = false, timerUlang = null, terpasang = false;
 const jref = () => fs.collection(COL).doc(id).collection('jawaban').doc(U.nis);

 /* ---- model jawaban: mode DOCX (array untuk pgk & jodoh) dan mode manual (teks) ---- */
 const kosongJawab = q => q.t === 'pgk' ? [] : q.t === 'jd' ? q.l.map(() => '') : null;
 const terjawab = i => {
  const q = Q[i], a = ans[i];
  if (docx) return q.t === 'pgk' ? a.length > 0 : q.t === 'jd' ? a.every(v => v !== '') : a !== null;
  return String(a ?? '').trim() !== '';
 };
 const adaIsi = i => {
  const q = Q[i], a = ans[i];
  if (docx) return q.t === 'pgk' ? a.length > 0 : q.t === 'jd' ? a.some(v => v !== '') : a !== null;
  return String(a ?? '').trim() !== '';
 };
 const simpanLokal = () => { try { localStorage.setItem(KEY, JSON.stringify({ ans, flag, cur, mulaiMs, pel, n: Q.length })) } catch {} };
 const bacaLokal = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } };
 const hapusLokal = () => { try { localStorage.removeItem(KEY) } catch {} };

 function kerangka() {
  document.getElementById('main').innerHTML = `<div class="kj">
   <header class="kj-top"><div><b id="kj-ttl">Ujian</b><small id="kj-sub">Memuat ujian…</small></div>
    <div class="kj-hr"><span class="kj-timer kj-hide" id="kj-tmr" role="timer">Sisa waktu <b id="kj-tv">0:00:00</b></span><button class="btn2 kj-hide" id="kj-qs" type="button">Daftar soal</button></div></header>
   <div class="kj-body solo" id="kj-body">
    <aside class="kj-side kj-hide" id="kj-side" aria-label="Navigasi soal"><div class="kj-card">
     <div class="kj-who"><b id="kj-wn"></b><span id="kj-wk"></span></div>
     <h3>Progres</h3><div class="kj-pt"><div class="kj-pf" id="kj-pf"></div></div><div class="kj-pl" id="kj-pl"></div>
     <h3>Navigasi soal</h3><div class="kj-ng" id="kj-ng"></div>
     <div class="kj-lg"><span>Hijau: sudah dijawab</span><span>Bingkai kuning: ragu-ragu</span></div></div>
     <button class="btn" id="kj-bs" type="button">Kumpulkan jawaban</button></aside>
    <section id="kj-panel" aria-live="polite"><div class="kj-card">Memuat…</div></section></div></div>
   <div class="kj-mo kj-hide" id="kj-mo" role="dialog" aria-modal="true"><div class="kj-mb"><h3 id="kj-mjudul">Kumpulkan jawaban?</h3><p id="kj-mm"></p><div class="kj-ma"><button class="btn2" id="kj-no" type="button">Kembali</button><button class="btn" id="kj-yes" type="button">Ya, kumpulkan</button></div></div></div>
   <div class="kj-mo kj-hide" id="kj-intro" role="dialog" aria-modal="true"><div class="kj-mb">
    <div class="kj-info"><div><span>Mata pelajaran</span><b id="kj-im">-</b></div><div><span>Kelas</span><b id="kj-ik">-</b></div><div><span>Nama</span><b id="kj-ir">-</b></div><div><span>Waktu</span><b id="kj-ip">-</b></div></div>
    <h3>Petunjuk Mengerjakan Ujian</h3><ol>
     <li>Ujian terdiri dari <b id="kj-jq">0</b> soal.</li>
     <li>Waktu mengerjakan <b id="kj-dm">0</b> menit. Waktu <b>langsung berjalan</b> setelah kamu menekan tombol OK dan tidak dapat dihentikan.</li>
     <li id="kj-petunjukGuru" class="kj-hide"></li>
     <li>Baca petunjuk di setiap soal. Pilihan ganda kompleks boleh memilih lebih dari satu jawaban, dan menjodohkan dikerjakan dengan memilih pasangan. Jawaban boleh diubah selama waktu masih ada.</li>
     <li>Soal yang masih ragu bisa ditandai dengan tombol <b>Tandai ragu-ragu</b>.</li>
     <li>Di komputer: tekan huruf di keyboard untuk memilih jawaban dan panah kiri/kanan untuk pindah soal. Di HP: ketuk pilihan jawaban.</li>
     <li>Tekan <b>Kumpulkan jawaban</b> bila sudah selesai. Jika waktu habis, jawaban dikumpulkan otomatis.</li>
     <li>Ujian hanya dapat dikerjakan <b>satu kali</b>. <span id="kj-petNilai">Nilai diumumkan oleh guru setelah jawaban diperiksa.</span></li></ol>
    <div class="kj-ma"><button class="btn" id="kj-okb" type="button">OK, mulai mengerjakan</button></div></div></div>`;
  $('qs').onclick = () => $('side').classList.toggle('kj-hide') || $('side').classList.toggle('open', !$('side').classList.contains('kj-hide'));
  $('bs').onclick = () => { if (running) submit() };
  $('okb').onclick = mulaiUjian;
 }

 function pesan(judul, teks, ulang) {
  running = false; clearInterval(tick); ['side', 'tmr', 'qs', 'intro', 'mo'].forEach(hide); $('body').classList.add('solo');
  $('ttl').textContent = 'Ujian'; $('sub').textContent = '';
  $('panel').innerHTML = `<div class="kj-card kj-gate"><h2>${esc(judul)}</h2><p>${esc(teks)}</p><div class="kj-acts">${ulang ? '<button class="btn" id="kj-ulang" type="button">Coba lagi</button>' : ''}<a class="btn2" href="${DAFTAR}">Kembali ke daftar ujian</a></div></div>`;
  if (ulang) $('ulang').onclick = () => window.SAKTIRouter?.refresh();
 }

 /* ---- memuat soal DOCX dari Drive (sama seperti remedial / tugas online) ---- */
 function muatMammoth() {
  if (typeof mammoth !== 'undefined') return Promise.resolve();
  return new Promise((ok, gagal) => {
   const s = document.createElement('script');
   s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
   s.onload = ok; s.onerror = () => gagal(new Error('Library pembaca soal gagal dimuat. Periksa koneksi internet.'));
   document.head.appendChild(s);
  });
 }
 function keModel(s) {
  const dasar = { q: s.q, no: s.no };
  if (s.jenis === 'kompleks') return { ...dasar, t: 'pgk', opts: s.opts, correct: Array.isArray(s.correctSet) && s.correctSet.length ? s.correctSet : null };
  if (s.jenis === 'bs') return { ...dasar, t: 'bs', opts: ['Benar', 'Salah'], correct: s.correct };
  if (s.jenis === 'jodoh') {
   const r = s.kanan.map(k => k.l + '. ' + k.h);
   const correct = s.kiri.map(k => s.kanan.findIndex(x => x.l === (s.pasangan || {})[k.no]));
   return { ...dasar, t: 'jd', q: s.q || 'Jodohkan pasangan berikut.', l: s.kiri.map(k => k.h), r, correct: correct.every(i => i >= 0) ? correct : null };
  }
  return { ...s, t: 'pg' };
 }
 async function muatSoalDocx(utamakanCache) {
  let storage, parser;
  try { [storage, parser] = await Promise.all([import('../../assets/js/soal/storage.js'), import('../../assets/js/soal/parser.js')]) }
  catch (e) { console.error(e); throw new Error('Gagal memuat storage.js / parser.js di folder js/ siswa: ' + (e.message || e)) }
  await muatMammoth();
  const buffer = await storage.ambilDokumen({ sumber: E.soalSumber || 'drive', file: E.soalFile }, { utamakanCache: !!utamakanCache });
  const html = (await mammoth.convertToHtml({ arrayBuffer: buffer })).value;
  const idx = html.search(/<p[^>]*>(?:\s*<[^>]+>)*\s*#\s*(?:PGK|BS|JODOH)\b/i);
  let list;
  if (idx >= 0) {
   let khusus;
   try { khusus = await import('../../assets/js/soal/parser-khusus.js') } catch { throw new Error('Berkas assets/js/soal/parser-khusus.js tidak ditemukan.') }
   let pg = []; try { pg = parser.parseSoalBaru(html.slice(0, idx), '') } catch {}
   list = pg.map(q => ({ ...q, t: 'pg' })); list = list.concat(khusus.parseKhusus(html.slice(idx), list.length));
  } else list = parser.parseSoalBaru(html, '').map(keModel);
  list.forEach(q => { if (q.t === 'pg' && q.opts.length > 5) { q.opts = q.opts.slice(0, 5); if (q.correct !== null && q.correct >= 5) q.correct = null } });
  const semua = list.length;
  const hasil = list.filter(q => q.correct !== null && q.correct !== undefined);
  if (!semua) throw new Error('Tidak ada soal yang terbaca. Periksa format DOCX.');
  if (!hasil.length) throw new Error('Soal belum siap (kunci jawaban tidak ditemukan). Hubungi guru.');
  return hasil;
 }

 async function masuk() {
  if (!id || !U.nis) return pesan('Data belum lengkap', 'Tautan ujian tidak valid atau data siswa belum terbaca. Buka kembali dari daftar ujian.');
  try {
   const ref = fs.collection(COL).doc(id), snap = await ref.get();
   if (!snap.exists) return pesan('Ujian tidak ditemukan', 'Ujian ini tidak ada atau sudah dihapus guru.');
   E = { id, ...snap.data() }; docx = !!E.soalFile;
   if (E.status !== 'terbit') return pesan(E.status === 'selesai' ? 'Ujian sudah ditutup' : 'Ujian belum dibuka', 'Hubungi guru mata pelajaran.');
   const now = Date.now();
   if (now < ms(E.mulai)) return pesan('Ujian belum dimulai', 'Ujian dibuka pada ' + fmt(E.mulai) + '.');
   if (now > ms(E.selesai)) return pesan('Waktu ujian berakhir', 'Ujian ditutup pada ' + fmt(E.selesai) + '. Hubungi guru jika perlu.');
   const js = await jref().get(), j = js.exists ? js.data() : null;
   if (j && ['terkumpul', 'dinilai'].includes(j.status)) return pesan('Jawaban sudah dikumpulkan', 'Ujian ini hanya dapat dikerjakan satu kali. ' + (docx ? 'Nilaimu dapat dilihat di halaman Hasil ujian.' : 'Nilai diumumkan oleh guru.'));
   const lokal = bacaLokal();
   mulaiMs = (j && j.mulaiMs) || (lokal && lokal.mulaiMs) || 0;
   if (docx) Q = await muatSoalDocx(!!mulaiMs);
   else { const qs = await ref.collection('soal').orderBy('nomor').get(); Q = qs.docs.map(d => d.data()) }
   if (!Q.length) return pesan('Soal belum tersedia', 'Ujian ini belum memiliki soal. Hubungi guru.');
   siapkan();
   if (mulaiMs) {                       // melanjutkan sesi (halaman dimuat ulang)
    endAt = Math.min(mulaiMs + E.durasiMenit * 60000, ms(E.selesai));
    if (lokal && Array.isArray(lokal.ans) && lokal.ans.length === Q.length) { ans = lokal.ans; flag = lokal.flag || flag; cur = Math.min(Math.max(0, lokal.cur || 0), Q.length - 1); pel = lokal.pel || 0 }
    if (Date.now() >= endAt) { otomatis = true; return selesai() }
    running = true; startTick(); render();
   } else show('intro');
  } catch (e) {
   console.error(e); pesan('Tidak dapat memuat ujian', (e && e.message ? e.message + ' ' : '') + 'Periksa koneksi internet. Jika masih gagal, kemungkinan akunmu belum diberi izin membuka ujian ini.', true);
  }
 }

 function siapkan() {
  ans = Q.map(q => docx ? kosongJawab(q) : null); flag = Q.map(() => false); cur = 0; $('ng').innerHTML = '';
  Q.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'kj-nc'; b.textContent = i + 1; b.setAttribute('aria-label', 'Soal ' + (i + 1)); b.onclick = () => { if (!running) return; cur = i; render(); $('side').classList.remove('open') }; $('ng').appendChild(b) });
  $('ttl').textContent = E.judul;
  $('sub').textContent = Q.length + ' soal · waktu ' + E.durasiMenit + ' menit · tutup ' + fmt(E.selesai);
  $('wn').textContent = U.nama || '-'; $('wk').textContent = 'Kelas ' + (U.kelas || E.kelas) + (U.nis ? ' · NIS ' + U.nis : '');
  $('im').textContent = E.mapel || '-'; $('ik').textContent = U.kelas || E.kelas || '-'; $('ir').textContent = U.nama || '-';
  $('ip').textContent = E.durasiMenit + ' menit'; $('jq').textContent = Q.length; $('dm').textContent = E.durasiMenit;
  $('petNilai').textContent = docx ? 'Nilai dihitung otomatis dan langsung dapat dilihat di halaman Hasil ujian setelah jawaban dikumpulkan.' : 'Nilai diumumkan oleh guru setelah jawaban diperiksa.';
  if (E.petunjuk) { $('petunjukGuru').innerHTML = '<b>Dari guru:</b> ' + esc(E.petunjuk); show('petunjukGuru') }
  $('tv').textContent = fmtT(E.durasiMenit * 60); $('tmr').className = 'kj-timer';
  $('body').classList.remove('solo'); show('side'); show('tmr'); show('qs'); upd();
  $('panel').innerHTML = '<div class="kj-card">Tekan OK pada petunjuk untuk memulai ujian.</div>';
 }

 function tickFn() {
  const sisa = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  $('tv').textContent = fmtT(sisa); $('tmr').className = 'kj-timer' + (sisa <= 300 ? ' crit' : sisa <= 600 ? ' warn' : '');
  if (sisa <= 0) { hide('mo'); otomatis = true; selesai() }
 }
 function startTick() {
  clearInterval(tick); tick = setInterval(tickFn, 250); tickFn();
  // Navigasi sebagian tidak memicu beforeunload: tanyakan dulu, simpan jawaban, dan hentikan pewaktu bila pengguna tetap pergi.
  if (window.SAKTIPage) {
   SAKTIPage.cegah(() => running && !done ? 'Ujian sedang berlangsung. Jawaban tersimpan di perangkat ini, tetapi waktu tetap berjalan. Tinggalkan halaman?' : '');
   SAKTIPage.onLeave(() => { clearInterval(tick); if (running) simpanLokal(); running = false });
  }
 }

 function mulaiUjian() {
  hide('intro'); mulaiMs = Date.now(); endAt = Math.min(mulaiMs + E.durasiMenit * 60000, ms(E.selesai)); running = true; simpanLokal();
  jref().set({ nis: U.nis, nama: U.nama, kelas: U.kelas || E.kelas, status: 'mengerjakan', mulaiMs, diperbarui: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(e => console.warn('Penanda mulai belum tersimpan:', e));
  startTick(); render();
 }

 function upd() {
  const n = Q.filter((q, i) => terjawab(i)).length, f = flag.filter(Boolean).length;
  $('pf').style.width = Math.round(n / Q.length * 100) + '%';
  $('pl').textContent = n + ' dari ' + Q.length + ' soal terjawab' + (f ? ' · ' + f + ' ditandai' : '');
  $('ng').querySelectorAll('.kj-nc').forEach((b, i) => { b.classList.toggle('a', terjawab(i)); b.classList.toggle('f', flag[i]); b.classList.toggle('cur', running && !done && i === cur) });
 }

 /* ---- tampilan soal mode DOCX ---- */
 function opsiDocx(q, a) {
  if (q.t === 'jd') return q.l.map((l, j) => `<div style="display:grid;gap:6px;margin-bottom:10px"><div>${l}</div>
    <select class="kj-pj" data-j="${j}" style="padding:10px;border-radius:10px;border:1px solid var(--nm-line,#dcdfe8);background:transparent;color:inherit;font:inherit"><option value="">Pilih pasangan…</option>
    ${q.r.map((r, k) => `<option value="${k}" ${String(a[j]) === String(k) ? 'selected' : ''}>${esc(polos(r))}</option>`).join('')}</select></div>`).join('');
  const tipe = q.t === 'pgk' ? 'checkbox' : 'radio';
  return q.opts.map((o, k) => {
   const on = q.t === 'pgk' ? a.includes(k) : a === k;
   return `<label class="kj-opt ${on ? 'sel' : ''}"><input type="${tipe}" name="o" value="${k}" ${on ? 'checked' : ''}><span class="kj-ol">${q.t === 'pgk' ? (on ? '✓' : '') : HURUF[k]}</span><span>${o}</span></label>`;
  }).join('');
 }
 function renderDocx() {
  const q = Q[cur], a = ans[cur], fl = flag[cur], panel = $('panel'), i = cur;
  panel.innerHTML = `<div class="kj-card"><div class="kj-qh"><span class="kj-qn">Soal ${i + 1} <small>dari ${Q.length}</small></span><button type="button" class="kj-flag ${fl ? 'on' : ''}" id="kj-fl">${fl ? 'Ditandai ragu-ragu' : 'Tandai ragu-ragu'}</button></div>
   <p class="kj-qt">${q.q}</p>
   ${q.t === 'pgk' ? '<p class="kj-hint">Pilih semua jawaban yang benar.</p>' : ''}${q.t === 'jd' ? '<p class="kj-hint">Pilih pasangan yang tepat untuk setiap pernyataan.</p>' : ''}
   <fieldset class="kj-opts">${opsiDocx(q, a)}</fieldset>
   <div class="kj-nb"><button class="btn2" id="kj-pv" type="button" ${i ? '' : 'disabled'}>Sebelumnya</button><button class="btn" id="kj-nx" type="button">${i === Q.length - 1 ? 'Ke ringkasan' : 'Berikutnya'}</button></div></div>`;
  panel.querySelectorAll('input[name=o]').forEach(inp => inp.onchange = () => {
   ans[i] = q.t === 'pgk' ? [...panel.querySelectorAll('input[name=o]:checked')].map(x => Number(x.value)).sort((x, y) => x - y) : Number(inp.value);
   panel.querySelectorAll('.kj-opt').forEach((lb, k) => {
    const on = q.t === 'pgk' ? ans[i].includes(k) : ans[i] === k;
    lb.classList.toggle('sel', on); if (q.t === 'pgk') lb.querySelector('.kj-ol').textContent = on ? '✓' : '';
   });
   upd(); simpanLokal();
  });
  panel.querySelectorAll('select.kj-pj').forEach(sel => sel.onchange = () => { ans[i][Number(sel.dataset.j)] = sel.value; upd(); simpanLokal() });
 }

 /* ---- tampilan soal mode manual ---- */
 function renderManual() {
  const q = Q[cur], a = ans[cur], panel = $('panel');
  const isi = q.tipe === 'pilihan_ganda'
   ? `<fieldset class="kj-opts"><legend class="kj-hint">Pilih satu jawaban.</legend>${(q.opsi || []).map((o, k) => { const on = String(a) === String(o.id); return `<label class="kj-opt ${on ? 'sel' : ''}"><input type="radio" name="o" value="${esc(o.id)}" ${on ? 'checked' : ''}><span class="kj-ol">${HURUF[k] || k + 1}</span><span>${esc(o.teks)}</span></label>` }).join('')}</fieldset>`
   : `<p class="kj-hint">Tulis jawabanmu pada kotak berikut.</p><textarea id="kj-ur" rows="8" maxlength="8000" placeholder="Tulis jawaban...">${esc(a || '')}</textarea>`;
  panel.innerHTML = `<div class="kj-card"><div class="kj-qh"><span class="kj-qn">Soal ${cur + 1} <small>dari ${Q.length}</small></span><button type="button" class="kj-flag ${flag[cur] ? 'on' : ''}" id="kj-fl">${flag[cur] ? 'Ditandai ragu-ragu' : 'Tandai ragu-ragu'}</button></div>
   <p class="kj-qt">${esc(q.pertanyaan)}</p>${isi}
   <div class="kj-nb"><button class="btn2" id="kj-pv" type="button" ${cur ? '' : 'disabled'}>Sebelumnya</button><button class="btn" id="kj-nx" type="button">${cur === Q.length - 1 ? 'Ke ringkasan' : 'Berikutnya'}</button></div></div>`;
  panel.querySelectorAll('input[name=o]').forEach(inp => inp.onchange = () => { ans[cur] = inp.value; upd(); simpanLokal(); panel.querySelectorAll('.kj-opt').forEach(l => l.classList.toggle('sel', l.querySelector('input').checked)) });
  const ur = $('ur'); if (ur) ur.oninput = () => { ans[cur] = ur.value; upd(); simpanLokal() };
 }

 function render() {
  if (done) return;
  if (docx) renderDocx(); else renderManual();
  $('fl').onclick = () => { flag[cur] = !flag[cur]; render(); simpanLokal() };
  $('pv').onclick = () => { cur--; render() };
  $('nx').onclick = () => { if (cur === Q.length - 1) submit(); else { cur++; render() } };
  upd(); simpanLokal(); window.scrollTo({ top: 0 });
 }
 function pilihHuruf(k) {
  const q = Q[cur];
  if (docx ? !(['pg', 'bs', 'pgk'].includes(q.t) && k < q.opts.length) : !(q.tipe === 'pilihan_ganda' && k < (q.opsi || []).length)) return;
  const el = $('panel').querySelectorAll('input[name=o]')[k]; if (!el) return;
  el.checked = docx && q.t === 'pgk' ? !el.checked : true; el.dispatchEvent(new Event('change'));
 }

 function pasangPenjaga() {
  if (terpasang) return; terpasang = true;
  addEventListener('keydown', e => {
   if (!running || !$('mo') || !$('mo').classList.contains('kj-hide') || !$('intro').classList.contains('kj-hide')) return;
   if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) { e.preventDefault(); return }
   if (['TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
   const k = 'abcdef'.indexOf(e.key.toLowerCase());
   if (e.key.length === 1 && k >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) return pilihHuruf(k);
   if (e.key === 'ArrowRight' && cur < Q.length - 1) { cur++; render() }
   if (e.key === 'ArrowLeft' && cur > 0) { cur--; render() }
  });
  addEventListener('beforeunload', e => { if (running) { e.preventDefault(); e.returnValue = '' } });
  document.addEventListener('visibilitychange', () => { if (running && document.hidden) { pel++; simpanLokal() } });
  addEventListener('online', () => { if (done && !saved) kirim() });
 }

 function konfirmasi(teks, fn) {
  $('mm').textContent = teks; show('mo');
  const off = () => { hide('mo'); $('yes').onclick = null; $('no').onclick = null };
  $('yes').onclick = () => { off(); fn() }; $('no').onclick = off;
 }
 function submit() {
  const k = Q.filter((q, i) => !terjawab(i)).length, f = flag.filter(Boolean).length, p = [];
  if (k) p.push('masih ada ' + k + ' soal belum dijawab'); if (f) p.push(f + ' soal ditandai ragu-ragu');
  konfirmasi(p.length ? 'Perhatian: ' + p.join(' dan ') + '. Tetap kumpulkan jawaban?' : 'Semua soal sudah dijawab. Kumpulkan sekarang? Jawaban tidak bisa diubah lagi.', selesai);
 }

 /* ---- penilaian otomatis mode DOCX ---- */
 function skorSoal(q, a) {
  if (q.t === 'pgk') { const b = a.filter(v => q.correct.includes(v)).length; return Math.max(0, b - (a.length - b)) / q.correct.length }
  if (q.t === 'jd') return q.l.filter((_, j) => a[j] !== '' && Number(a[j]) === q.correct[j]).length / q.l.length;
  return a === q.correct ? 1 : 0;
 }
 function hitung() {
  let total = 0, benar = 0;
  Q.forEach((q, i) => { const s = skorSoal(q, ans[i]); total += s; if (s === 1) benar++ });
  return { benar, tot: Q.length, skor: Math.round(total * 100) / 100, nilai: Q.length ? Math.round(total / Q.length * 10000) / 100 : 0 };
 }

 function selesai() {
  if (done) return;
  clearInterval(tick); running = false; done = true; ['tmr', 'side', 'qs', 'mo'].forEach(hide); $('body').classList.add('solo'); simpanLokal();
  const ket = docx ? 'Nilaimu dihitung otomatis dan dapat dilihat di halaman Hasil ujian.' : 'Nilai akan diumumkan guru setelah jawaban diperiksa.';
  $('panel').innerHTML = `<div class="kj-card kj-gate"><h2>${otomatis ? 'Waktu habis' : 'Ujian selesai'}</h2><p>${otomatis ? 'Jawabanmu dikumpulkan otomatis.' : 'Jawabanmu sedang dikirim.'} ${ket}</p><div class="kj-note" id="kj-sv"></div><div class="kj-acts"><button class="btn2 kj-hide" id="kj-rt" type="button">Kirim ulang</button>${docx ? `<a class="btn2" href="${HASIL}">Lihat hasil ujian</a>` : ''}<a class="btn" href="${DAFTAR}">Kembali ke daftar ujian</a></div></div>`;
  $('rt').onclick = kirim; kirim();
 }
 const setSv = (cls, t, retry) => { const el = $('sv'); if (el) { el.className = 'kj-note ' + cls; el.textContent = t } $('rt')?.classList.toggle('kj-hide', !retry) };

 async function kirim() {
  if (mengirim || saved) return; mengirim = true; clearTimeout(timerUlang); setSv('', 'Mengirim jawaban...');
  const ts = firebase.firestore.FieldValue.serverTimestamp();
  let data, h = null;
  if (docx) {
   h = hitung();
   // nilai langsung diisi agar tampil di halaman Hasil ujian siswa; nilaiOtomatis disimpan sebagai pembanding bagi guru
   data = { jawaban: {}, jawabanSoal: JSON.stringify(ans), skor: h.skor, jumlahSoal: h.tot, benar: h.benar, nilaiOtomatis: h.nilai, nilai: h.nilai };
  } else {
   const jawaban = {}; Q.forEach((q, i) => { if (adaIsi(i)) jawaban[q.nomor] = String(ans[i]).trim() });
   data = { jawaban };
  }
  try {
   await jref().set({ nis: U.nis, nama: U.nama, kelas: U.kelas || E.kelas, ...data, status: docx ? 'dinilai' : 'terkumpul', mulaiMs, pelanggaran: pel, otomatis, dikumpulkan: ts, diperbarui: ts }, { merge: true });
   saved = true; hapusLokal();
   if(typeof Memo!=='undefined')Memo.buang('siswa:ujian:jawaban');
   setSv('ok', h ? 'Jawaban tersimpan. Nilaimu: ' + h.nilai + ' (benar sempurna ' + h.benar + ' dari ' + h.tot + ' soal).' : 'Jawaban tersimpan. Terima kasih.');
  } catch (e) {
   console.error(e); setSv('err', 'Jawaban belum terkirim. Mencoba lagi otomatis; periksa internet bila masih gagal. Jangan tutup halaman ini.', true);
   timerUlang = setTimeout(() => { if (!saved) kirim() }, 20000);
  }
  mengirim = false;
 }

 async function render0() {
  if (ME.role !== 'siswa') throw Error('Halaman ini khusus siswa.');
  id = new URLSearchParams(location.search).get('id') || '';
  U = { nis: String(ME.nis || ''), nama: ME.nama || '', kelas: ME.kelas || '' };
  KEY = 'ujian-siswa:' + id + ':' + U.nis;
  E = null; Q = []; ans = []; flag = []; cur = 0; running = false; done = false; saved = false; otomatis = false; pel = 0; mengirim = false; docx = false;
  kerangka(); pasangPenjaga(); await masuk();
 }
 return { render: render0 };
})();