/* =====================================================
   SIDEBAR + BILAH ATAS. Satu-satunya tempat mengubah menu.
   - Judul sidebar = nama sekolah (dari Profil Sekolah), bukan nama aplikasi.
   - Di bawah judul: foto profil (tautan Drive dari Profil Saya) dan nama akun yang sedang masuk.
   - Menu Guru dinamis: Wali Kelas / Wali Siswa hanya muncul bila admin memberi penugasan.
   - Pindah halaman TANPA memuat ulang sidebar (lihat bagian paling bawah).
===================================================== */
const A='ADMIN/',G='GURU/',OT='ORANGTUA/';
const MENU={admin_sekolah:[['Dashboard',[['dashboard-admin.html','Dashboard Sekolah']]],
['Data Master',[[A+'data-master/siswa.html','Data Siswa'],[A+'data-master/status-siswa.html','Status dan Riwayat Siswa'],[A+'data-master/alumni.html','Alumni'],[A+'data-master/guru.html','Data Guru'],[A+'data-master/status-guru.html','Status dan Riwayat Guru'],[A+'data-master/kelas.html','Data Kelas dan Wali Kelas'],[A+'data-master/mapel.html','Data Mata Pelajaran'],[A+'data-master/id-card-siswa.html','ID Card Siswa'],[A+'data-master/id-card-guru.html','ID Card Guru']]],
['Akademik',[[A+'akademik/periode.html','Periode Akademik'],[A+'akademik/persiapan-semester.html','Persiapan Semester Baru'],[A+'data-master/penugasan-terpadu.html','Penugasan Guru'],[A+'data-master/penugasan-guru.html','Daftar Penugasan Mengajar'],[A+'akademik/guru-pengganti.html','Guru Pengganti'],[A+'akademik/susun-jadwal.html','Penyusunan Jadwal'],[A+'akademik/jadwal.html','Jadwal Pelajaran'],[A+'akademik/piket.html','Jadwal Piket'],[A+'akademik/kalender.html','Kalender Akademik'],[A+'akademik/rapor.html','Penerbitan Rapor'],[A+'akademik/tutup-semester.html','Tutup Semester']]],
['Monitoring',[[A+'monitoring/peringatan.html','Peringatan Dini'],[A+'monitoring/kelengkapan.html','Monitoring Kelengkapan Data'],[A+'monitoring/monitoring-guru.html','Monitoring Guru'],[A+'monitoring/monitoring-jurnal.html','Monitoring Jurnal'],[A+'monitoring/monitoring-nilai.html','Monitoring Nilai'],[A+'monitoring/monitoring-rchk.html','Monitoring RCHK']]],
['Akun Pengguna',[[A+'pengaturan/akun-guru.html','Akun Guru'],[A+'data-master/akun-siswa.html','Akun Siswa (NIS)'],[A+'pengaturan/akun-orang-tua.html','Akun Orang Tua']]],
['Laporan',[[A+'laporan/analitik.html','Dashboard Analitik'],[A+'laporan/leger-nilai.html','Leger Nilai'],[A+'laporan/rekap-presensi.html','Rekap Presensi'],[A+'laporan/laporan-siswa.html','Laporan Siswa'],[A+'laporan/grafik.html','Grafik Sekolah']]],
['Komunikasi',[[A+'komunikasi/pengumuman.html','Pengumuman Sekolah'],[A+'komunikasi/notifikasi.html','Notifikasi'],[A+'komunikasi/surat.html','Surat Sekolah'],[A+'komunikasi/arsip.html','Arsip Komunikasi']]],
['Arsip Akademik',[[A+'arsip/periode.html','Arsip Periode']]],
['Pengaturan',[[A+'pengaturan/profil-saya.html','Profil Saya'],[A+'pengaturan/profil-sekolah.html','Profil Sekolah'],[A+'pengaturan/aplikasi.html','Pengaturan Aplikasi'],[A+'pengaturan/permintaan-koreksi.html','Permintaan Koreksi'],[A+'pengaturan/pemeliharaan.html','Pemeliharaan Data']]]],
guru:[['Dashboard',[['dashboard-guru.html','Dashboard Guru']]],
['Tugas Mengajar',[[G+'pembelajaran/kelas.html','Kelas yang Diampu'],[G+'pembelajaran/mapel.html','Mata Pelajaran']]],
['Perencanaan Pembelajaran',[[G+'pembelajaran/materi.html','Materi'],[G+'pembelajaran/tujuan.html','Tujuan Pembelajaran']]],
['Pelaksanaan Pembelajaran',[[G+'pembelajaran/jurnal.html','Jurnal Mengajar'],[G+'pembelajaran/evaluasi.html','Evaluasi Ketercapaian TP']]],
['Presensi',[[G+'presensi/input.html','Input Presensi'],[G+'presensi/rekap.html','Rekap Presensi'],[G+'presensi/riwayat.html','Riwayat Presensi']]],
['Tugas dan Ujian',[[G+'ujian/bank-soal.html','Bank Soal'],[G+'tugas/buat-tugas.html','Buat Tugas'],[G+'tugas/daftar-tugas.html','Daftar Tugas'],[G+'ujian/buat-ujian.html','Buat Ujian'],[G+'ujian/daftar-ujian.html','Daftar Ujian']]],
['Penilaian',[[G+'penilaian/input-nilai.html','Input Nilai'],[G+'penilaian/rekap-nilai.html','Rekap Nilai'],[G+'penilaian/nilai-akhir.html','Nilai Akhir'],[G+'penilaian/ketuntasan.html','Ketuntasan Belajar']]],
['Tindak Lanjut',[[G+'pembinaan/remedial.html','Remedial'],[G+'pembinaan/pengayaan.html','Pengayaan']]],
['Pembinaan Siswa',[[G+'pembinaan/sikap.html','Catatan Sikap'],[G+'pembinaan/pelanggaran.html','Pelanggaran']]],
['Laporan',[[G+'laporan/leger.html','Leger Nilai'],[G+'laporan/rekap-presensi.html','Laporan Presensi'],[G+'laporan/laporan-siswa.html','Laporan Siswa'],[G+'laporan/grafik.html','Grafik Perkembangan']]],
['Komunikasi',[[G+'komunikasi/notifikasi.html','Komunikasi Orang Tua']]],
['Profil',[[G+'pengaturan/profil.html','Profil Saya']]]],
siswa:[['Dashboard',[['dashboard-siswa.html','Dashboard Siswa']]],
['Kegiatan Sekolah',[['SISWA/sekolah/jadwal.html','Jadwal Pelajaran'],['SISWA/sekolah/kalender.html','Kalender Akademik'],['SISWA/sekolah/pengumuman.html','Pengumuman Sekolah']]],
['Pembelajaran',[['SISWA/'+'pembelajaran/materi.html','Materi Belajar']]],
['Aktivitas',[['SISWA/'+'tugas/daftar.html','Daftar Tugas'],['SISWA/'+'ujian/daftar.html','Daftar Ujian']]],
['Hasil Belajar',[['SISWA/'+'nilai/nilai-saya.html','Nilai Saya'],['SISWA/'+'akademik/rapor.html','Rapor Digital'],['SISWA/'+'akademik/riwayat.html','Riwayat Akademik']]],
['Perkembangan',[['SISWA/'+'perkembangan/dashboard.html','Ringkasan Perkembangan'],['SISWA/'+'perkembangan/kekurangan.html','Kekurangan Belajar'],['SISWA/'+'perkembangan/rekomendasi.html','Rekomendasi Belajar']]],
['Perbaikan Belajar',[['SISWA/'+'perkembangan/remedial.html','Remedial']]],
['Kehadiran',[['SISWA/sekolah/kehadiran.html','Kehadiran Saya']]],
['Profil',[['SISWA/'+'profil/profil.html','Profil Saya']]]],
wali_murid:[['Dashboard',[['dashboard-orangtua.html','Beranda Orang Tua']]],
['Data Anak',[[OT+'anak-saya/profil-anak.html','Profil Anak'],[OT+'anak-saya/jadwal.html','Jadwal & Informasi']]],
['Akademik Anak',[[OT+'akademik/rapor.html','Rapor Digital Anak'],[OT+'akademik/riwayat.html','Riwayat Akademik']]],
['Kehadiran Anak',[[OT+'anak-saya/kehadiran.html','Kehadiran']]],
['Pembinaan Anak',[[OT+'anak-saya/pelanggaran.html','Pelanggaran']]],
['Komunikasi Sekolah',[[OT+'anak-saya/pengumuman.html','Pengumuman Sekolah']]],
['Akun',[[OT+'pengaturan/profil.html','Profil Orang Tua']]]]};
// Menu khusus penugasan (muncul otomatis, disisipkan sebelum "Laporan").
const MENU_WALI_KELAS=['Wali Kelas',[[G+'walikelas/dashboard.html','Dashboard Kelas'],[G+'walikelas/siswa.html','Data Siswa & Orang Tua'],[G+'walikelas/presensi.html','Rekap Kehadiran Kelas'],[G+'walikelas/nilai.html','Rekap Nilai Semua Mapel'],[G+'walikelas/catatan.html','Catatan Perkembangan'],[G+'walikelas/rchk.html','Kemajuan RCHK Kelas'],[G+'walikelas/rapor.html','Pengolahan & Cetak Rapor'],[G+'walikelas/laporan-siswa.html','Laporan Siswa']]];
const MENU_WALI_SISWA=['Wali Siswa',[[G+'walisiswa/binaan.html','Siswa Binaan'],[G+'walisiswa/rchk-isi.html','Isi RCHK'],[G+'walisiswa/rchk-harian.html','Rekap Harian'],[G+'walisiswa/rchk-bulan.html','Rekap Bulan'],[G+'walisiswa/rchk-tahun.html','Rekap Tahun'],[G+'walisiswa/pembinaan.html','Pembinaan & Konsultasi'],[G+'walisiswa/laporan.html','Laporan Pendampingan']]];
function menuUntuk(){let m=[...MENU[ME.role]];
 if(ME.role=='guru'){const i=m.findIndex(x=>x[0]=='Laporan'),extra=[];
  if((ME.waliKelas||[]).length)extra.push(MENU_WALI_KELAS);if((ME.binaan||[]).length)extra.push(MENU_WALI_SISWA);
  m.splice(i<0?m.length:i,0,...extra)}
 return m}

/* ---------- Identitas ----------
   1) SEKOLAH  : nama + logo dari Profil Sekolah        -> kepala sidebar, bilah atas (HP), modal Tentang
   2) APLIKASI : SAKTI                                  -> modal Tentang, judul tab, tulisan kecil di kepala sidebar
   3) PENGGUNA : ME (nama, foto, peran)                 -> blok profil di sidebar */
const SAKTI_APP={nama:'SAKTI',lengkap:'Sistem Administrasi Akademik Terpadu dan Informatif'};
const _id=i=>document.getElementById(i);
const _ikonMenu={
 _:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
 'Dashboard':'M3 13h8V3H3zM13 21h8v-8h-8zM13 3v6h8V3zM3 21h8v-6H3z',
 'Data Master':'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
 'Akademik':'M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.2 2.7 3 6 3s6-1.8 6-3v-4.5',
 'Akun Pengguna':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 'Monitoring':'M22 12h-4l-3 9L9 3l-3 9H2',
 'Laporan':'M4 20V10M10 20V4M16 20v-7M22 20H2',
 'Komunikasi':'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
 'Arsip':'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
 'Pengaturan':'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M10 10v4M18 16v4',
 'Pembelajaran':'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5V21h16',
 'Presensi':'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9',
 'Ujian & Bank Soal':'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
 'Penugasan Online':'M9 3h6v3H9zM7 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1M8 12h8M8 16h5',
 'Penilaian':'M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8 6.7 19.6l1-6L3.3 9.4l6-.9z',
 'Pembinaan':'M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 22l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z',
 'Wali Kelas':'M3 10.5L12 3l9 7.5V21H3zM9 21v-7h6v7',
 'Wali Siswa':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 11l2 2 4-4',
 'Aktivitas':'M13 2L3 14h9l-1 8 10-12h-9z',
 'Perkembangan':'M3 17l6-6 4 4 8-8M15 7h6v6',
 'Profil':'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
 'Anak Saya':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01'};
// Nama kelompok yang memakai ikon kelompok lain.
for(const[b,l]of Object.entries({'Arsip Akademik':'Arsip','Tugas Mengajar':'Wali Kelas','Perencanaan Pembelajaran':'Pembelajaran','Pelaksanaan Pembelajaran':'Ujian & Bank Soal','Tugas dan Ujian':'Penugasan Online','Tindak Lanjut':'Perkembangan','Pembinaan Siswa':'Pembinaan','Hasil Belajar':'Penilaian','Perbaikan Belajar':'Aktivitas','Data Anak':'Anak Saya','Akademik Anak':'Akademik','Kehadiran Anak':'Presensi','Pembinaan Anak':'Pembinaan','Akun':'Profil','Kegiatan Sekolah':'Wali Kelas','Kehadiran':'Presensi','Komunikasi Sekolah':'Komunikasi'}))_ikonMenu[b]=_ikonMenu[l];
const _ikon=n=>`<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="${_ikonMenu[n]||_ikonMenu._}"/></svg>`;

// (1) Identitas SEKOLAH: nama + logo dari Profil Sekolah. Dipanggil lagi setelah Profil Sekolah disimpan.
function isiHeaderSidebar(){
 const sk=(typeof SEKOLAH!=='undefined'&&SEKOLAH)||{},nama=sk.nama||'Sekolah';
 const u=fotoUrl(sk.logo),logo=`<img src="${esc(u||ROOT+'assets/image/favicon-192.png')}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`;
 const tn=_id('tn');if(tn)tn.textContent=nama;
 const tl=_id('tl');if(tl)tl.innerHTML=logo;
 const ts=_id('tentangSekolah');if(ts)ts.textContent=nama;
 _setJudul(document.title)}
// Judul tab = "<halaman> — SAKTI".
function _setJudul(t){
 const j=String(t||'').split(' — ')[0].trim()||SAKTI_APP.nama;
 document.title=j===SAKTI_APP.nama?j:j+' — '+SAKTI_APP.nama;
}
// (3) Identitas PENGGUNA yang sedang masuk: foto, nama, peran.
function isiProfilSidebar(){
 const p=_id('prof');if(!p)return;
 const wk=ME.waliKelas||[],bn=ME.binaan||[],adm=ADM();
 const peran=adm?'Admin Sekolah':ME.role=='wali_murid'?'Orang Tua Siswa':ME.role=='siswa'?'Siswa':['Guru',wk.length?'Wali Kelas '+wk.join(', '):'',bn.length?'Wali Siswa':''].filter(Boolean).join(' · ');
 const kunci=[ME.foto,ME.nama,peran].join('|');if(p.dataset.k===kunci)return;   // tidak digambar ulang bila tidak berubah
 p.dataset.k=kunci;
 p.innerHTML=`${avatar(ME.foto,ME.nama,'ava-xl')}<b class=pn>${esc(ME.nama)}</b><small>${esc(peran)}</small>`}

// Muat sidebar.css (file terpisah, ubah tampilan sidebar di sana).
function pasangGayaProfil(){
 if(_id('css-sidebar'))return;
 const l=document.createElement('link');l.id='css-sidebar';l.rel='stylesheet';
 l.href=ROOT+'assets/css/sidebar.css';
 document.head.appendChild(l)}

// (2) Identitas APLIKASI: modal "Tentang Aplikasi" (gaya di assets/css/sidebar.css).
function buatModalTentang(){
 if(_id('modalTentang'))return;
 document.body.insertAdjacentHTML('beforeend',`
<div id="modalTentang" class="modal-tentang" role="dialog" aria-modal="true" aria-labelledby="judulTentang">
 <div class="modal-tentang-box">
  <div class="mt-head">
   <button type="button" id="tutupTentang" class="tutup-modal" aria-label="Tutup">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
   </button>
   <div class="mt-brand">
    <img src="${ROOT}assets/image/logo.png" alt="Logo SAKTI" class="logo-tentang" onerror="this.style.display='none'">
    <div class="mt-garis-v"></div>
    <div class="mt-judul">
     <h2 id="judulTentang">${SAKTI_APP.nama}</h2>
     <h3>${SAKTI_APP.lengkap}</h3>
    </div>
   </div>
   <p>Aplikasi digital terintegrasi untuk membantu pengelolaan administrasi akademik sekolah dan kegiatan pembelajaran secara efektif dan terorganisasi.</p>
  </div>
  <div class="modal-tentang-body">
   <div class="mt-sec"><span class="mt-pill">
    <svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M12 11v6" stroke="#0b57d0" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="7.2" r="1.6" fill="#0b57d0"/></svg>
    Informasi Aplikasi</span></div>
   <div class="mt-row"><span class="mt-ic ic-biru"><svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01"/></svg></span><span class="mt-label">Sekolah</span><b class="mt-val val-biru" id="tentangSekolah"></b></div>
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
 const modal=_id('modalTentang'),buka=_id('aboutApp'),tutup=_id('tutupTentang');
 isiHeaderSidebar();
 buka.onclick=e=>{e.preventDefault();sidebarBuka(false);
  modal.classList.add('show');document.body.classList.add('modal-open');tutup.focus()};
 const tutupModal=()=>{modal.classList.remove('show');document.body.classList.remove('modal-open');buka.focus()};
 tutup.onclick=tutupModal;
 modal.addEventListener('click',ev=>{if(ev.target===modal)tutupModal()});
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&modal.classList.contains('show'))tutupModal()})}

// Lencana periode aktif (satu sumber: Akademik > Periode Akademik) + pemilih ARSIP terpisah (hanya baca).
// Guru/siswa/orang tua tidak dapat mengganti periode aktif; admin menuju halaman Periode Akademik.
function isiPeriodeTopbar(){
 const per=_id('per');if(!per)return;
 per.textContent=Periode.label(AKTIF.ta,AKTIF.sem);
 if(ADM()&&!per.classList.contains('klik')){per.classList.add('klik');per.setAttribute('role','link');per.tabIndex=0;
  const ke=()=>{const u=ROOT+A+'akademik/periode.html';window.SAKTIRouter?window.SAKTIRouter.go(u):location.href=u};
  per.onclick=ke;per.onkeydown=e=>{if(e.key=='Enter')ke()}}
 pasangBannerArsip();muatPilihanArsip()}
let _arsipMuat=null;
function muatPilihanArsip(){
 const ar=_id('arsip');if(!ar||!(ADM()||ME.role=='guru')||_arsipMuat)return;
 _arsipMuat=DB.list('periode',{all:true}).then(l=>{
  const t=l.filter(x=>x.status=='ditutup').sort((a,b)=>String(b.id).localeCompare(String(a.id)));
  if(!t.length){ar.hidden=true;ar.innerHTML='';return}
  const v=Periode.lihat(),cur=v?idPeriode(v.ta,v.sem):'';
  ar.innerHTML='<option value="">Arsip: periode aktif</option>'+t.map(x=>`<option value="${esc(x.id)}"${x.id==cur?' selected':''}>Arsip ${esc(Periode.label(x.ta,x.sem))}</option>`).join('');
  ar.hidden=false;
  ar.onchange=()=>{const p=t.find(x=>x.id==ar.value);Periode.setLihat(p||null);pasangBannerArsip();(window.SAKTIRouter?.refresh()||location.reload())}
 }).catch(()=>{}).finally(()=>{_arsipMuat=null})}
// Spanduk jelas bila sedang melihat arsip: semua data hanya dibaca.
function pasangBannerArsip(){
 let b=_id('bannerArsip');const v=Periode.lihat();
 if(!v){if(b)b.remove();return}
 if(!b){b=document.createElement('div');b.id='bannerArsip';b.setAttribute('role','status');const tp=_id('top');tp?tp.after(b):document.body.prepend(b)}
 b.innerHTML=`Mode arsip: <b>${esc(Periode.label(v.ta,v.sem))}</b> \u2014 data hanya dapat dilihat. <a href="#" id="arsipKeluar">Kembali ke periode aktif</a>`;
 b.querySelector('#arsipKeluar').onclick=e=>{e.preventDefault();Periode.setLihat(null);const ar=_id('arsip');if(ar)ar.value='';pasangBannerArsip();(window.SAKTIRouter?.refresh()||location.reload())}}

/* ---------- Menu (akordeon: hanya satu kelompok terbuka) ---------- */
let _sigMenu='';
function htmlMenu(){
 return menuUntuk().map(([n,l])=>n=='Dashboard'
  ?`<a class="mi-dash" href="${ROOT}${l[0][0]}">${_ikon(n)}<span>${esc(l[0][1])}</span></a>`
  :`<details class="grp"><summary>${_ikon(n)}<span>${esc(n)}</span></summary><div class="grp-isi">${l.map(([f,t])=>`<a href="${ROOT}${f}">${esc(t)}</a>`).join('')}</div></details>`).join('')}
// Menu digambar ulang HANYA bila isinya berubah (mis. penugasan Wali Kelas/Wali Siswa baru dari admin). Sidebar & bilah atas tidak ikut dibangun ulang.
function isiMenu(){
 const nav=_id('menuNav');if(!nav)return;
 const sig=ME.role+'|'+menuUntuk().map(g=>g[0]+':'+g[1].length).join(',');
 if(sig===_sigMenu)return;
 _sigMenu=sig;nav.innerHTML=htmlMenu();
 const kotak=_id('menuCariBox');if(kotak)kotak.hidden=nav.querySelectorAll('a').length<14;
 const ci=_id('menuCari');if(ci&&ci.value){ci.value='';cariMenu()}
 tandaiMenuAktif()}
function cariMenu(){
 const nav=_id('menuNav'),q=(_id('menuCari').value||'').trim().toLowerCase(),kosong=_id('menuKosong');if(!nav)return;
 nav.classList.toggle('mencari',!!q);let ada=0;
 nav.querySelectorAll('details.grp').forEach(d=>{
  let cocok=0;d.querySelectorAll('.grp-isi a').forEach(a=>{const ok=!q||a.textContent.toLowerCase().includes(q)||d.firstElementChild.textContent.toLowerCase().includes(q);a.hidden=!ok;if(ok)cocok++});
  d.hidden=!cocok;ada+=cocok;if(q)d.open=!!cocok});
 nav.querySelectorAll('.mi-dash').forEach(a=>{const ok=!q||a.textContent.toLowerCase().includes(q);a.hidden=!ok;if(ok)ada++});
 if(kosong)kosong.hidden=!(q&&!ada);
 if(!q){nav.querySelectorAll('details[open]').forEach(d=>d.open=false);tandaiMenuAktif()}}
// Halaman detail (tidak ada di menu) -> menu induk yang tetap ditandai.
const HALAMAN_INDUK={[G+'tugas/hasil-tugas.html']:G+'tugas/daftar-tugas.html',[G+'ujian/hasil-ujian.html']:G+'ujian/daftar-ujian.html',
 'SISWA/tugas/kerjakan.html':'SISWA/tugas/daftar.html','SISWA/ujian/kerjakan.html':'SISWA/ujian/daftar.html','SISWA/ujian/hasil.html':'SISWA/ujian/daftar.html'};
function tandaiMenuAktif(){
 const nav=_id('menuNav');if(!nav)return;
 const cur=new URL(location.href);let aktif=null;
 const anak=Object.keys(HALAMAN_INDUK).find(f=>new URL(ROOT+f).pathname===cur.pathname);
 if(anak)cur.pathname=new URL(ROOT+HALAMAN_INDUK[anak]).pathname;
 nav.querySelectorAll('a[href]').forEach(a=>{
  let on=false;try{on=new URL(a.href,location.href).pathname===cur.pathname}catch(_){}
  a.classList.toggle('on',on);if(on){a.setAttribute('aria-current','page');aktif=a}else a.removeAttribute('aria-current')});
 if(aktif&&!nav.classList.contains('mencari')){
  const d=aktif.closest('details');if(d&&!d.open)d.open=true;
  nav.querySelectorAll('details[open]').forEach(o=>{if(o!==d)o.open=false});
  try{aktif.scrollIntoView({block:'nearest'})}catch(_){}}}

/* ---------- Laci sidebar di HP ---------- */
function sidebarBuka(b){
 const s=_id('side');if(!s)return;
 const buka=b===undefined?!s.classList.contains('open'):!!b;
 s.classList.toggle('open',buka);
 const m=_id('menu');if(m)m.setAttribute('aria-expanded',buka?'true':'false')}

function buildSidebar(){
 if(_id('side')){isiMenu();return}   // sidebar sudah ada: jangan dibangun ulang
 pasangGayaProfil();
 const s=document.createElement('aside');s.id='side';s.setAttribute('aria-label','Navigasi utama');
 const profHref=ROOT+(ADM()?A+'pengaturan/profil-saya.html':ME.role=='wali_murid'?OT+'pengaturan/profil.html':ME.role=='siswa'?'SISWA/profil/profil.html':G+'pengaturan/profil.html');
 s.innerHTML=`<div class=side-scroll><a class=prof id=prof href="${profHref}" title="Ubah profil &amp; foto"></a><div class=prof-sep></div>`+
  `<div class="menu-cari" id="menuCariBox" hidden><input id="menuCari" type="search" placeholder="Cari menu…" autocomplete="off" aria-label="Cari menu"></div>`+
  `<nav id="menuNav" aria-label="Menu"></nav><p id="menuKosong" class="menu-kosong" hidden>Menu tidak ditemukan.</p></div>`+
  `<div class=foot><a href="#" id="aboutApp" role="button">Tentang Aplikasi</a><a href="#" id="out">Keluar</a></div>`;
 const t=document.createElement('header');t.id='top';
 t.innerHTML=`<button id=menu type="button" aria-label="Buka menu" aria-controls="side" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Menu</span></button><span id=tl></span><b class=tn id=tn></b><span class=sp></span><span id=per class=per-badge title="Periode akademik aktif sekolah"></span><select id=arsip class=per-arsip aria-label="Lihat arsip periode (hanya baca)" hidden></select><button id=bt type="button">Bantuan</button><button id=th type="button">Mode gelap</button>`;
 const bk=document.createElement('div');bk.className='side-back';bk.id='sideBack';
 document.body.prepend(t);document.body.prepend(s);s.after(bk);
 const nav=_id('menuNav');
 // Akordeon (delegasi pada <nav>, tetap berlaku setelah menu digambar ulang): membuka satu kelompok menutup yang lain.
 // Memakai klik pada <summary> (juga dipicu Enter/Spasi) agar urutannya pasti; bukan event "toggle" yang asinkron.
 nav.addEventListener('click',e=>{const sm=e.target.closest&&e.target.closest('summary');if(!sm||nav.classList.contains('mencari'))return;
  const d=sm.parentElement;if(d.open)return;
  nav.querySelectorAll('details[open]').forEach(o=>{if(o!==d)o.open=false})});
 _id('menuCari').addEventListener('input',cariMenu);
 isiHeaderSidebar();isiProfilSidebar();isiMenu();
 isiPeriodeTopbar();
 _id('th').onclick=balikMode;
 _id('bt').onclick=()=>bukaBantuan();
 _id('menu').onclick=()=>sidebarBuka();
 bk.onclick=()=>sidebarBuka(false);
 _id('out').onclick=e=>{e.preventDefault();keluar()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')sidebarBuka(false)});
 window.addEventListener('resize',()=>{if(innerWidth>820)sidebarBuka(false)});
 buatModalTentang();pasangTombolUnduh()}

/* =====================================================
   SAKTI HYBRID SPA — LAYOUT PERSISTEN + PARTIAL RENDERING
   Sidebar/topbar/Firebase/Auth tetap hidup. Hanya #main yang diganti.
   - Skrip file (src) dimuat SATU kali; skrip inline halaman (Boot) dijalankan tiap kunjungan dalam blok terisolasi.
   - CSS global dimuat sekali; CSS halaman dipasang saat dibutuhkan dan dilepas saat halaman ditinggalkan.
   - Halaman dapat mendaftarkan pembersihan lewat SAKTIPage (onLeave, listen, interval, observer, cegah).
===================================================== */
let navId=0;
let _pathAktif=location.pathname+location.search;
let _hrefAktif=location.href;
let _muat=null;
let _navController=null;
const _bersihHalaman=[];            // pembersih milik halaman yang sedang tampil
const _penjaga=[];                  // penjaga "tinggalkan halaman?" milik halaman yang sedang tampil
const _skripSedangMuat=new Map();   // url skrip -> Promise (mencegah muat ganda saat navigasi saling menyalip)
const CSS_GLOBAL=/\/assets\/css\/(style|ui-global|tema|sidebar)\.css(\?|$)|^https?:\/\/fonts\.(googleapis|gstatic)\.com\//i;
const JS_MIME=['text/javascript','application/javascript','application/ecmascript','text/ecmascript'];
const _batal=()=>{const e=new Error('Navigasi digantikan oleh permintaan lain.');e.name='AbortError';return e};
// Hanya halaman ber-layout (punya #main + sidebar) yang boleh dimuat sebagian. Halaman masuk/publik dimuat penuh.
const _adaShell=u=>u.href.startsWith(ROOT)&&(/\/(ADMIN|GURU|SISWA|ORANGTUA)\//.test(u.pathname)||/\/dashboard-(admin|guru|siswa|orangtua)\.html$/.test(u.pathname));

function _daftarMuat(){
 if(_muat)return _muat;
 const awal=document.baseURI;
 _muat={js:new Set(),css:new Set(),halaman:new Map()};
 document.querySelectorAll('script[src]').forEach(x=>_muat.js.add(new URL(x.getAttribute('src'),awal).href));
 document.querySelectorAll('link[rel~="stylesheet"]').forEach(x=>{
  const h=new URL(x.getAttribute('href'),awal).href;_muat.css.add(h);
  if(!CSS_GLOBAL.test(h)&&x.id!=='css-sidebar'){x.dataset.saktiHalaman='1';_muat.halaman.set(h,x)}});
 return _muat}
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
function _panelGalat(main,judul,pesan,ulang){
 const aman=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let rumahUrl='';try{if(typeof rumah==='function'&&ME)rumahUrl=ROOT+rumah(ME.role)}catch(_){}
 main.innerHTML=`<section class="card sakti-galat" role="alert"><h2>${aman(judul)}</h2><p>${aman(pesan)}</p><p><button type="button" class="btn" data-sakti-ulang="${aman(ulang||location.href)}">Coba lagi</button>${rumahUrl?` <a class="btn2" href="${aman(rumahUrl)}">Ke beranda</a>`:''}</p></section>`}
// Pasang CSS. Halaman = tautan milik halaman (dilepas saat ditinggalkan); lainnya = global (sekali, permanen).
function _pasangCSS(abs,muat,halaman){
 return new Promise(ok=>{
  const n=document.createElement('link');n.rel='stylesheet';n.href=abs;if(halaman)n.dataset.saktiHalaman='1';
  const selesai=()=>{clearTimeout(tm);n.onload=n.onerror=null;ok()};
  const tm=setTimeout(selesai,8000);   // CSS yang gagal/lambat tidak boleh menahan navigasi
  n.onload=n.onerror=selesai;document.head.appendChild(n);
  muat.css.add(abs);if(halaman)muat.halaman.set(abs,n)})}
async function _muatCSS(doc,url,muat,id){
 const perlu=new Set(),antri=[];
 for(const l of doc.head.querySelectorAll('link[rel~="stylesheet"]')){
  const abs=new URL(l.getAttribute('href'),url).href;
  if(CSS_GLOBAL.test(abs)){if(!muat.css.has(abs))antri.push(_pasangCSS(abs,muat,false));continue}
  perlu.add(abs);if(!muat.halaman.has(abs))antri.push(_pasangCSS(abs,muat,true))}
 await Promise.all(antri);
 if(id!==navId)throw _batal();
 const inline=new Set();
 doc.head.querySelectorAll('style').forEach(st=>{
  const h=String(hashText(st.textContent));inline.add(h);
  if(!document.head.querySelector(`style[data-sakti-page-style="${h}"]`)){
   const n=document.createElement('style');n.dataset.saktiPageStyle=h;n.textContent=st.textContent;document.head.appendChild(n)}});
 return {perlu,inline}}
// Dipanggil SETELAH isi halaman baru terpasang (tanpa kedipan): lepas CSS halaman yang tidak dibutuhkan lagi.
function _buangCSSLama(muat,{perlu,inline}){
 [...muat.halaman].forEach(([h,el])=>{if(!perlu.has(h)){el.remove();muat.halaman.delete(h);muat.css.delete(h)}});
 document.head.querySelectorAll('style[data-sakti-page-style]').forEach(st=>{if(!inline.has(st.dataset.saktiPageStyle))st.remove()})}
function hashText(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
// Judul, deskripsi, canonical mengikuti halaman yang dibuka.
function _sinkronHead(doc,url){
 const abs=el=>{const c=el.cloneNode(true);if(c.hasAttribute('href'))c.setAttribute('href',new URL(c.getAttribute('href'),url).href);return c};
 [['meta[name="description"]',true],['link[rel="canonical"]',true],['meta[name="robots"]',false],['meta[name="theme-color"]',false]].forEach(([sel,hapus])=>{
  const s=doc.head.querySelector(sel),k=document.head.querySelector(sel);
  if(s){const c=abs(s);k?k.replaceWith(c):document.head.appendChild(c)}else if(k&&hapus)k.remove()});
 if(doc.documentElement.lang)document.documentElement.lang=doc.documentElement.lang}
async function _muatScript(s,url,muat,id){
 const tipe=(s.getAttribute('type')||'').trim().toLowerCase(),modul=tipe==='module';
 if(tipe&&!modul&&!JS_MIME.includes(tipe))return;
 const src=s.getAttribute('src');
 if(src){
  const abs=new URL(src,url).href;
  if(muat.js.has(abs))return;
  let p=_skripSedangMuat.get(abs);
  if(!p){
   p=new Promise((ok,gagal)=>{
    const n=document.createElement('script');if(modul)n.type='module';
    ['crossorigin','integrity','referrerpolicy'].forEach(a=>{if(s.hasAttribute(a))n.setAttribute(a,s.getAttribute(a))});
    n.src=abs;n.async=false;
    n.onload=()=>{muat.js.add(abs);ok()};
    n.onerror=()=>{n.remove();gagal(new Error('Gagal memuat skrip: '+abs))};
    document.body.appendChild(n)
   }).finally(()=>_skripSedangMuat.delete(abs));
   _skripSedangMuat.set(abs,p)}
  await p;
 }else if(s.textContent.trim()){
  // Skrip inline halaman (Boot, dsb.): modul tetap modul; skrip biasa dibungkus blok agar const/let antarhalaman tidak bentrok.
  const n=document.createElement('script');
  if(modul){n.type='module';n.textContent=s.textContent}else n.textContent='{\n'+s.textContent+'\n}';
  document.body.appendChild(n);n.remove();
 }
 if(id!==navId)throw _batal();
}
// Halaman yang ditinggalkan: beri tahu modul (asal & tujuan yang benar), lalu jalankan pembersih terdaftar.
function _tinggalkan(dari,ke){
 const pembersih=_bersihHalaman.splice(0);_penjaga.length=0;
 document.querySelectorAll('body > #md, body > .imp-lat, body > #imp-toast, body > .modal-halaman').forEach(e=>e.remove());
 document.dispatchEvent(new CustomEvent('sakti:page-leave',{detail:{from:dari,to:ke}}));
 pembersih.reverse().forEach(f=>{try{f()}catch(e){console.warn('Pembersihan halaman:',e)}})}
async function _izinKeluar(){
 for(const g of [..._penjaga]){
  let m='';try{m=g()}catch(_){}
  if(!m)continue;
  const ya=window.SAKTIUI&&SAKTIUI.confirm?await SAKTIUI.confirm(m,{judul:'Tinggalkan halaman?',ok:'Ya, tinggalkan',batal:'Tetap di sini',bahaya:true}):confirm(m);
  if(!ya)return false}
 return true}
async function pindah(url,push=true){
 const target=new URL(url,location.href);
 if(target.origin!==location.origin||!_adaShell(target)){location.href=target.href;return}
 const dari=_hrefAktif;
 let main=_id('main');
 if(!main){location.href=target.href;return}
 const segar=!push&&dari===target.href;   // muat ulang halaman yang sama (mis. ganti periode)
 if(!segar&&_penjaga.length&&!(await _izinKeluar())){
  if(!push&&location.href!==dari)history.pushState({sakti:true},'',dari);   // batalkan Back/Forward
  return}
 const id=++navId,muat=_daftarMuat();
 if(_navController)_navController.abort();
 _navController=new AbortController();
 let sudahKeluar=false,sudahUrl=false;
 document.documentElement.classList.add('sakti-nav');
 main.setAttribute('aria-busy','true');main.classList.add('sakti-main-loading');
 if(!main.childElementCount)_skeleton(main);
 try{
  const r=await fetch(target.href,{credentials:'same-origin',cache:'default',signal:_navController.signal});
  if(!r.ok)throw new Error('Halaman tidak dapat dimuat (HTTP '+r.status+').');
  const doc=new DOMParser().parseFromString(await r.text(),'text/html');
  const baru=doc.getElementById('main');
  if(!baru)throw new Error('Struktur halaman tujuan tidak memiliki area #main.');
  if(id!==navId)return;
  const css=await _muatCSS(doc,target.href,muat,id);      // CSS dipasang sebelum isi diganti
  if(id!==navId)return;
  _tinggalkan(dari,target.href);sudahKeluar=true;           // page-leave: from = halaman asal, to = tujuan
  if(push)history.pushState({sakti:true},'',target.href);
  else if(location.href!==target.href)history.replaceState({sakti:true},'',target.href);
  sudahUrl=true;_hrefAktif=target.href;_pathAktif=target.pathname+target.search;
  _setJudul(doc.title);_sinkronHead(doc,target.href);tandaiMenuAktif();
  const frag=document.createElement('div');frag.innerHTML=baru.innerHTML;_urlAbsolutkan(frag,target.href);
  main.className=(baru.className||'')+' sakti-main-loading';
  main.replaceChildren(...Array.from(frag.childNodes));
  _buangCSSLama(muat,css);
  if(!main.childElementCount)_skeleton(main);
  main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});
  for(const sc of doc.querySelectorAll('script')){
   await _muatScript(sc,target.href,muat,id);
   if(id!==navId)return;
  }
  tandaiMenuAktif();
  try{main.setAttribute('tabindex','-1');main.focus({preventScroll:true})}catch(_){}
  document.dispatchEvent(new CustomEvent('sakti:route-scripts-ready',{detail:{url:target.href,from:dari}}));
 }catch(e){
  if(e.name==='AbortError')return;
  console.error('Navigasi SAKTI:',e);
  // Tidak pernah fallback ke full reload: sidebar & bilah atas tetap utuh, pengguna mendapat pesan di area utama.
  if(id===navId){
   if(!sudahKeluar){_tinggalkan(dari,target.href);sudahKeluar=true}
   if(!sudahUrl){if(push)history.pushState({sakti:true},'',target.href);else if(location.href!==target.href)history.replaceState({sakti:true},'',target.href);_hrefAktif=target.href;_pathAktif=target.pathname+target.search}
   const m=_id('main')||main;
   _panelGalat(m,'Halaman belum dapat dimuat',e.message||e,target.href);
   _setJudul('Halaman tidak dapat dimuat');tandaiMenuAktif();
  }
 }finally{
  if(id===navId){
   document.documentElement.classList.remove('sakti-nav');
   const m=_id('main');if(m){m.removeAttribute('aria-busy');m.classList.remove('sakti-main-loading')}}
 }
}
// API untuk modul halaman: semua yang didaftarkan di sini dibersihkan otomatis saat pengguna pindah halaman.
window.SAKTIPage={
 onLeave(fn){if(typeof fn==='function')_bersihHalaman.push(fn);return fn},
 listen(t,type,fn,opt){t.addEventListener(type,fn,opt);_bersihHalaman.push(()=>t.removeEventListener(type,fn,opt));return fn},
 interval(fn,ms){const h=setInterval(fn,ms);_bersihHalaman.push(()=>clearInterval(h));return h},
 timeout(fn,ms){const h=setTimeout(fn,ms);_bersihHalaman.push(()=>clearTimeout(h));return h},
 observer(o){_bersihHalaman.push(()=>{try{o.disconnect()}catch(_){}});return o},
 // fn() mengembalikan teks peringatan bila halaman tidak boleh ditinggalkan begitu saja (mis. ujian berlangsung), selain itu ''.
 cegah(fn){_penjaga.push(fn);return()=>{const i=_penjaga.indexOf(fn);if(i>=0)_penjaga.splice(i,1)}},
 sekarang(){return _hrefAktif}
};
window.SAKTIRouter={
 go(url){return pindah(url,true)},
 refresh(){return pindah(location.href,false)},
 current(){return location.href},
 isReady(){return !!_id('side')&&!!_id('main')},
 // Dipakai Boot bila halaman gagal menampilkan isi: pesan muncul di area utama bila area itu masih kosong / skeleton.
 galat(e){const m=_id('main');if(!m)return;
  if(m.childElementCount&&!m.querySelector(':scope > .sakti-page-loading'))return;
  _panelGalat(m,'Halaman belum dapat ditampilkan',e&&e.message||e,location.href)}
};
// Delegasi event hanya sekali. Sidebar dan layout tidak pernah diganti saat navigasi internal.
document.addEventListener('click',e=>{
 const ul=e.target.closest&&e.target.closest('[data-sakti-ulang]');
 if(ul){e.preventDefault();pindah(ul.getAttribute('data-sakti-ulang'),false);return}
 const a=e.target.closest('#side .side-scroll a[href], #main a[href]');if(!a)return;
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
 if(a.target&&a.target!=='_self')return;
 if(a.hasAttribute('download'))return;
 const u=new URL(a.href,location.href);
 if(u.origin!==location.origin||!u.pathname.endsWith('.html')||!_adaShell(u))return;
 if(u.pathname===location.pathname&&u.hash&&u.search===location.search)return;
 e.preventDefault();
 if(a.closest('#side'))sidebarBuka(false);
 if(u.href===location.href){pindah(u.href,false);return}
 pindah(u.href,true);
});
window.addEventListener('popstate',()=>{
 const p=location.pathname+location.search;if(p===_pathAktif)return;
 pindah(location.href,false);
});
try{history.scrollRestoration='manual'}catch(_){}
// Boot selesai (tiap halaman): lepas skeleton, segarkan menu / periode / tombol unduh tanpa membangun ulang layout.
document.addEventListener('sakti:page-ready',()=>{
 const m=_id('main');
 if(m){m.querySelectorAll(':scope > .sakti-page-loading').forEach(x=>x.remove())}
 if(!_id('side'))return;
 try{isiMenu();isiPeriodeTopbar();isiProfilSidebar();pasangTombolUnduh()}catch(e){console.warn('Penyegaran layout:',e)}
});

/* Unduh tabel halaman Laporan / Data Master / Monitoring sebagai CSV (dibuka di Excel). Hanya baris yang tampil.
   Satu tombol untuk seluruh sesi; tampil/sembunyi mengikuti halaman yang sedang dibuka (SPA). */
function pasangTombolUnduh(){
 let b=_id('btnUnduhCsv');
 const perlu=/\/(laporan|data-master|monitoring)\//.test(location.pathname);
 if(!b){
  const sel=c=>{
   let t=String(c.innerText||c.textContent||'').trim();
   if(/^[=+\-@]/.test(t)&&!/^-?\d+([.,]\d+)?$/.test(t))t="'"+t;   // cegah rumus
   if(/^\d{10,}$/.test(t))t='\t'+t;                                  // NIS/No. KK tetap utuh
   return '"'+t.replace(/"/g,'""')+'"'};
  b=document.createElement('button');b.id='btnUnduhCsv';
  b.type='button';b.className='btn2 no-print';b.textContent='Unduh Excel (CSV)';
  b.style.cssText='position:fixed;right:16px;bottom:76px;z-index:30';
  b.onclick=()=>{
   const tabel=[...document.querySelectorAll('#main table')].filter(t=>t.offsetParent);
   if(!tabel.length)return toast('Belum ada tabel untuk diunduh.',false);
   const isi=tabel.map(t=>[...t.rows].filter(r=>r.offsetParent).map(r=>[...r.cells].map(sel).join(';')).join('\r\n')).join('\r\n\r\n');
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob(['\ufeffsep=;\r\n'+isi],{type:'text/csv;charset=utf-8'}));
   a.download=(document.title||'data').replace(/[^\w\- ]+/g,'')+'.csv';
   a.click();URL.revokeObjectURL(a.href)};
  document.body.appendChild(b)}
 b.hidden=!perlu}
