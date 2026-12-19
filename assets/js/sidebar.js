/* =====================================================
   SIDEBAR + BILAH ATAS. Satu-satunya tempat mengubah menu.
   - Judul sidebar = nama sekolah (dari Profil Sekolah), bukan nama aplikasi.
   - Di bawah judul: foto profil (tautan Drive dari Profil Saya) dan nama akun yang sedang masuk.
   - Menu Guru dinamis: Wali Kelas / Wali Siswa hanya muncul bila admin memberi penugasan.
   - Pindah halaman TANPA memuat ulang sidebar (lihat bagian paling bawah).
===================================================== */
const A='ADMIN/',G='GURU/',OT='ORANGTUA/';
const MENU={admin_sekolah:[['Dashboard',[['dashboard-admin.html','Dashboard Sekolah']]],
['Data Master',[[A+'data-master/guru.html','Data Guru'],[A+'data-master/siswa.html','Data Siswa'],[A+'data-master/akun-siswa.html','Akun Siswa (NIS)'],[A+'data-master/kelas.html','Data Kelas'],[A+'data-master/mapel.html','Data Mapel'],[A+'data-master/penugasan-terpadu.html','Penugasan Guru (Terpadu)'],[A+'data-master/penugasan-guru.html','Daftar Penugasan Mengajar'],[A+'data-master/id-card-siswa.html','ID CARD SISWA'],[A+'data-master/id-card-guru.html','ID CARD GURU']]],
['Akademik',[[A+'akademik/susun-jadwal.html','Menyusun Jadwal pembelajaran'],[A+'akademik/piket.html','Menyusun Jadwal Piket'],[A+'akademik/jadwal.html','Jadwal Pelajaran'],[A+'akademik/kalender.html','Kalender Akademik'],[A+'akademik/rapor.html','Rapor (Penerbitan)']]],
['Monitoring',[[A+'monitoring/monitoring-nilai.html','Monitoring Nilai'],[A+'monitoring/monitoring-jurnal.html','Monitoring Jurnal'],[A+'monitoring/monitoring-rchk.html','Monitoring RCHK'],[A+'monitoring/monitoring-guru.html','Monitoring Guru']]],
['Laporan',[[A+'laporan/analitik.html','Dashboard Analitik'],[A+'laporan/leger-nilai.html','Leger Nilai'],[A+'laporan/rekap-presensi.html','Rekap Presensi'],[A+'laporan/laporan-siswa.html','Laporan Siswa'],[A+'laporan/grafik.html','Grafik Sekolah']]],
['Komunikasi',[[A+'komunikasi/notifikasi.html','Notifikasi'],[A+'komunikasi/surat.html','Surat'],[A+'komunikasi/arsip.html','Arsip']]],
['Pengaturan',[[A+'pengaturan/profil-saya.html','Profil Saya'],[A+'pengaturan/profil-sekolah.html','Profil Sekolah'],[A+'pengaturan/akun-guru.html','Akun Guru'],[A+'pengaturan/akun-orang-tua.html','Akun Orang Tua'],[A+'pengaturan/permintaan-koreksi.html','Permintaan Koreksi'],[A+'pengaturan/aplikasi.html','Pengaturan Aplikasi'],[A+'pengaturan/pemeliharaan.html','Pemeliharaan Data']]]],
guru:[['Dashboard',[['dashboard-guru.html','Dashboard Guru']]],
['Pembelajaran',[[G+'pembelajaran/kelas.html','Kelas yang Diampu'],[G+'pembelajaran/mapel.html','Mata Pelajaran'],[G+'pembelajaran/materi.html','Materi'],[G+'pembelajaran/tujuan.html','Tujuan Pembelajaran'],[G+'pembelajaran/jurnal.html','Jurnal'],[G+'pembelajaran/evaluasi.html','Evaluasi Ketercapaian TP']]],
['Presensi',[[G+'presensi/input.html','Input Presensi'],[G+'presensi/rekap.html','Rekap Presensi'],[G+'presensi/riwayat.html','Riwayat Presensi']]],
['Ujian & Bank Soal',[[G+'ujian/bank-soal.html','Bank Soal'],[G+'ujian/buat-ujian.html','Buat Ujian'],[G+'ujian/daftar-ujian.html','Daftar Ujian']]],
['Penugasan Online',[[G+'tugas/buat-tugas.html','Buat Tugas'],[G+'tugas/daftar-tugas.html','Daftar Tugas']]],
['Penilaian',[[G+'penilaian/input-nilai.html','Input Nilai'],[G+'penilaian/rekap-nilai.html','Rekap Nilai'],[G+'penilaian/nilai-akhir.html','Nilai Akhir'],[G+'penilaian/ketuntasan.html','Ketuntasan']]],
['Pembinaan',[[G+'pembinaan/pelanggaran.html','Pelanggaran'],[G+'pembinaan/sikap.html','Catatan Sikap'],[G+'pembinaan/remedial.html','Remedial'],[G+'pembinaan/pengayaan.html','Pengayaan']]],
['Komunikasi',[[G+'komunikasi/notifikasi.html','Notifikasi Orang Tua']]],
['Laporan',[[G+'laporan/leger.html','Leger Nilai'],[G+'laporan/rekap-presensi.html','Rekap Presensi'],[G+'laporan/laporan-siswa.html','Laporan Siswa'],[G+'laporan/grafik.html','Grafik']]],
['Pengaturan',[[G+'pengaturan/profil.html','Profil Saya']]]],
siswa:[
  ['Dashboard',[
    ['dashboard-siswa.html','Dashboard Siswa']
  ]],
  ['Pembelajaran',[
    ['SISWA/pembelajaran/materi.html','Materi Belajar']
  ]],
  ['Aktivitas',[
    ['SISWA/tugas/daftar.html','Tugas'],
    ['SISWA/ujian/daftar.html','Ujian']
  ]],
  ['Akademik',[
    ['SISWA/nilai/nilai-saya.html','Nilai Saya'],
    ['SISWA/akademik/rapor.html','Rapor Digital']
  ]],
  ['Perkembangan',[
    ['SISWA/perkembangan/dashboard.html','Ringkasan Nilai'],
    ['SISWA/perkembangan/kekurangan.html','Kekurangan Belajar'],
    ['SISWA/perkembangan/rekomendasi.html','Rekomendasi'],
    ['SISWA/perkembangan/remedial.html','Remedial']
  ]],
  ['Profil',[
    ['SISWA/profil/profil.html','Profil Saya']
  ]]
],
wali_murid:[['Dashboard',[['dashboard-orangtua.html','Beranda Orang Tua']]],
['Anak Saya',[[OT+'anak-saya/profil-anak.html','Profil Anak'],[OT+'anak-saya/kehadiran.html','Kehadiran'],[OT+'anak-saya/pelanggaran.html','Pelanggaran'],[OT+'anak-saya/jadwal.html','Jadwal & Informasi'],[OT+'akademik/rapor.html','Rapor Digital Anak']]],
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
 const adm=ADM(),peran=adm?'Admin Sekolah':ME.role=='wali_murid'?'Orang Tua Siswa':ME.role=='siswa'?'Siswa':['Guru',ME.waliKelas.length?'Wali Kelas '+ME.waliKelas.join(', '):'',ME.binaan.length?'Wali Siswa':''].filter(Boolean).join(' · ');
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
 const profHref=ROOT+(ADM()?A+'pengaturan/profil-saya.html':ME.role=='wali_murid'?OT+'pengaturan/profil.html':ME.role=='siswa'?'SISWA/profil/profil.html':G+'pengaturan/profil.html');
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
 q('ta').onchange=()=>{LS.set('taPilih',q('ta').value);(window.SAKTIRouter?.refresh()||location.reload())};q('sem').onchange=()=>{LS.set('semPilih',q('sem').value);(window.SAKTIRouter?.refresh()||location.reload())};
 q('th').onclick=balikMode;
 q('bt').onclick=()=>bukaBantuan();
 q('menu').onclick=()=>s.classList.toggle('open');
 q('out').onclick=e=>{e.preventDefault();keluar()};
 buatModalTentang()}

/* =====================================================
   SAKTI HYBRID SPA — LAYOUT PERSISTEN + PARTIAL RENDERING
   Sidebar/topbar/Firebase/Auth tetap hidup. Hanya #main yang diganti.
   Modul JS dimuat satu kali; inline Boot halaman dijalankan setiap kunjungan.
===================================================== */
let navId=0;
let _pathAktif=location.pathname+location.search;
let _muat=null;
let _navController=null;
function _daftarMuat(){
 if(_muat)return _muat;
 const awal=location.href;
 _muat={js:new Set(),css:new Set()};
 document.querySelectorAll('script[src]').forEach(x=>_muat.js.add(new URL(x.getAttribute('src'),awal).href));
 document.querySelectorAll('link[rel="stylesheet"]').forEach(x=>_muat.css.add(new URL(x.getAttribute('href'),awal).href));
 return _muat;
}
function _urlAbsolutkan(root,base){
 const attr=['href','src','action','poster'];
 root.querySelectorAll(attr.map(a=>`[${a}]`).join(',')).forEach(el=>{
  attr.forEach(a=>{
   const v=el.getAttribute(a); if(!v)return;
   const t=v.trim();
   if(!t||t[0]==='#'||/^(?:data:|blob:|javascript:|mailto:|tel:|https?:|\/\/)/i.test(t))return;
   try{el.setAttribute(a,new URL(t,base).href)}catch(_){ }
  });
 });
 root.querySelectorAll('[srcset]').forEach(el=>{
  const v=el.getAttribute('srcset'); if(!v)return;
  el.setAttribute('srcset',v.split(',').map(part=>{
   const bits=part.trim().split(/\s+/);try{bits[0]=new URL(bits[0],base).href}catch(_){}return bits.join(' ')
  }).join(', '));
 });
}
function _skeleton(main){
 main.innerHTML=`<section class="sakti-page-loading" aria-live="polite"><div class="sakti-skel-title"></div><div class="sakti-skel-line"></div><div class="sakti-skel-card"></div><div class="sakti-skel-card"></div><span>Memuat bagian…</span></section>`;
}
async function _muatCSS(doc,url,muat,id){
 for(const l of doc.head.querySelectorAll('link[rel="stylesheet"]')){
  const abs=new URL(l.getAttribute('href'),url).href;
  if(muat.css.has(abs))continue;
  const n=document.createElement('link');n.rel='stylesheet';n.href=abs;
  const selesai=new Promise(ok=>{n.onload=ok;n.onerror=ok});
  document.head.appendChild(n);await selesai;muat.css.add(abs);
  if(id!==navId)return;
 }
 const inline=[...doc.head.querySelectorAll('style')];
 inline.forEach(st=>{
  const key=st.textContent;
  if(![...document.head.querySelectorAll('style[data-sakti-page-style]')].some(x=>x.dataset.saktiPageStyle===String(hashText(key)))){
   const n=document.createElement('style');n.dataset.saktiPageStyle=String(hashText(key));n.textContent=key;document.head.appendChild(n)
  }
 });
}
function hashText(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
async function _muatScript(s,url,muat,id){
 const tipe=(s.getAttribute('type')||'').trim().toLowerCase();
 if(tipe&&!['module','text/javascript','application/javascript','application/ecmascript','text/ecmascript'].includes(tipe))return;
 const src=s.getAttribute('src');
 if(src){
  const abs=new URL(src,url).href;
  if(muat.js.has(abs))return;
  await new Promise((resolve,reject)=>{
   const n=document.createElement('script');
   if(s.type)n.type=s.type;
   n.src=abs;n.async=false;
   n.onload=resolve;n.onerror=()=>reject(new Error('Gagal memuat skrip: '+abs));
   document.body.appendChild(n);
  });
  muat.js.add(abs);
 }else if(s.textContent.trim()){
  // Blok inline terisolasi agar const/let antarhalaman tidak saling bentrok.
  const n=document.createElement('script');
  n.textContent='{\n'+s.textContent+'\n}';
  document.body.appendChild(n);n.remove();
 }
 if(id!==navId)throw new Error('Navigasi telah digantikan oleh permintaan lain.');
}
async function pindah(url,push=true){
 const target=new URL(url,location.href);
 if(target.origin!==location.origin){location.href=target.href;return}
 const id=++navId,muat=_daftarMuat(),asal=location.href,judulAsal=document.title;
 if(_navController)_navController.abort();
 _navController=new AbortController();
 let main=document.getElementById('main');
 if(!main){location.href=target.href;return}
 main.setAttribute('aria-busy','true');main.classList.add('sakti-main-loading');
 if(!main.childElementCount)_skeleton(main);
 try{
  const r=await fetch(target.href,{credentials:'same-origin',cache:'default',signal:_navController.signal});
  if(!r.ok)throw new Error('Halaman tidak dapat dimuat (HTTP '+r.status+').');
  const html=await r.text();
  const doc=new DOMParser().parseFromString(html,'text/html');
  const baru=doc.getElementById('main');
  if(!baru)throw new Error('Struktur halaman tujuan tidak memiliki area #main.');
  if(id!==navId)return;
  if(push)history.pushState({sakti:true},'',target.href);
  else if(location.href!==target.href)history.replaceState({sakti:true},'',target.href);
  _pathAktif=location.pathname+location.search;
  document.title=(doc.title.split(' — ')[0]||'SAKTI')+' — '+NAMA_APP();
  await _muatCSS(doc,target.href,muat,id);
  if(id!==navId)return;
  // Hapus hanya overlay milik modul yang ditinggalkan; elemen layout persisten tidak disentuh.
  document.querySelectorAll('body > #md, body > .imp-lat, body > #imp-toast, body > .modal-halaman').forEach(e=>e.remove());
  // Beri kesempatan modul lama melepas listener/observer sebelum konten diganti.
  document.dispatchEvent(new CustomEvent('sakti:page-leave',{detail:{from:_pathAktif,to:target.href}}));
  const frag=document.createElement('div');frag.innerHTML=baru.innerHTML;_urlAbsolutkan(frag,target.href);
  main.replaceChildren(...Array.from(frag.childNodes));
  main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});
  for(const sc of doc.querySelectorAll('script')){
   await _muatScript(sc,target.href,muat,id);
   if(id!==navId)return;
  }
  tandaiMenuAktif();
  document.dispatchEvent(new CustomEvent('sakti:route-scripts-ready',{detail:{url:target.href}}));
 }catch(e){
  if(e.name==='AbortError')return;
  console.error('Navigasi SAKTI:',e);
  // Tidak pernah fallback ke full reload: layout tetap utuh dan pengguna mendapat pesan di area utama.
  if(id===navId){
   const aman=String(e.message||e).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   main.innerHTML=`<section class="card" role="alert"><h2>Halaman belum dapat dimuat</h2><p>${aman}</p><button type="button" class="btn" onclick="SAKTIRouter.refresh()">Coba lagi</button></section>`;
   history.replaceState({sakti:true},'',asal);_pathAktif=new URL(asal).pathname+new URL(asal).search;document.title=judulAsal;tandaiMenuAktif();
  }
 }finally{
  if(id===navId){const m=document.getElementById('main');if(m){m.removeAttribute('aria-busy');m.classList.remove('sakti-main-loading')}}
 }
}
function tandaiMenuAktif(){
 const cur=new URL(location.href);
 document.querySelectorAll('#side .side-scroll a[href]').forEach(a=>{
  if(a.id==='out'||a.id==='prof')return;
  let on=false;try{const u=new URL(a.href,location.href);on=u.pathname===cur.pathname}catch(_){}
  a.classList.toggle('on',on);if(on){const d=a.closest('details');if(d)d.open=true}
 });
}
window.SAKTIRouter={
 go(url){return pindah(url,true)},
 refresh(){return pindah(location.href,false)},
 current(){return location.href},
 isReady(){return !!document.getElementById('side')&&!!document.getElementById('main')}
};
// Delegasi event hanya sekali. Sidebar dan layout tidak pernah diganti saat navigasi internal.
document.addEventListener('click',e=>{
 const a=e.target.closest('#side .side-scroll a[href], #main a[href]');if(!a)return;
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(a.target&&a.target!=='_self')return;
 if(a.hasAttribute('download'))return;
 const u=new URL(a.href,location.href);
 if(u.origin!==location.origin||!u.pathname.endsWith('.html'))return;
 if(u.pathname===location.pathname&&u.hash&&u.search===location.search)return;
 e.preventDefault();
 if(a.closest('#side'))document.getElementById('side')?.classList.remove('open');
 if(u.href===location.href){pindah(u.href,false);return}
 pindah(u.href,true);
});
window.addEventListener('popstate',()=>{
 const p=location.pathname+location.search;if(p===_pathAktif)return;
 pindah(location.href,false);
});
