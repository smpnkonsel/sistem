/* =====================================================
   SIDEBAR + BILAH ATAS. Satu-satunya tempat mengubah menu.
   - Judul sidebar = nama sekolah (dari Profil Sekolah), bukan nama aplikasi.
   - Di bawah judul: foto profil (tautan Drive dari Profil Saya) dan nama akun yang sedang masuk.
   - Menu Guru dinamis: Wali Kelas / Wali Siswa hanya muncul bila admin memberi penugasan.
   - Pindah halaman TANPA memuat ulang sidebar (lihat bagian paling bawah).
===================================================== */
const A='ADMIN/',G='GURU/',OT='ORANGTUA/';
const MENU={admin_sekolah:[['Dashboard',[['dashboard-admin.html','Dashboard Sekolah']]],
['Data Master',[[A+'data-master/guru.html','Data Guru'],[A+'data-master/siswa.html','Data Siswa'],[A+'data-master/kelas.html','Data Kelas'],[A+'data-master/mapel.html','Data Mapel'],[A+'data-master/penugasan-terpadu.html','Penugasan Guru (Terpadu)'],[A+'data-master/penugasan-guru.html','Daftar Penugasan Mengajar']]],
['Akademik',[[A+'akademik/susun-jadwal.html','Menyusun Jadwal pembelajaran'],[A+'akademik/piket.html','Menyusun Jadwal Piket'],[A+'akademik/jadwal.html','Jadwal Pelajaran'],[A+'akademik/kalender.html','Kalender Akademik'],[A+'akademik/rapor.html','Rapor (Penerbitan)']]],
['Monitoring',[[A+'monitoring/monitoring-nilai.html','Monitoring Nilai'],[A+'monitoring/monitoring-jurnal.html','Monitoring Jurnal'],[A+'monitoring/monitoring-rchk.html','Monitoring RCHK']]],
['Laporan',[[A+'laporan/leger-nilai.html','Leger Nilai'],[A+'laporan/rekap-presensi.html','Rekap Presensi'],[A+'laporan/laporan-siswa.html','Laporan Siswa'],[A+'laporan/grafik.html','Grafik Sekolah']]],
['Komunikasi',[[A+'komunikasi/notifikasi.html','Notifikasi'],[A+'komunikasi/surat.html','Surat'],[A+'komunikasi/arsip.html','Arsip']]],
['Pengaturan',[[A+'pengaturan/profil-saya.html','Profil Saya'],[A+'pengaturan/profil-sekolah.html','Profil Sekolah'],[A+'pengaturan/akun-guru.html','Akun Guru'],[A+'pengaturan/akun-orang-tua.html','Akun Orang Tua'],[A+'pengaturan/aplikasi.html','Pengaturan Aplikasi'],[A+'pengaturan/pemeliharaan.html','Pemeliharaan Data']]]],
guru:[['Dashboard',[['dashboard-guru.html','Dashboard Guru']]],
['Pembelajaran',[[G+'pembelajaran/kelas.html','Kelas yang Diampu'],[G+'pembelajaran/mapel.html','Mata Pelajaran'],[G+'pembelajaran/materi.html','Materi'],[G+'pembelajaran/tujuan.html','Tujuan Pembelajaran'],[G+'pembelajaran/jurnal.html','Jurnal'],[G+'pembelajaran/evaluasi.html','Evaluasi Ketercapaian TP']]],
['Presensi',[[G+'presensi/input.html','Input Presensi'],[G+'presensi/rekap.html','Rekap Presensi'],[G+'presensi/riwayat.html','Riwayat Presensi']]],
['Penilaian',[[G+'penilaian/input-nilai.html','Input Nilai'],[G+'penilaian/rekap-nilai.html','Rekap Nilai'],[G+'penilaian/nilai-akhir.html','Nilai Akhir'],[G+'penilaian/ketuntasan.html','Ketuntasan']]],
['Pembinaan',[[G+'pembinaan/pelanggaran.html','Pelanggaran'],[G+'pembinaan/sikap.html','Catatan Sikap'],[G+'pembinaan/remedial.html','Remedial'],[G+'pembinaan/pengayaan.html','Pengayaan']]],
['Komunikasi',[[G+'komunikasi/notifikasi.html','Notifikasi Orang Tua']]],
['Laporan',[[G+'laporan/leger.html','Leger Nilai'],[G+'laporan/rekap-presensi.html','Rekap Presensi'],[G+'laporan/laporan-siswa.html','Laporan Siswa'],[G+'laporan/grafik.html','Grafik']]],
['Pengaturan',[[G+'pengaturan/profil.html','Profil Saya']]]],
wali_murid:[['Dashboard',[['dashboard-orangtua.html','Beranda Orang Tua']]],
['Anak Saya',[[OT+'anak-saya/profil-anak.html','Profil Anak'],[OT+'anak-saya/kehadiran.html','Kehadiran'],[OT+'anak-saya/pelanggaran.html','Pelanggaran'],[OT+'anak-saya/jadwal.html','Jadwal & Informasi']]],
['Pengaturan',[[OT+'pengaturan/profil.html','Profil Saya']]]]};
// Menu khusus penugasan (muncul otomatis, disisipkan sebelum "Laporan").
const MENU_WALI_KELAS=['Wali Kelas',[[G+'walikelas/dashboard.html','Dashboard Kelas'],[G+'walikelas/siswa.html','Data Siswa & Orang Tua'],[G+'walikelas/presensi.html','Rekap Kehadiran Kelas'],[G+'walikelas/nilai.html','Rekap Nilai Semua Mapel'],[G+'walikelas/catatan.html','Catatan Perkembangan'],[G+'walikelas/rchk.html','Kemajuan RCHK Kelas'],[G+'walikelas/rapor.html','Pengolahan & Cetak Rapor'],[G+'walikelas/laporan-siswa.html','Laporan Siswa']]];
const MENU_WALI_SISWA=['Wali Siswa',[[G+'walisiswa/binaan.html','Siswa Binaan'],[G+'walisiswa/rchk-isi.html','Isi RCHK'],[G+'walisiswa/rchk-harian.html','Rekap Harian'],[G+'walisiswa/rchk-bulan.html','Rekap Bulan'],[G+'walisiswa/rchk-tahun.html','Rekap Tahun'],[G+'walisiswa/pembinaan.html','Pembinaan & Konsultasi'],[G+'walisiswa/laporan.html','Laporan Pendampingan']]];
function menuUntuk(){let m=[...MENU[ME.role]];
 if(ME.role=='guru'){const i=m.findIndex(x=>x[0]=='Laporan'),extra=[];
  if(ME.waliKelas.length)extra.push(MENU_WALI_KELAS);if(ME.binaan.length)extra.push(MENU_WALI_SISWA);
  m.splice(i,0,...extra)}
 return m}

// Judul sidebar = nama sekolah (+ logo bila diisi di Profil Sekolah).
function isiHeaderSidebar(){
 const h=document.getElementById('sn'),tn=document.getElementById('tn'),lg=document.getElementById('tl');
 if(h)h.textContent=NAMA_APP();if(tn)tn.textContent=NAMA_APP();
 if(lg){const u=fotoUrl(SEKOLAH.logo);lg.innerHTML=u?`<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
 document.title=(document.title.split(' — ')[0])+' — '+NAMA_APP()}
// Foto profil + nama akun yang login.
function isiProfilSidebar(){
 const p=document.getElementById('prof');if(!p)return;
 const adm=ADM(),peran=adm?'Admin Sekolah':ME.role=='wali_murid'?'Orang Tua Siswa':['Guru',ME.waliKelas.length?'Wali Kelas '+ME.waliKelas.join(', '):'',ME.binaan.length?'Wali Siswa':''].filter(Boolean).join(' · ');
 p.innerHTML=`${avatar(ME.foto,ME.nama,'ava-xl')}<b class=pn>${esc(ME.nama)}</b><small>${esc(peran)}</small>`}

// Muat sidebar.css (file terpisah, ubah tampilan sidebar di sana).
function pasangGayaProfil(){
 if(document.getElementById('css-sidebar'))return;
 const l=document.createElement('link');l.id='css-sidebar';l.rel='stylesheet';
 l.href=ROOT+'assets/css/sidebar.css';
 document.head.appendChild(l)}

// Modal "Tentang Aplikasi" (gaya di assets/css/sidebar.css).
// Gambar: ubah alamat logo & foto pengembang di bawah bila letaknya berbeda.
function buatModalTentang(){
 if(document.getElementById('modalTentang'))return;
 document.body.insertAdjacentHTML('beforeend',`
<div id="modalTentang" class="modal-tentang" role="dialog" aria-modal="true" aria-labelledby="judulTentang">
 <div class="modal-tentang-box">
  <div class="mt-head">
   <button type="button" id="tutupTentang" class="tutup-modal" aria-label="Tutup">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
   </button>
   <div class="mt-brand">
    <img src="${ROOT}assets/image/logo.png" alt="Logo ADM Guru" class="logo-tentang" onerror="this.style.display='none'">
    <div class="mt-garis-v"></div>
    <div class="mt-judul">
     <h2 id="judulTentang">ADM <span>GURU</span></h2>
     <h3>Sistem Administrasi dan Guru</h3>
    </div>
   </div>
   <p>Aplikasi digital terintegrasi untuk membantu pengelolaan administrasi sekolah dan kegiatan pembelajaran guru secara efektif dan terorganisasi.</p>
  </div>
  <div class="modal-tentang-body">
   <div class="mt-sec"><span class="mt-pill">
    <svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M12 11v6" stroke="#0b57d0" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="7.2" r="1.6" fill="#0b57d0"/></svg>
    Informasi Aplikasi</span></div>
   <div class="mt-row"><span class="mt-ic ic-biru"><svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/></svg></span><span class="mt-label">Versi</span><b class="mt-val val-biru">1.0.0</b></div>
   <div class="mt-row"><span class="mt-ic ic-ungu"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3.2 3.5 14.8 0 18M12 3c-3.5 3.2-3.5 14.8 0 18"/></svg></span><span class="mt-label">Platform</span><b class="mt-val val-ungu">Web &amp; App Application</b></div>
   <div class="mt-row"><span class="mt-ic ic-hijau"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/></svg></span><span class="mt-label">Tahun</span><b class="mt-val val-hijau">2026</b></div>
   <div class="mt-sec" style="margin-top:22px"><span class="mt-pill">
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M15 14c3 0 6 1.5 6 5"/></svg>
    Dikembangkan Oleh</span></div>
   <div class="developer-tentang">
    <img src="${ROOT}assets/image/GR001.jpg" alt="Foto pengembang" class="foto-dev" onerror="this.style.display='none'">
    <div class="mt-garis-v mt-garis-dev"></div>
    <div class="dev-info">
     <strong>Komang Winastiyana, S.Pd., Gr., M.Pd.</strong>
     <p><svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>SMP Negeri 20 Konawe Selatan</p>
     <p><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>+628228821165</p>
    </div>
   </div>
  </div>
  <div class="modal-tentang-footer"><span>© 2026 KW. All Rights Reserved.</span></div>
 </div>
</div>`);
 const modal=document.getElementById('modalTentang'),buka=document.getElementById('aboutApp'),tutup=document.getElementById('tutupTentang');
 buka.onclick=e=>{e.preventDefault();
  const sd=document.getElementById('side');if(sd)sd.classList.remove('open');   // tutup sidebar HP
  modal.classList.add('show');document.body.classList.add('modal-open');tutup.focus()};
 const tutupModal=()=>{modal.classList.remove('show');document.body.classList.remove('modal-open');buka.focus()};
 tutup.onclick=tutupModal;
 modal.addEventListener('click',ev=>{if(ev.target===modal)tutupModal()});
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&modal.classList.contains('show'))tutupModal()})}

function buildSidebar(){
 if(document.getElementById('side')){tandaiMenuAktif();return}   // sidebar sudah ada: jangan dibangun ulang
 const cur=location.pathname,on=f=>cur.endsWith(f)?'on':'';
 const s=document.createElement('aside');s.id='side';
 const profHref=ROOT+(ADM()?A+'pengaturan/profil-saya.html':ME.role=='wali_murid'?OT+'pengaturan/profil.html':G+'pengaturan/profil.html');
 pasangGayaProfil();
 s.innerHTML=`<div class=side-scroll><a class=prof id=prof href="${profHref}" title="Ubah profil &amp; foto"></a><div class=prof-sep></div>`+menuUntuk().map(([n,l])=>n=='Dashboard'?`<a href="${ROOT}${l[0][0]}" class="${on(l[0][0])}" style="padding-left:10px">${l[0][1]}</a>`:
  `<details${l.some(x=>on(x[0]))?' open':''}><summary>${n}</summary>${l.map(([f,t])=>`<a href="${ROOT}${f}" class="${on(f)}">${esc(t)}</a>`).join('')}</details>`).join('')+'</div><div class=foot><a href="#" id="aboutApp" role="button">Tentang Aplikasi</a><a href="#" id="out">Keluar</a></div>';
 // Jadikan semua tautan sidebar ABSOLUT sekarang (saat URL halaman masih benar).
 // Tanpa ini, tautan relatif ("ADMIN/...") ikut berubah arah setelah pushState.
 s.querySelectorAll('.side-scroll a[href]').forEach(a=>a.setAttribute('href',a.href));
 // Pilihan tahun pelajaran: sekitar periode aktif.
 const y0=+String(AKTIF.ta).split('/')[0]||new Date().getFullYear(),taOps=[-2,-1,0,1].map(i=>`${y0+i}/${y0+i+1}`);
 if(!taOps.includes(TA()))taOps.push(TA());
 const t=document.createElement('header');t.id='top';
 t.innerHTML=`<button id=menu aria-label="Menu">Menu</button><span id=tl></span><b class=tn id=tn></b><span class=sp></span><select id=ta aria-label="Tahun pelajaran">${taOps.map(v=>`<option>${v}</option>`).join('')}</select><select id=sem aria-label="Semester"><option>Ganjil<option>Genap</select><button id=bt>Bantuan</button><button id=th>Mode gelap</button>`;
 document.body.prepend(t);document.body.prepend(s);
 // Akordeon: membuka satu grup menu otomatis menutup grup lainnya.
 s.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{
  if(d.open)s.querySelectorAll('details[open]').forEach(o=>{if(o!==d)o.open=false})}));
 isiHeaderSidebar();isiProfilSidebar();
 const q=id=>document.getElementById(id);
 q('ta').value=TA();q('sem').value=SEM();
 q('ta').onchange=()=>{LS.set('taPilih',q('ta').value);location.reload()};q('sem').onchange=()=>{LS.set('semPilih',q('sem').value);location.reload()};
 q('th').onclick=balikMode;
 q('bt').onclick=()=>bukaBantuan();
 q('menu').onclick=()=>s.classList.toggle('open');
 q('out').onclick=e=>{e.preventDefault();keluar()};
 buatModalTentang()}

/* =====================================================
   NAVIGASI TANPA MUAT ULANG SIDEBAR
   Klik menu -> ambil halaman -> ganti isi #main saja.
   Klik menu yang sedang aktif -> isi #main dimuat ulang saja (sidebar tetap).
===================================================== */
function tandaiMenuAktif(){
 const cur=location.pathname;
 document.querySelectorAll('#side .side-scroll a[href]').forEach(a=>{
  if(a.id=='out'||a.id=='prof')return;
  const on=new URL(a.href).pathname==cur;
  a.classList.toggle('on',on);
  if(on){const d=a.closest('details');if(d)d.open=true}})}

let navId=0;
// Path halaman yang sedang tampil. Dipakai untuk membedakan Back/Forward antarhalaman
// dari perubahan #anchor di halaman yang sama (yang tidak perlu memuat ulang isi).
let _pathAktif=location.pathname;
// Daftar URL absolut skrip & stylesheet yang sudah dimuat. Dihitung SEKALI sebelum URL halaman berubah:
// properti .src/.href elemen lama ikut berubah mengikuti history.pushState (path relatif dihitung ulang), sehingga
// membandingkannya langsung membuat semua skrip bersama dimuat ulang pada navigasi pertama (galat "already declared").
let _muat=null;
function _daftarMuat(){if(_muat)return _muat;const awal=location.href;
 _muat={js:new Set(),css:new Set()};
 document.querySelectorAll('script[src]').forEach(x=>_muat.js.add(new URL(x.getAttribute('src'),awal).href));
 document.querySelectorAll('link[rel=stylesheet]').forEach(x=>_muat.css.add(new URL(x.getAttribute('href'),awal).href));
 return _muat}
async function pindah(url,push=true){
 let main=document.getElementById('main');const id=++navId;const muat=_daftarMuat();
 main.style.opacity='.5';
 try{
  const r=await fetch(url,{credentials:'same-origin',cache:'no-cache'});
  if(!r.ok)throw new Error(r.status);
  const doc=new DOMParser().parseFromString(await r.text(),'text/html');
  const baru=doc.getElementById('main');
  if(!baru)throw new Error('tanpa #main');
  if(id!==navId){main.style.opacity='';return}   // klik lebih baru menang
  if(push)history.pushState(null,'',url);        // URL berubah dulu agar path relatif benar
  _pathAktif=location.pathname;

  // judul halaman
  document.title=(doc.title.split(' — ')[0])+' — '+NAMA_APP();

  // CSS bagian (folder css tiap bagian): muat tautan stylesheet yang belum ada
  for(const l of doc.head.querySelectorAll('link[rel=stylesheet]')){const abs=new URL(l.getAttribute('href'),new URL(url,location.href)).href;
   if(muat.css.has(abs))continue;muat.css.add(abs);
   await new Promise(ok=>{const n=document.createElement('link');n.rel='stylesheet';n.href=abs;n.onload=n.onerror=ok;document.head.appendChild(n)})}
  // CSS khusus halaman (lewati bila sudah ada)
  const adaCss=[...document.head.querySelectorAll('style')].map(s=>s.textContent);
  doc.head.querySelectorAll('style').forEach(s=>{
   if(!adaCss.includes(s.textContent)){const n=document.createElement('style');n.textContent=s.textContent;document.head.appendChild(n)}});

  // Ganti elemen #main dengan yang baru supaya observer/handler halaman lama ikut lepas.
  const lama=main;main=lama.cloneNode(false);main.removeAttribute('style');
  lama.replaceWith(main);
  // Buang sisa modal/overlay halaman sebelumnya yang menempel di <body>.
  document.querySelectorAll('body > #md, body > .imp-lat, body > #imp-toast').forEach(e=>e.remove());
  main.innerHTML=baru.innerHTML;
  window.scrollTo(0,0);main.scrollTop=0;

  // jalankan skrip berurutan
  for(const s of doc.querySelectorAll('script')){
   const src=s.getAttribute('src');
   if(src){
    const abs=new URL(src,url).href;
    if(muat.js.has(abs))continue;muat.js.add(abs);   // skrip bersama jangan dimuat ulang
    await new Promise(ok=>{const n=document.createElement('script');n.src=abs;n.onload=n.onerror=ok;document.body.appendChild(n)});
   }else if(s.textContent.trim()){
    const n=document.createElement('script');
    n.textContent='{\n'+s.textContent+'\n}';   // blok: const/let tidak bentrok antarhalaman
    document.body.appendChild(n);n.remove();
   }}
  tandaiMenuAktif();
 }catch(e){
  console.error('pindah() gagal, kembali ke muat ulang penuh:',e);   // supaya penyebab terlihat di Console (F12)
  location.href=url;                           // gagal? kembali ke cara lama
 }finally{const m=document.getElementById('main');if(m)m.style.opacity=''}}

// =====================================================
// NAVIGASI SPA
// Sidebar dan link di dalam Dashboard sama-sama tanpa reload
// =====================================================
document.addEventListener('click', e => {
  const a = e.target.closest('#side .side-scroll a[href], #main a[href]');
  if (!a) return;

  // Abaikan klik khusus browser
  if (
    e.button !== 0 ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey
  ) return;

  // Abaikan link yang ditujukan ke tab/jendela lain
  if (a.target && a.target !== '_self') return;

  // Abaikan link download
  if (a.hasAttribute('download')) return;

  const u = new URL(a.href, location.href);

  // Hanya navigasi dalam website yang sama
  if (u.origin !== location.origin) return;

  // Hanya halaman HTML
  if (!u.pathname.endsWith('.html')) return;

  // Anchor (#bagian) di halaman yang sama: biarkan browser menggulir
  if (u.pathname === location.pathname && u.hash) return;

  e.preventDefault();

  // Tutup sidebar di HP jika yang diklik adalah menu sidebar
  if (a.closest('#side')) {
    const sd = document.getElementById('side');
    if (sd) sd.classList.remove('open');
  }

  // Halaman sama (klik menu yang sedang aktif): muat ulang isi saja, tanpa menambah riwayat.
  // Halaman berbeda: muat isi baru dan tambahkan ke riwayat.
  pindah(u.href, u.pathname !== location.pathname);
});

// Tombol Back dan Forward browser
window.addEventListener('popstate', () => {
  // Hanya #anchor yang berubah (path sama): tidak perlu memuat ulang isi
  if (location.pathname === _pathAktif) return;
  pindah(location.href, false);
});