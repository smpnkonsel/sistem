/* SAKTI SISWA — Mengerjakan Tugas
   Membaca : tugas_online/<id>
   Menulis : tugas_online/<id>/pengumpulan/<nis>  (dibaca guru di Pengumpulan & Nilai)
   Dua mode:
   1. Tugas biasa  : jawaban teks dan/atau tautan berkas, satu kali kirim.
   2. Tugas soal   : bila dokumen tugas punya soalFile (DOCX Google Drive), soal dikerjakan
                     seperti remedial (timer, navigasi, tanda ragu-ragu), dinilai otomatis, satu kali kirim.
   Setelah dikirim (atau dinilai) jawaban terkunci.
   Field tugas_online untuk mode 2: soalFile (ID Drive), soalSumber (bawaan 'drive'), menit (opsional).
   Membutuhkan global: fs, firebase, ME (nis, nama, kelas). */
window.SAKTITugasKerjakan = (() => {
 const $ = n => document.getElementById('kj-' + n);
 const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
 const DAFTAR = 'daftar.html';
 const HURUF = 'ABCDEF';
 const dt = v => v?.toDate ? v.toDate() : v ? new Date(v) : null, ms = v => dt(v)?.getTime() || 0;
 const fmt = v => { const d = dt(v); return d && !isNaN(d) ? d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-' };
 const fmtT = s => Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
 const polos = h => String(h ?? '').replace(/<[^>]+>/g, '');
 let id = '', U = {}, KEY = '', T = null, prior = null;
 let Q = [], st = null, endAt = 0, tick = null, running = false, hasilTunda = null;
 const tref = () => fs.collection('tugas_online').doc(id), pref = () => tref().collection('pengumpulan').doc(U.nis);
 const bacaLokal = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } };
 const simpanLokal = d => { try { localStorage.setItem(KEY, JSON.stringify(d)) } catch {} };
 const hapusLokal = () => { try { localStorage.removeItem(KEY) } catch {} };
 // Hanya https yang diterima (mencegah javascript: dan sejenisnya).
 const linkAman = u => { try { return new URL(u).protocol === 'https:' } catch { return false } };

 function kerangka() {
  document.getElementById('main').innerHTML = `<div class="kj">
   <header class="kj-top"><div><b id="kj-ttl">Tugas</b><small id="kj-sub">Memuat tugas…</small></div>
    <div class="kj-hr"><span class="kj-timer kj-hide" id="kj-tmr" role="timer">Sisa waktu <b id="kj-tv">0:00:00</b></span><button class="btn2 kj-hide" id="kj-qs" type="button">Daftar soal</button></div></header>
   <section id="kj-panel" aria-live="polite"><div class="kj-card">Memuat…</div></section></div>
   <div class="kj-mo kj-hide" id="kj-mo" role="dialog" aria-modal="true"><div class="kj-mb"><h3 id="kj-mj">Kumpulkan tugas?</h3><p id="kj-mm"></p><div class="kj-ma"><button class="btn2" id="kj-no" type="button">Kembali</button><button class="btn" id="kj-yes" type="button">Ya, kumpulkan</button></div></div></div>`;
 }
 function pesan(judul, teks, ulang) {
  clearInterval(tick); running = false;
  $('mo').classList.add('kj-hide'); $('tmr').classList.add('kj-hide'); $('qs').classList.add('kj-hide'); $('sub').textContent = '';
  $('panel').innerHTML = `<div class="kj-card kj-gate"><h2>${esc(judul)}</h2><p>${esc(teks)}</p><div class="kj-acts">${ulang ? '<button class="btn" id="kj-ulang" type="button">Coba lagi</button>' : ''}<a class="btn2" href="${DAFTAR}">Kembali ke daftar tugas</a></div></div>`;
  if (ulang) $('ulang').onclick = () => window.SAKTIRouter?.refresh();
 }
 function konfirmasi(teks, fn, judul) {
  $('mj').textContent = judul || 'Kumpulkan tugas?';
  $('mm').textContent = teks; $('mo').classList.remove('kj-hide');
  const off = () => { $('mo').classList.add('kj-hide'); $('yes').onclick = null; $('no').onclick = null };
  $('yes').onclick = () => { off(); fn() }; $('no').onclick = off;
 }
 const setSv = (cls, t) => { const el = $('sv'); if (!el) return; el.className = 'kj-note ' + cls + (t ? '' : ' kj-hide'); el.textContent = t };

 // Hanya menulis jika belum pernah dikumpulkan (mis. dari HP atau tab lain).
 async function simpanSekali(data) {
  const ref = pref();
  await fs.runTransaction(async tx => {
   if (!(await tx.get(ref)).exists) tx.set(ref, data);
  });
  // Tulisan sudah berhasil; kegagalan membaca ulang tidak dianggap gagal kirim.
  try { prior = (await ref.get()).data() }
  catch (e) { console.warn(e); prior = { ...data, dikumpulkan: new Date() } }
  hapusLokal();
  if(typeof Memo!=='undefined')Memo.buang('siswa:tugas:pengumpulan');
 }

 async function masuk() {
  if (!id || !U.nis) return pesan('Data belum lengkap', 'Tautan tugas tidak valid atau data siswa belum terbaca. Buka kembali dari daftar tugas.');
  try {
   const s = await tref().get();
   if (!s.exists) return pesan('Tugas tidak ditemukan', 'Tugas ini tidak ada atau sudah dihapus guru.');
   T = { id, ...s.data() };
   if (T.status !== 'terbit') return pesan(T.status === 'ditutup' ? 'Tugas sudah ditutup' : 'Tugas belum dibuka', 'Hubungi guru mata pelajaran.');
   const p = await pref().get(); prior = p.exists ? p.data() : null;
  } catch (e) {
   console.error(e); return pesan('Tidak dapat memuat tugas', 'Periksa koneksi internet. Jika masih gagal, kemungkinan akunmu belum diberi izin membuka tugas ini. (' + (e.code || e.message || 'error') + ')', true);
  }
  if (T.soalFile) return soalMasuk();
  tampil();
 }

 /* =================== MODE 1: TUGAS BIASA (teks / tautan) =================== */
 function tampil() {
  const lewat = Date.now() > ms(T.batasWaktu), dinilai = !!prior && prior.status === 'dinilai';
  const kunci = !!prior || lewat;   // sudah dikirim = terkunci
  $('ttl').textContent = T.judul;
  $('sub').textContent = T.mapel + ' · Kelas ' + (U.kelas || T.kelas) + ' · Batas ' + fmt(T.batasWaktu) + ' · ' + (T.nilaiMaks || 100) + ' poin';
  const lokal = prior ? {} : bacaLokal() || {};
  const jw = prior ? prior.jawaban || '' : lokal.jawaban || '';
  const lk = prior ? prior.linkJawaban || '' : lokal.link || '';
  const status = prior
   ? `<p class="kj-hint">${dinilai ? 'Sudah dinilai: <b>' + esc(prior.nilai) + ' / ' + esc(T.nilaiMaks || 100) + '</b>' : 'Terkumpul pada ' + fmt(prior.dikumpulkan) + '. Jawaban sudah terkunci.'}</p>${dinilai && prior.umpanBalik ? `<p class="kj-hint"><b>Umpan balik guru:</b> ${esc(prior.umpanBalik)}</p>` : ''}`
   : (lewat ? '<p class="kj-hint">Batas pengumpulan sudah lewat.</p>' : '');
  $('panel').innerHTML = `<div class="kj-card">${status}
   <p class="kj-qt" style="white-space:pre-wrap">${esc(T.deskripsi || '')}</p>
   ${T.linkMateri && linkAman(T.linkMateri) ? `<p><a href="${esc(T.linkMateri)}" target="_blank" rel="noopener">Buka bahan / lampiran dari guru</a></p>` : ''}
   <p class="kj-hint"><b>Jawabanmu</b></p>
   <textarea id="kj-jw" rows="9" maxlength="8000" ${kunci ? 'disabled' : ''} placeholder="Tulis jawaban di sini...">${esc(jw)}</textarea>
   <p class="kj-hint" style="margin-top:12px"><b>Tautan berkas jawaban (opsional)</b>, misalnya Google Drive dengan akses "siapa saja yang memiliki link"</p>
   <input id="kj-lk" type="url" maxlength="1000" ${kunci ? 'disabled' : ''} value="${esc(lk)}" placeholder="https://...">
   <div class="kj-note kj-hide" id="kj-sv" style="margin-top:12px"></div>
   <div class="kj-nb"><a class="btn2" href="${DAFTAR}">Kembali</a>${kunci ? '' : '<button class="btn" id="kj-kirim" type="button">Kumpulkan tugas</button>'}</div></div>`;
  if (kunci) return;
  const catat = () => simpanLokal({ jawaban: $('jw').value, link: $('lk').value });
  $('jw').oninput = catat; $('lk').oninput = catat;
  $('kirim').onclick = () => {
   const j = $('jw').value.trim(), l = $('lk').value.trim();
   if (!j && !l) return setSv('err', 'Isi jawaban atau tautan berkas terlebih dahulu.');
   if (l && !linkAman(l)) return setSv('err', 'Tautan harus diawali https://');
   setSv('', '');
   konfirmasi('Jawaban tidak bisa diubah setelah dikirim. Kumpulkan sekarang?', () => kirim(j, l));
  };
 }

 async function kirim(j, l) {
  const b = $('kirim'); b.disabled = true; setSv('', 'Mengirim...');
  if (Date.now() > ms(T.batasWaktu)) { b.disabled = false; return setSv('err', 'Batas pengumpulan sudah lewat.') }
  const ts = firebase.firestore.FieldValue.serverTimestamp();
  try {
   await simpanSekali({ nis: U.nis, nama: U.nama, kelas: U.kelas || T.kelas, jawaban: j, linkJawaban: l, status: 'terkumpul', dikumpulkan: ts, diperbarui: ts });
   tampil(); setSv('ok', 'Tugas sudah terkumpul.');
  } catch (e) {
   console.error(e); b.disabled = false; setSv('err', 'Gagal mengirim: ' + (e.message || e.code) + '. Jawabanmu tetap tersimpan di perangkat ini; coba lagi.');
  }
 }

 /* =================== MODE 2: TUGAS SOAL (DOCX Drive, cara remedial) =================== */
 const kosongJawab = q => q.t === 'pgk' ? [] : q.t === 'jd' ? q.l.map(() => '') : null;
 const terjawab = (q, a) => q.t === 'pgk' ? a.length > 0 : q.t === 'jd' ? a.every(v => v !== '') : a !== null;

 function muatMammoth() {
  if (typeof mammoth !== 'undefined') return Promise.resolve();
  return new Promise((ok, gagal) => {
   const s = document.createElement('script');
   s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
   s.onload = ok; s.onerror = () => gagal(new Error('Library pembaca soal gagal dimuat. Periksa koneksi internet.'));
   document.head.appendChild(s);
  });
 }

 // Ubah hasil parser.js ke model soal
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

 async function muatSoal(utamakanCache) {
  let storage, parser;
  try { [storage, parser] = await Promise.all([import('../../assets/js/soal/storage.js'), import('../../assets/js/soal/parser.js')]) }
  catch (e) { console.error(e); throw new Error('Gagal memuat storage.js / parser.js di folder js/ siswa: ' + (e.message || e)) }
  await muatMammoth();
  const buffer = await storage.ambilDokumen({ sumber: T.soalSumber || 'drive', file: T.soalFile }, { utamakanCache: !!utamakanCache });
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
  Q = list.filter(q => q.correct !== null && q.correct !== undefined);
  if (!semua) throw new Error('Tidak ada soal yang terbaca. Periksa format DOCX.');
  if (!Q.length) throw new Error('Soal belum siap (kunci jawaban tidak ditemukan). Hubungi guru.');
  st = { cur: 0, ans: Q.map(kosongJawab), flag: Q.map(() => false), done: false, otomatis: false };
 }

 function skorSoal(q, a) {
  if (q.t === 'pgk') { const b = a.filter(v => q.correct.includes(v)).length; return Math.max(0, b - (a.length - b)) / q.correct.length }
  if (q.t === 'jd') return q.l.filter((_, j) => a[j] !== '' && Number(a[j]) === q.correct[j]).length / q.l.length;
  return a === q.correct ? 1 : 0;
 }
 function hitung() {
  let total = 0, benar = 0, salah = 0, kosong = 0;
  Q.forEach((q, i) => {
   const a = st.ans[i], dj = terjawab(q, a); if (!dj) kosong++;
   const s = skorSoal(q, a); total += s;
   if (s === 1) benar++; else if (dj) salah++;
  });
  return { benar, salah, kosong, tot: Q.length, skor: Math.round(total * 100) / 100 };
 }
 const nilaiDari = (skor, tot) => tot ? Math.round(skor / tot * (Number(T.nilaiMaks) || 100) * 100) / 100 : 0;

 const simpanSesi = () => simpanLokal({ soal: true, mulai: true, endAt, ans: st.ans, flag: st.flag, cur: st.cur, done: st.done, otomatis: st.otomatis, n: Q.length });

 async function soalMasuk() {
  $('ttl').textContent = T.judul;
  $('sub').textContent = T.mapel + ' · Kelas ' + (U.kelas || T.kelas) + ' · Batas ' + fmt(T.batasWaktu);
  if (prior) return tampilHasil();   // sudah dikumpulkan / dinilai
  const lokal = bacaLokal(), lewat = Date.now() > ms(T.batasWaktu);
  if (lewat && !(lokal && lokal.soal && lokal.done)) return pesan('Batas pengumpulan sudah lewat', 'Hubungi guru mata pelajaran bila perlu.');
  try { await muatSoal(!!(lokal && lokal.soal)) }
  catch (e) { console.error(e); return pesan('Soal belum dapat dimuat', e.message || 'Gagal memuat dokumen soal.', true) }
  // Lanjutkan sesi yang terputus (halaman dimuat ulang)
  if (lokal && lokal.soal && lokal.mulai && Array.isArray(lokal.ans) && lokal.n === Q.length) {
   st.ans = lokal.ans; st.cur = Math.min(Math.max(0, lokal.cur || 0), Q.length - 1);
   if (Array.isArray(lokal.flag) && lokal.flag.length === Q.length) st.flag = lokal.flag;
   endAt = Number(lokal.endAt) || 0; st.otomatis = !!lokal.otomatis;
   if (lokal.done || Date.now() >= endAt) { if (!lokal.done) st.otomatis = true; return selesaiSoal() }
   return mulaiSoal(true);
  }
  intro();
 }

 function intro() {
  const menit = Number(T.menit) > 0 ? Math.round(Number(T.menit)) : 0;
  $('panel').innerHTML = `<div class="kj-card"><div class="kj-info">
    <div><span>Mata pelajaran</span><b>${esc(T.mapel)}</b></div><div><span>Kelas</span><b>${esc(U.kelas || T.kelas)}</b></div>
    <div><span>Nama</span><b>${esc(U.nama)}</b></div><div><span>Jumlah soal</span><b>${Q.length}</b></div>
    <div><span>Waktu</span><b>${menit ? menit + ' menit' : 'sampai batas pengumpulan'}</b></div></div>
   <h3>Petunjuk</h3><ol class="kj-hint" style="font-size:13px;line-height:1.6;padding-left:20px">
    <li>Waktu <b>langsung berjalan</b> setelah menekan tombol mulai dan tidak dapat dihentikan.</li>
    <li>Jawaban boleh diubah selama belum dikumpulkan dan waktu masih ada. Soal yang ragu bisa ditandai lalu dicek lewat navigasi soal.</li>
    <li>Tekan <b>Kumpulkan jawaban</b> bila selesai. Jika waktu habis, jawaban dikumpulkan otomatis.</li>
    <li>Tugas ini hanya dapat dikumpulkan <b>satu kali</b>.</li></ol>
   <div class="kj-nb"><a class="btn2" href="${DAFTAR}">Kembali</a><button class="btn" id="kj-mulai" type="button">Mulai mengerjakan</button></div></div>`;
  $('mulai').onclick = () => mulaiSoal(false);
 }

 function mulaiSoal(lanjut) {
  if (!lanjut) {
   const batas = ms(T.batasWaktu), dur = Number(T.menit) > 0 ? Date.now() + Number(T.menit) * 60000 : batas;
   endAt = batas ? Math.min(dur || batas, batas) : dur;
   if (endAt <= Date.now()) return pesan('Batas pengumpulan sudah lewat', 'Hubungi guru mata pelajaran bila perlu.');
  }
  running = true; simpanSesi();
  $('tmr').classList.remove('kj-hide'); $('qs').classList.remove('kj-hide');
  $('qs').onclick = () => { const s = $('side'); if (s) s.classList.toggle('open') };
  $('sub').textContent = Q.length + ' soal · ' + T.mapel + ' · Kelas ' + (U.kelas || T.kelas);
  clearInterval(tick); tick = setInterval(tickFn, 500);
  if (window.SAKTIPage) {
   SAKTIPage.cegah(() => running ? 'Pengerjaan tugas sedang berlangsung. Jawaban tersimpan di perangkat ini, tetapi waktu tetap berjalan. Tinggalkan halaman?' : '');
   SAKTIPage.onLeave(() => { clearInterval(tick); if (running) simpanSesi(); running = false });
  }
  rangka(); tickFn();
 }
 function tickFn() {
  const sisa = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  $('tv').textContent = fmtT(sisa);
  $('tmr').className = 'kj-timer' + (sisa <= 300 ? ' crit' : sisa <= 600 ? ' warn' : '');
  if (sisa <= 0) { $('mo').classList.add('kj-hide'); st.otomatis = true; selesaiSoal() }
 }
 addEventListener('beforeunload', e => { if (running) { e.preventDefault(); e.returnValue = '' } });

 function rangka() {
  $('panel').innerHTML = `<div class="kj-body"><aside class="kj-side" id="kj-side">
    <div class="kj-card"><div class="kj-who"><b>${esc(U.nama)}</b><span>Kelas ${esc(U.kelas || T.kelas)} · NIS ${esc(U.nis)}</span></div>
     <h3>Progres</h3><div class="kj-pt"><div class="kj-pf" id="kj-pf"></div></div><div class="kj-pl" id="kj-pl"></div>
     <h3>Navigasi soal</h3><div class="kj-ng" id="kj-ng">${Q.map((_, i) => `<button type="button" class="kj-nc" data-n="${i}" aria-label="Soal ${i + 1}">${i + 1}</button>`).join('')}</div>
     <div class="kj-lg"><span>Hijau: sudah dijawab</span><span>Bingkai kuning: ragu-ragu</span></div></div>
    <button class="btn" id="kj-bs" type="button">Kumpulkan jawaban</button></aside>
   <div id="kj-soal"></div></div>`;
  $('ng').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; st.cur = Number(b.dataset.n); gambar(); $('side').classList.remove('open') };
  $('bs').onclick = ajukan;
  gambar();
 }

 function opsiHTML(q, a) {
  if (q.t === 'jd') return q.l.map((l, j) => `<div style="display:grid;gap:6px;margin-bottom:10px"><div>${l}</div>
    <select class="kj-pj" data-j="${j}" style="padding:10px;border-radius:10px;border:1px solid var(--nm-line,#dcdfe8);background:transparent;color:inherit;font:inherit"><option value="">Pilih pasangan…</option>
    ${q.r.map((r, k) => `<option value="${k}" ${String(a[j]) === String(k) ? 'selected' : ''}>${esc(polos(r))}</option>`).join('')}</select></div>`).join('');
  const tipe = q.t === 'pgk' ? 'checkbox' : 'radio';
  return q.opts.map((o, k) => {
   const on = q.t === 'pgk' ? a.includes(k) : a === k;
   return `<label class="kj-opt ${on ? 'sel' : ''}"><input type="${tipe}" name="kj-o" value="${k}" ${on ? 'checked' : ''}><span class="kj-ol">${q.t === 'pgk' ? (on ? '✓' : '') : HURUF[k]}</span><span>${o}</span></label>`;
  }).join('');
 }

 function gambar() {
  const i = st.cur, q = Q[i], a = st.ans[i], fl = st.flag[i], box = $('soal');
  box.innerHTML = `<div class="kj-card"><div class="kj-qh"><span class="kj-qn">Soal ${i + 1} <small>dari ${Q.length}</small></span>
    <button type="button" class="kj-flag ${fl ? 'on' : ''}" id="kj-fl">${fl ? 'Ditandai ragu-ragu' : 'Tandai ragu-ragu'}</button></div>
   <p class="kj-qt">${q.q}</p>
   ${q.t === 'pgk' ? '<p class="kj-hint">Pilih semua jawaban yang benar.</p>' : ''}${q.t === 'jd' ? '<p class="kj-hint">Pilih pasangan yang tepat untuk setiap pernyataan.</p>' : ''}
   <fieldset class="kj-opts">${opsiHTML(q, a)}</fieldset>
   <div class="kj-nb"><button class="btn2" id="kj-pv" type="button" ${i ? '' : 'disabled'}>Sebelumnya</button><button class="btn" id="kj-nx" type="button">${i === Q.length - 1 ? 'Ke ringkasan' : 'Berikutnya'}</button></div></div>`;
  box.querySelectorAll('input[name=kj-o]').forEach(inp => inp.onchange = () => {
   st.ans[i] = q.t === 'pgk' ? [...box.querySelectorAll('input[name=kj-o]:checked')].map(x => Number(x.value)).sort((x, y) => x - y) : Number(inp.value);
   box.querySelectorAll('.kj-opt').forEach((lb, k) => {
    const on = q.t === 'pgk' ? st.ans[i].includes(k) : st.ans[i] === k;
    lb.classList.toggle('sel', on); if (q.t === 'pgk') lb.querySelector('.kj-ol').textContent = on ? '✓' : '';
   });
   perbarui(); simpanSesi();
  });
  box.querySelectorAll('select.kj-pj').forEach(sel => sel.onchange = () => { st.ans[i][Number(sel.dataset.j)] = sel.value; perbarui(); simpanSesi() });
  $('fl').onclick = () => { st.flag[i] = !st.flag[i]; $('fl').classList.toggle('on', st.flag[i]); $('fl').textContent = st.flag[i] ? 'Ditandai ragu-ragu' : 'Tandai ragu-ragu'; perbarui(); simpanSesi() };
  $('pv').onclick = () => { st.cur--; gambar() };
  $('nx').onclick = () => { if (i === Q.length - 1) ajukan(); else { st.cur++; gambar() } };
  perbarui(); simpanSesi();
  window.scrollTo({ top: 0 });
 }
 function perbarui() {
  const dj = Q.filter((q, i) => terjawab(q, st.ans[i])).length, rg = st.flag.filter(Boolean).length;
  $('pf').style.width = Math.round(dj / Q.length * 100) + '%';
  $('pl').textContent = dj + ' dari ' + Q.length + ' soal terjawab' + (rg ? ' · ' + rg + ' ditandai' : '');
  $('ng').querySelectorAll('.kj-nc').forEach((b, i) => { b.classList.toggle('a', terjawab(Q[i], st.ans[i])); b.classList.toggle('f', st.flag[i]); b.classList.toggle('cur', i === st.cur) });
 }
 function ajukan() {
  const kosong = Q.filter((q, i) => !terjawab(q, st.ans[i])).length, rg = st.flag.filter(Boolean).length, m = [];
  if (kosong) m.push('masih ada ' + kosong + ' soal belum dijawab'); if (rg) m.push(rg + ' soal ditandai ragu-ragu');
  konfirmasi(m.length ? 'Perhatian: ' + m.join(' dan ') + '. Tetap kumpulkan jawaban?' : 'Semua soal sudah dijawab. Kumpulkan sekarang? Jawaban tidak bisa diubah lagi.', selesaiSoal, 'Kumpulkan jawaban?');
 }

 function selesaiSoal() {
  if (st.done && !running && hasilTunda) return;
  clearInterval(tick); running = false; st.done = true; simpanSesi();
  $('tmr').classList.add('kj-hide'); $('qs').classList.add('kj-hide');
  const h = hitung();
  hasilTunda = { jawabanSoal: JSON.stringify(st.ans), skor: h.skor, jumlahSoal: h.tot, benar: h.benar, nilaiOtomatis: nilaiDari(h.skor, h.tot), durasi: Math.max(0, Math.round((Date.now() - (endAt - (Number(T.menit) > 0 ? Number(T.menit) * 60000 : 0))) / 1000)) || 0 };
  kirimSoal();
 }
 async function kirimSoal() {
  const h = hasilTunda;
  $('panel').innerHTML = `<div class="kj-card kj-gate"><h2>Mengirim jawaban…</h2><div class="kj-note" id="kj-sv">Menyimpan hasil...</div><div class="kj-acts"><button class="btn kj-hide" id="kj-rt" type="button">Kirim ulang</button></div></div>`;
  const ts = firebase.firestore.FieldValue.serverTimestamp();
  const data = { jawaban: 'Dikerjakan online: benar ' + h.benar + ' dari ' + h.jumlahSoal + ' soal.', linkJawaban: '', status: 'terkumpul', diperbarui: ts, ...h };
  try {
   await simpanSekali({ nis: U.nis, nama: U.nama, kelas: U.kelas || T.kelas, dikumpulkan: ts, ...data });
   tampilHasil();
  } catch (e) {
   console.error(e);
   setSv('err', 'Gagal mengirim: ' + (e.message || e.code) + '. Jawabanmu tetap tersimpan di perangkat ini.');
   $('rt').classList.remove('kj-hide'); $('rt').onclick = kirimSoal;
  }
 }

 function tampilHasil() {
  clearInterval(tick); running = false;
  $('tmr').classList.add('kj-hide'); $('qs').classList.add('kj-hide');
  const dinilai = prior.status === 'dinilai', maks = Number(T.nilaiMaks) || 100;
  const nilai = dinilai && prior.nilai != null ? prior.nilai : prior.nilaiOtomatis;
  $('panel').innerHTML = `<div class="kj-card kj-gate"><h2>${dinilai ? 'Sudah dinilai guru' : 'Jawaban sudah dikumpulkan'}</h2>
   <p>Terkumpul pada ${fmt(prior.dikumpulkan)}.</p>
   <p style="font-size:34px;font-weight:800;margin:4px 0">${esc(nilai ?? '-')} <small style="font-size:14px;font-weight:400">/ ${esc(maks)}</small></p>
   <p class="kj-hint">${dinilai ? '' : 'Nilai otomatis dari soal pilihan; guru dapat menyesuaikannya. '}Benar ${esc(prior.benar ?? '-')} dari ${esc(prior.jumlahSoal ?? '-')} soal.</p>
   ${dinilai && prior.umpanBalik ? `<p class="kj-hint"><b>Umpan balik guru:</b> ${esc(prior.umpanBalik)}</p>` : ''}
   <div class="kj-acts"><a class="btn2" href="${DAFTAR}">Kembali ke daftar tugas</a></div></div>`;
 }

 async function render() {
  if (ME.role !== 'siswa') throw Error('Halaman ini khusus siswa.');
  id = new URLSearchParams(location.search).get('id') || '';
  U = { nis: String(ME.nis || ''), nama: ME.nama || '', kelas: ME.kelas || '' };
  KEY = 'tugas-siswa:' + id + ':' + U.nis; T = null; prior = null; Q = []; st = null; hasilTunda = null;
  kerangka(); await masuk();
 }
 return { render };
})();