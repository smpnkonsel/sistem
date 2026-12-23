/* =====================================================
   ADMIN > DATA MASTER
   Halaman: Data Guru, Data Siswa, Data Kelas, Data Mapel, Penugasan Guru (Terpadu), Daftar Penugasan Mengajar, Penugasan Wali Siswa.
   Pemakaian di HTML: Boot(()=>AdmDataMaster.guru())   dst.
   Tabel sederhana memakai mesin Page() (assets/js/helper.js); layar khusus ditulis di bawah.
   Gaya kartu penugasan (.pg-*, .pw-*) ada di berkas CSS, bukan lagi inline.

   OPTIMASI FIRESTORE:
   - Semua pembacaan koleksi lewat cache memori bersama (Memo): masa berlaku 5 menit,
     permintaan bersamaan digabung. Cache ini DIBAGI dengan file Akademik (kunci: users, penugasan, jadwal, siswa, ...).
   - Setelah tambah/ubah/hapus, cache diperbarui lokal (tanpa baca ulang koleksi).
   - Ganti guru / filter / buka-tutup kartu hanya menggambar ulang dari memori.
   - sinkronKelas() dijalankan paling sering sekali per 5 menit (atau saat Muat ulang).
   - Sebelum menyimpan penugasan, data 'penugasan' dibaca segar satu kali (mencegah menimpa tugas guru lain).
   CATATAN: halaman/fungsi lain yang MENULIS ke koleksi siswa/kelas/users/mapel/penugasan
   (mis. ImportSiswa, Akun Guru) sebaiknya memanggil Memo.buang('nama') setelah berhasil.
===================================================== */

/* sinkronKelas() (dari helper) dijalankan paling sering sekali per 5 menit, kecuali dipaksa */
let SINK_T = 0;
async function sinkronHemat(paksa) {
  if (!paksa && Date.now() - SINK_T < 5 * 60e3) return;
  try {
    const baru = await sinkronKelas();
    SINK_T = Date.now();
    // Penulisan kelas baru sudah otomatis membuat cache 'kelas' kedaluwarsa (kait penulisan). Daftar siswa tidak diubah oleh
    // sinkron ini, jadi tidak dibuang (dulu dibuang lalu dibaca ulang: 2x baca seluruh siswa tiap membuka Data Kelas).
    if (baru) Memo.buang('opts:@kelas');
  } catch (_) {}
}

const KATEGORI_MAPEL=['Mata Pelajaran','Kokurikuler','Ekstrakurikuler'];
const AdmDataMaster={

/* ---------- Data Guru: tambah manual + impor banyak + unduh templat ----------
   Kolom: Nama, Email, NIP, No. HP, Jabatan, Mata Pelajaran. */
guru(){return Promise.resolve(Page({t:'Data Guru',col:'guru',f:[['nama','Nama','text'],['email','Email','ro'],['nip','NIP','text'],['hp','No. HP','text'],['jabatan','Jabatan','text'],['mapel','Mata Pelajaran','text']],mon:1,opt:['nip','hp','jabatan','mapel'],sort:'nama'})).then(a=>{
 // "mon" menyembunyikan tombol tambah bawaan; tombol tambah manual disisipkan di sini setelah Page() selesai.
 AdmDataMaster._tambahManual('guru',[['nama','Nama lengkap','text',1],['nip','NIP','text'],['hp','No. HP','text'],['jabatan','Jabatan','text'],['mapel','Mata Pelajaran','text']],'Tambah guru manual');ImportGuru();return a})},

/* ---------- Data Siswa ---------- */
siswa(){return Page({t:'Data Siswa',col:'siswa',f:[['nis','NIS/NISN','text'],['nama','Nama lengkap','text'],['kelas','Kelas','select','@kelas'],['jk','L/P','select',['L','P']],['agama','Agama','select',['Islam','Kristen','Katolik','Hindu','Buddha','Konghucu']],['nokk','No KK','text'],['hp','No Hp','text'],['tempatLahir','Tempat lahir','text'],['tanggalLahir','Tanggal lahir','date']],opt:['agama','hp','tempatLahir','tanggalLahir'],sort:'kelas'}).then(a=>{ImportSiswa();AdmDataMaster._tombolKK();return a})},

/* Tombol "Sinkron indeks KK": membangun ulang sagu_kk dari data siswa (dipakai orang tua untuk mendaftar).
   Memakai cache 'siswa' bila masih segar; dibuang dulu agar data terbaru yang dipakai. */
_tombolKK(){
 const bar=document.querySelector('#main .alat');if(!bar||document.getElementById('kk-sinkron'))return;
 const b=document.createElement('button');b.type='button';b.className='btn2';b.id='kk-sinkron';b.textContent='Sinkron indeks KK';
 bar.appendChild(b);
 b.onclick=async()=>{
  if(!(await SAKTIUI.confirm('Bangun ulang indeks No. KK dari Data Siswa? Indeks ini dipakai orang tua saat mendaftar.')))return;
  b.disabled=true;const teks=b.textContent;b.textContent='Memproses…';
  try{Memo.buang('siswa');const d=await Memo.ambil('siswa');toast(await KKIndeks.isiUlangIndeksKK(d))}
  catch(x){console.error('Sinkron KK:',x);toast('Gagal: '+(x.code||x.message),false)}
  finally{b.disabled=false;b.textContent=teks}}},
  
/* Tombol "Tambah guru manual" (Page 'mon' tidak menampilkan tombol tambah) */
_tambahManual(col,F,label){
 const bar=document.querySelector('#main .alat');if(!bar)return;
 const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;
 const sp=bar.querySelector('.sp');sp&&sp.parentNode===bar?bar.insertBefore(b,sp.nextSibling):bar.appendChild(b);
 b.onclick=()=>{const m=bukaModal(`<h3>${label}</h3><form class=fm id=fg>${F.map(([k,l,t,w])=>`<label>${l}<input name=${k} type=${t} autocomplete=off${w?' required':''}></label>`).join('')}<div class=alat><button class=btn>Simpan</button><button type=button class=btn2 id=bc>Batal</button></div></form>`,480);
  m.querySelector('#bc').onclick=tutupModal;
  m.querySelector('#fg').onsubmit=async e=>{e.preventDefault();const btn=e.submitter,d=Object.fromEntries(new FormData(e.target));if(btn)btn.disabled=true;
   try{
    if(col!=='guru')throw new Error('Form tambah manual ini hanya untuk guru.');
    if(!window.GuruUmum)throw new Error('GuruUmum belum dimuat. Periksa tag script guru-umum.js.');
    const ix=await GuruUmum.muatIndeks(),hasil=GuruUmum.terapkan(ix,d);
    if(hasil.status==='galat')throw new Error(hasil.galat);
    if(hasil.status==='tetap')throw new Error('Guru sudah ada dan datanya sama.');
    if(hasil.pindah&&!(await SAKTIUI.confirm('NIP atau ID guru berubah. Lanjutkan pemindahan dokumen ke ID baru?'))){if(btn)btn.disabled=false;return;}
    const q=GuruUmum.antrian();if(hasil.tulis)q.masuk(hasil.tulis.ref,hasil.tulis.data,{hapus:hasil.tulis.hapus,uid:hasil.tulis.uid});
    await GuruUmum.simpan(q.daftar());
    tutupModal();toast(hasil.status==='baru'?'Guru baru berhasil ditambahkan.':'Data guru berhasil diperbarui.');setTimeout(()=>window.SAKTIRouter?.refresh(),0)
   }catch(x){if(btn)btn.disabled=false;toast('Gagal menyimpan: '+x.message,false)}}}},

/* ---------- Data Mapel: Mata Pelajaran / Kokurikuler / Ekstrakurikuler ---------- */
mapel(){return Page({t:'Data Mapel',col:'mapel',ket:'Isi mapel sekolah dalam tiga jenis: <b>Mata Pelajaran</b>, <b>Kokurikuler</b>, dan <b>Ekstrakurikuler</b>.',
 f:[['kategori','Jenis','select',KATEGORI_MAPEL],['nama','Nama','text'],['jam','Jam per minggu','number']],
 opt:['jam'],fil:['kategori','jenis',KATEGORI_MAPEL],sort:'nama'}).then(a=>{ImportMapel();return a})},

/* ---------- Daftar Penugasan Guru (hanya lihat) ---------- */
async penugasanGuru(paksa=false){
 if(paksa)['users','penugasan','mapel','siswa'].forEach(n=>Memo.buang(n));
 const aman=async n=>{try{return (await Memo.ambil(n))||[]}catch(e){return[]}};
 const [gr,PN0,SW]=await Promise.all([Memo.ambil('users'),Memo.ambil('penugasan'),aman('siswa')]);
 const guruList=[...gr].sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id'));
 const PN=PN0.filter(x=>x.jenis!='wali_siswa'),WS=PN0.filter(x=>x.jenis=='wali_siswa');
 const FOTO0='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#dbe7ff"/><circle cx="50" cy="38" r="18" fill="#8aa4d6"/><path d="M14 100c4-24 20-34 36-34s32 10 36 34z" fill="#8aa4d6"/></svg>');

 // Foto profil dari sagu_users.foto (tautan Google Drive diubah agar bisa tampil di <img>)
 const idDrive=u=>{u=String(u||'').trim();if(!u)return'';
  const m=u.match(/\/file\/d\/([\w-]+)/)||u.match(/[?&]id=([\w-]+)/)||u.match(/\/d\/([\w-]+)/);
  if(m)return m[1];return /^[\w-]{25,}$/.test(u)?u:''};
 const fotoGuru=g=>{const u=String(g.foto||'').trim();if(!u)return FOTO0;
  if(u.startsWith('data:'))return u;
  const id=idDrive(u);return id?'https://drive.google.com/thumbnail?id='+id+'&sz=w200':u};

 // Siswa binaan satu guru: dari penugasan wali_siswa; cadangan dari array binaanNis di data guru.
 // Urut: kelas terkecil -> terbesar, lalu nama.
 const siswaGuru=g=>{
  let sis=WS.filter(x=>x.guruId==g.uid&&pnBerlaku(x)).map(x=>({nama:x.nama,nis:x.nis,kelas:x.kelas}));
  if(!sis.length&&Array.isArray(g.binaanNis))sis=g.binaanNis.map(n=>{const s=SW.find(y=>String(y.nis||y.id)==String(n));return{nama:s?s.nama:'(nama belum ditemukan)',nis:n,kelas:s?(s.kelas||'-'):'-'}});
  return sis.sort((a,b)=>urutKelas(String(a.kelas||''),String(b.kelas||''))||String(a.nama).localeCompare(String(b.nama),'id'))};

 // CSS khusus halaman ini (prefix gk- agar tidak bentrok dengan CSS lama)
 ['gk-css','gk-css2','gk-css3'].forEach(i=>document.getElementById(i)?.remove());
 const st=document.createElement('style');st.id='gk-css3';
 st.textContent=`
  .gk-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(320px,1fr))!important;gap:16px;align-items:start;column-count:auto!important}
  .gk-kartu{background:#f4f7ff;border-radius:18px;padding:14px;box-shadow:0 2px 10px rgba(40,70,140,.12);cursor:pointer;box-sizing:border-box;min-width:0}
  .gk-kartu:hover{box-shadow:0 4px 16px rgba(40,70,140,.2)}
  .gk-head{display:flex!important;align-items:center;gap:12px}
  .gk-kartu img.gk-foto{width:56px!important;height:56px!important;max-width:56px!important;border-radius:50%!important;object-fit:cover;background:#dbe7ff;border:2px solid #fff;flex:0 0 56px;display:block}
  .gk-nama{flex:1;font-size:15px;line-height:1.3;color:#1b2a4e;min-width:0}
  .gk-go{width:30px;height:30px;min-width:30px;border:0;border-radius:50%;background:#2f62e0;color:#fff;font-size:12px;cursor:pointer;padding:0}
  .gk-info{display:grid!important;grid-template-columns:1.4fr 1fr;gap:10px;margin-top:12px}
  .gk-kotak{border-radius:12px;padding:10px;display:flex!important;flex-direction:column;gap:2px;font-size:13px;color:#1b2a4e;min-width:0}
  .gk-kotak .gk-lbl{display:block;font-weight:600;font-size:11px}
  .gk-kotak .gk-val{display:block;font-weight:700;font-size:13px;margin-bottom:8px;line-height:1.35;word-break:break-word}
  .gk-biru{background:#dfe8ff}.gk-biru .gk-lbl{color:#1f3fa0}
  .gk-hijau{background:#dff5e3}.gk-hijau .gk-lbl{color:#1b7a3a}
  .gk-angka{font-size:18px!important;text-align:center}
  .gk-lihat{margin-top:auto;font-size:12px;font-weight:600;color:#2f62e0;text-align:center;text-decoration:none;border-top:1px solid #bfe3c7;padding-top:6px;display:block}
  .gk-scroll{max-height:60vh;overflow:auto;margin-top:8px}
  .gk-tb{width:100%;border-collapse:collapse;font-size:14px}
  .gk-tb th{position:sticky;top:0;text-align:left;font-size:12px;font-weight:700;color:#1f3fa0;background:#dfe8ff;padding:8px 10px}
  .gk-tb td{padding:7px 10px;border-bottom:1px solid #e1e8f8;vertical-align:top}
  .gk-tb th:last-child,.gk-tb td:last-child{width:80px;white-space:nowrap}
  @media(max-width:480px){.gk-grid{grid-template-columns:1fr!important}.gk-info{grid-template-columns:1fr}}`;
 document.head.appendChild(st);

 Q('main').innerHTML=`<h1>Daftar Penugasan Guru</h1>
  <p><small>Tahun pelajaran ${esc(AKTIF.ta)}. Klik kartu guru atau "Lihat Detail" untuk melihat siswa binaannya. Halaman ini hanya untuk melihat data; penugasan diatur di Penugasan Guru (Terpadu).</small></p>
  <div class=alat><input id=dq placeholder="Cari guru, kelas, mapel, atau siswa..."><button type=button class="btn2 ghost" id=dr>Muat ulang</button></div>
  <div class="gk-grid" id=pg></div>`;

 const gambar=()=>{
  const q=Q('dq').value.toLowerCase().trim();
  const kartu=guruList.map(g=>{
   const L=PN.filter(x=>x.guruId==g.uid&&pnBerlaku(x));
   const per=new Map();L.forEach(x=>{if(!per.has(x.kelas))per.set(x.kelas,[]);per.get(x.kelas).push(x)});
   const daftarKelas=[...per.keys()].sort(urutKelas);
   const daftarMapel=[...new Set(L.map(x=>x.mapel))].sort((a,b)=>String(a).localeCompare(String(b),'id'));
   const sis=siswaGuru(g);
   if(q&&!(g.nama+' '+L.map(x=>x.kelas+' '+x.mapel).join(' ')+' '+sis.map(x=>x.nama+' '+x.nis+' '+x.kelas).join(' ')).toLowerCase().includes(q))return'';
   return`<div class=gk-kartu data-g="${esc(g.uid)}">
    <div class=gk-head>
     <img class=gk-foto src="${esc(fotoGuru(g))}" data-id="${esc(idDrive(g.foto))}" referrerpolicy="no-referrer" alt="">
     <strong class=gk-nama>${esc(g.nama)}</strong>
     <button type=button class=gk-go aria-label="Lihat siswa binaan">&#10095;</button>
    </div>
    <div class=gk-info>
     <div class="gk-kotak gk-biru">
      <span class=gk-lbl>Mapel yang Diampu</span><span class=gk-val>${daftarMapel.length?daftarMapel.map(esc).join(', '):'-'}</span>
      <span class=gk-lbl>Kelas</span><span class=gk-val>${daftarKelas.length?daftarKelas.map(esc).join(', '):'-'}</span>
     </div>
     <div class="gk-kotak gk-hijau">
      <span class=gk-lbl>Siswa Binaan</span><span class="gk-val gk-angka">${sis.length} Siswa</span>
      <a class=gk-lihat href="#" role=button>Lihat Detail &rarr;</a>
     </div>
    </div></div>`}).join('');
  Q('pg').innerHTML=kartu||'<p class=kosong>Tidak ada guru yang cocok.</p>';
  // Bila foto gagal dimuat: coba alamat Drive cadangan, terakhir pakai foto bawaan
  Q('pg').querySelectorAll('img.gk-foto').forEach(im=>{im.onerror=()=>{
   const id=im.dataset.id,n=+(im.dataset.n||0);
   const alt=id?['https://lh3.googleusercontent.com/d/'+id+'=w200','https://drive.google.com/uc?export=view&id='+id,'https://drive.google.com/thumbnail?id='+id+'&sz=w400']:[];
   if(n<alt.length){im.dataset.n=n+1;im.src=alt[n]}else{im.onerror=null;im.src=FOTO0}}})};

 // Popup daftar siswa binaan (dua kolom: Nama, Kelas)
 const lihatSiswa=g=>{
  const L=siswaGuru(g);
  const m=bukaModal(`<div class="bt-head"><h3>Siswa Binaan &mdash; ${esc(g.nama)} (${L.length})</h3><button type=button class=btn2 id=sx>Tutup</button></div>
   <div class=alat><input id=sq placeholder="Cari nama atau kelas..."></div><div class=gk-scroll id=sl></div>`,640);
  const isi=()=>{const c=m.querySelector('#sq').value.toLowerCase().trim();
   const T=L.filter(s=>(String(s.nama)+' '+String(s.kelas)).toLowerCase().includes(c));
   m.querySelector('#sl').innerHTML=T.length?`<table class=gk-tb><thead><tr><th>Nama</th><th>Kelas</th></tr></thead><tbody>${T.map(s=>`<tr><td>${esc(s.nama)}</td><td>${esc(s.kelas||'-')}</td></tr>`).join('')}</tbody></table>`:`<p class=kosong>${L.length?'Tidak ada siswa yang cocok.':'Belum ada siswa binaan.'}</p>`};
  m.querySelector('#sq').oninput=isi;m.querySelector('#sx').onclick=tutupModal;isi()};

 Q('dq').oninput=gambar;
 Q('dr').onclick=()=>AdmDataMaster.penugasanGuru(true);
 Q('pg').addEventListener('click',e=>{
  const k=e.target.closest('.gk-kartu');if(!k)return;
  e.preventDefault();
  const g=guruList.find(x=>String(x.uid)===k.dataset.g);if(g)lihatSiswa(g)});
 gambar()},

/* ---------- Data Kelas: kelas dari Data Siswa + wali kelas (diganti lewat Edit data) + lihat siswa ---------- */
kelas(){
 const db=firebase.firestore(),$=id=>document.getElementById(id);
 const rapikan=s=>String(s??'').replace(/\s+/g,' ').trim(),kunci=k=>rapikan(k).toUpperCase().replace(/[.\-_\s]+/g,'');
 const bersih=(...n)=>n.forEach(x=>Memo.buang(x));
 $('main').innerHTML=`<section class="dk"><h1>Data Kelas</h1><p class="sub" id="dk-info">Memuat data…</p>
  <div class="bar"><input id="dk-baru" placeholder="Nama kelas baru, mis. VII A" maxlength="20" aria-label="Nama kelas baru"><button type="button" class="btn" id="dk-tambah">Tambah kelas</button><span class="sp"></span><button type="button" class="btn2" id="dk-muat">Muat ulang</button></div>
  <div class="warn" id="dk-warn" hidden></div>
  <div class="tbl"><table><thead><tr><th>Kelas</th><th>Wali kelas</th><th>Jumlah siswa</th><th>Jam per minggu</th><th></th></tr></thead><tbody id="dk-tb"><tr><td class="kosong" colspan="5">Memuat…</td></tr></tbody></table></div>
  <p class="catatan">Kelas dibuat di sini atau muncul otomatis dari Data Siswa. Klik <b>Edit data</b> untuk mengganti wali kelas, dan <b>Lihat siswa</b> untuk melihat siswa pada kelas tersebut. Jam per minggu dihitung dari Jadwal. Wali kelas dipilih dari guru yang akunnya sudah aktif dan langsung tersimpan.</p></section>`;
 let baris=[],guru=[],SIS=[],adaJadwal=false;
 /* baca koleksi sagu_<n> lewat cache bersama; bentuk hasil {ok,d|galat} sama seperti sebelumnya */
 const ambil=async(n,paksa)=>{try{return{ok:true,d:await Memo.ambil(n,paksa)}}catch(e){return{ok:false,galat:e}}};
 const idDok=n=>n.replace(/[\/\s]+/g,'_');
 /* perbarui cache 'kelas' secara lokal setelah menulis/menghapus satu dokumen */
 const upsertK=r=>{const c=Memo.lihat('kelas');if(!c||!r.docId)return;const d={id:r.docId,nama:r.nama,wali:r.wali,waliId:r.waliId,jumlah:r.jumlah,jam:r.jam},i=c.findIndex(x=>x.id===r.docId);i>=0?Object.assign(c[i],d):c.push(d);Memo.sahkan('kelas')};
 const hapusK=id=>{const c=Memo.lihat('kelas');if(!c)return;const i=c.findIndex(x=>x.id===id);if(i>=0){c.splice(i,1);Memo.sahkan('kelas')}};
 async function muat(paksa){$('dk-info').textContent='Memuat data…';
  if(paksa)bersih('kelas','siswa','jadwal','guru','opts:@kelas');
  await sinkronHemat(paksa);
  const [rS,rK,rJ,rG]=await Promise.all([ambil('siswa'),ambil('kelas'),ambil('jadwal'),ambil('guru')]);
  const w=$('dk-warn'),cat=[];if(!rS.ok)cat.push('Data siswa tidak dapat dibaca.');if(!rG.ok)cat.push('Data guru tidak dapat dibaca; pilihan wali kelas tidak tersedia.');w.hidden=!cat.length;w.textContent=cat.join(' ');
  guru=rG.ok?rG.d.map(x=>({id:x.id,uid:x.uid||'',nama:rapikan(x.nama||x.email||x.id)})).sort((a,b)=>a.nama.localeCompare(b.nama,'id')):[];
  const peta=new Map(),ambilK=(k,nama)=>{if(!peta.has(k))peta.set(k,{kunci:k,nama,ejaan:new Map(),jumlah:0,jam:0,docId:null,waliId:'',wali:''});return peta.get(k)};
  SIS=[];
  if(rS.ok){rS.d.forEach(x=>{SIS.push(x);const nm=rapikan(x.kelas);if(!nm)return;const e=ambilK(kunci(nm),nm);e.jumlah++;e.ejaan.set(nm,(e.ejaan.get(nm)||0)+1)});
   peta.forEach(e=>{e.nama=[...e.ejaan.entries()].sort((a,b)=>b[1]-a[1])[0][0]})}
  if(rK.ok)rK.d.forEach(x=>{const nm=rapikan(x.nama||x.id.replace(/_/g,' '));if(!nm)return;const e=ambilK(kunci(nm),nm);e.docId=x.id;e.waliId=x.waliId||'';e.wali=rapikan(x.wali)});
  adaJadwal=false;
  if(rJ.ok)rJ.d.forEach(x=>{const e=peta.get(kunci(rapikan(x.kelas)));if(!e)return;e.jam+=1;adaJadwal=true});
  baris=[...peta.values()].sort((a,b)=>urutKelas(a.nama,b.nama));render()}
 function opsiWali(r){const s=(guru.find(g=>g.uid&&(g.uid===r.waliId||g.id===r.waliId))||guru.find(g=>g.uid&&g.nama.toLowerCase()===r.wali.toLowerCase())||{}).uid||'';
  let h='<option value="">— Pilih wali kelas —</option>'+guru.map(g=>`<option value="${esc(g.uid)}"${g.uid?'':' disabled'}${g.uid&&g.uid===s?' selected':''}>${esc(g.nama)}${g.uid?'':' (akun belum aktif)'}</option>`).join('');
  if(!s&&r.wali)h+=`<option value="__lama" selected>${esc(r.wali)} (belum terhubung ke guru)</option>`;return h}
 const namaWali=r=>{const g=guru.find(g=>g.uid&&(g.uid===r.waliId||g.id===r.waliId))||guru.find(g=>g.uid&&r.wali&&g.nama.toLowerCase()===r.wali.toLowerCase());return g?g.nama:(r.wali||'')};
 function editWali(r){
  const m=bukaModal(`<h3>Edit wali kelas ${esc(r.nama)}</h3><form class=fm id=fw><label>Wali kelas<select id=sw ${guru.length?'':'disabled'}>${opsiWali(r)}</select></label><div class=alat><button class=btn>Simpan</button><button type=button class=btn2 id=bw>Batal</button></div></form>`,440);
  m.querySelector('#bw').onclick=tutupModal;
  m.querySelector('#fw').onsubmit=async e=>{e.preventDefault();const v=m.querySelector('#sw').value;tutupModal();if(v!=='__lama')await ubahWali(r.kunci,v);render()}}
 function render(){$('dk-info').textContent=baris.length?`${baris.length} kelas · ${baris.reduce((n,r)=>n+r.jumlah,0)} siswa`:'Belum ada kelas';
  if(!baris.length){$('dk-tb').innerHTML='<tr><td class="kosong" colspan="5">Belum ada kelas. Tambahkan kelas di kolom atas, atau impor Data Siswa.</td></tr>';return}
  $('dk-tb').innerHTML=baris.map(r=>`<tr><td class="nm" data-l="Kelas"><strong>${esc(r.nama)}</strong></td><td data-l="Wali kelas">${esc(namaWali(r))||'<small>Belum ada wali</small>'}</td><td class="n" data-l="Jumlah siswa">${r.jumlah}</td><td class="n" data-l="Jam per minggu">${adaJadwal?r.jam:'—'}</td>
   <td class="aksi" data-l=""><button type="button" class="btn2" data-edit="${esc(r.kunci)}">Edit data</button> <button type="button" class="btn2" data-lihat="${esc(r.kunci)}">Lihat siswa</button> ${r.jumlah===0&&r.docId?`<button type="button" class="btn2 bahaya" data-hapus="${esc(r.kunci)}">Hapus</button>`:''}</td></tr>`).join('')}
 async function simpanSatu(r){const id=r.docId||idDok(r.nama);await db.collection('sagu_kelas').doc(id).set({nama:r.nama,wali:r.wali,waliId:r.waliId,jumlah:r.jumlah,jam:r.jam,diperbaruiPada:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});r.docId=id;upsertK(r)}
 async function ubahWali(k,v){const r=baris.find(x=>x.kunci===k);if(!r||v==='__lama')return;const g=guru.find(x=>x.uid===v),lama={wali:r.wali,waliId:r.waliId};
  if(lama.waliId===(g?g.uid:'')&&lama.wali===(g?g.nama:''))return toast('Tidak ada perubahan.');   // tidak menulis bila tidak berubah
  r.waliId=g?g.uid:'';r.wali=g?g.nama:'';
  try{await simpanSatu(r);syncAkses().catch(()=>{});toast(g?`Wali kelas ${r.nama}: ${g.nama}`:`Wali kelas ${r.nama} dikosongkan.`)}
  catch(e){r.wali=lama.wali;r.waliId=lama.waliId;render();toast('Gagal menyimpan: '+(e.code||e.message),false)}}
 function lihatSiswa(r){const L=SIS.filter(s=>kunci(s.kelas)===r.kunci).sort(byNama);
  const m=bukaModal(`<div class="bt-head"><h3>Siswa kelas ${esc(r.nama)} (${L.length})</h3><button class="btn2" id="sx">Tutup</button></div><div class="alat"><input id="sq" placeholder="Cari nama atau NIS..."></div>
   <div id="sl"></div>`,760);
  const gambar=()=>{const q=m.querySelector('#sq').value.toLowerCase();m.querySelector('#sl').innerHTML=tabel(['No','NIS','Nama','L/P','Tempat, tanggal lahir','Agama','No HP'],L.filter(s=>(s.nama+' '+s.nis).toLowerCase().includes(q)).map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.nis)}</td><td>${esc(s.nama)}</td><td>${esc(s.jk)}</td><td>${esc([s.tempatLahir,s.tanggalLahir?String(s.tanggalLahir).split('-').reverse().join('-'):''].filter(Boolean).join(', ')||'-')}</td><td>${esc(s.agama||'-')}</td><td>${esc(s.hp||'-')}</td></tr>`))};
  m.querySelector('#sq').oninput=gambar;m.querySelector('#sx').onclick=tutupModal;gambar()}
 $('dk-tb').addEventListener('click',async e=>{
  const ed=e.target.closest('[data-edit]');if(ed){editWali(baris.find(x=>x.kunci===ed.dataset.edit));return}
  const l=e.target.closest('[data-lihat]');if(l){lihatSiswa(baris.find(x=>x.kunci===l.dataset.lihat));return}
  const b=e.target.closest('[data-hapus]');if(!b)return;const r=baris.find(x=>x.kunci===b.dataset.hapus);if(!r||!r.docId||r.jumlah>0)return;
  {const pakai=await Sinkron.dipakai('kelas',{id:r.docId,nama:r.nama});if(pakai.length){toast('Kelas '+r.nama+' tidak dapat dihapus: masih dipakai di '+pakai.join(', ')+'.',false);return}}
  if(!(await SAKTIUI.confirm('Hapus kelas '+r.nama+'?',{judul:'Hapus kelas',bahaya:true,ok:'Ya, hapus'})))return;
  try{await db.collection('sagu_kelas').doc(r.docId).delete();hapusK(r.docId);bersih('opts:@kelas');syncAkses().catch(()=>{});await muat();toast('Kelas dihapus.')}catch(x){toast('Gagal menghapus: '+(x.code||x.message),false)}});
 $('dk-tambah').onclick=async()=>{const nama=rapikan($('dk-baru').value).toUpperCase();if(!nama)return toast('Isi nama kelas terlebih dahulu.',false);if(baris.some(r=>r.kunci===kunci(nama)))return toast('Kelas '+nama+' sudah ada.',false);
  try{await db.collection('sagu_kelas').doc(idDok(nama)).set({nama,wali:'',waliId:'',jumlah:0,jam:0,dibuat:Date.now()},{merge:true});
   upsertK({docId:idDok(nama),nama,wali:'',waliId:'',jumlah:0,jam:0});bersih('opts:@kelas');   // perbarui lokal, tanpa membaca ulang
   $('dk-baru').value='';await muat();toast('Kelas '+nama+' ditambahkan.')}catch(e){toast('Gagal menambah kelas: '+(e.code||e.message),false)}};
 $('dk-baru').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('dk-tambah').click()}});
 $('dk-muat').onclick=async()=>{await muat(true);toast('Data dimuat ulang.')};
 muat()},

/* =====================================================
   PENUGASAN TERPADU (satu layar per guru)
   A. Mengajar per kelas: kolom Mata Pelajaran / Kokurikuler / Ekstrakurikuler -> sagu_penugasan jenis "mapel"
   B. Wali siswa (siswa binaan) -> sagu_penugasan jenis "wali_siswa"
   Wali kelas TIDAK diatur di sini; diatur di Data Kelas (tombol Edit data).
===================================================== */
async terpadu(paksa=false){
 if(paksa)['users','mapel','siswa','penugasan','opts:@kelas'].forEach(n=>Memo.buang(n));
 await sinkronHemat(paksa);
 const [gr0,MP,kl,SISW]=await Promise.all([Memo.ambil('users'),Memo.ambil('mapel'),Memo.ambil('opts:@kelas',false,()=>opts('@kelas')),Memo.ambil('siswa')]);
 const gr=[...gr0].sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id')),kls=kl.map(x=>x[0]),GN={};gr.forEach(g=>GN[g.uid]=g.nama);
 const idk=(...p)=>p.join('_').replace(/[\/\s]+/g,'-'),qg=new URLSearchParams(location.search).get('guru');
 // daftar mapel (unik, urut abjad)
 const MAPEL=[...new Set(MP.filter(x=>x.nama).map(x=>x.nama))].sort((a,b)=>a.localeCompare(b,'id'));

 Q('main').innerHTML=`<h1>Penugasan Guru (Terpadu)</h1>
  <div class=card><div class=alat><label>Guru<select id=gu>${gr.map(g=>`<option value="${esc(g.uid)}">${esc(g.nama)}</option>`).join('')||'<option value="">(belum ada akun guru aktif &mdash; aktifkan di Akun Guru)</option>'}</select></label><small>Tahun pelajaran ${esc(AKTIF.ta)}.</small><button type=button class="btn2 ghost" id=mu>Muat ulang</button></div></div>
  <div class=card><h3>A. Mengajar (kelas dan mata pelajaran)</h3><div id=pa>Memuat...</div></div>
  <div class=card><h3>B. Wali siswa (siswa binaan)</h3><div id=pc></div></div>
  <div class=alat id=bw style="margin-top:12px"></div>`;
 let PN=[],edit=false;
 Q('mu').onclick=async()=>{if(edit&&!(await SAKTIUI.confirm('Perubahan yang belum disimpan akan hilang. Lanjutkan?')))return;AdmDataMaster.terpadu(true)};
 if(!gr.length)return;if(qg&&GN[qg])Q('gu').value=qg;
 /* 'penugasan' dari cache (semua tahun); paksa=true membaca segar. Hasil sudah disaring ke tahun aktif. */
 const ambilPN=async paksa=>(await Memo.ambil('penugasan',paksa)).filter(x=>pnBerlaku(x));

 const gambar=()=>{
  const uid=Q('gu').value,g=gr.find(x=>x.uid==uid);
  const mine=PN.filter(x=>x.guruId==uid),mj=mine.filter(x=>x.jenis!='wali_siswa'),bn=mine.filter(x=>x.jenis=='wali_siswa');
  const ada=mj.length||bn.length;

  /* ===== TAMPILAN TERSIMPAN (ringkasan) + tombol Edit ===== */
  if(ada&&!edit){
   const per=new Map();mj.forEach(x=>{if(!per.has(x.kelas))per.set(x.kelas,[]);per.get(x.kelas).push(x.mapel)});
   Q('pa').innerHTML=per.size?[...per.keys()].sort(urutKelas).map(k=>`<div style="margin:12px 0"><b>Kelas ${esc(k)}</b><ul style="margin:4px 0 0;padding-left:18px">${per.get(k).sort((a,b)=>a.localeCompare(b,'id')).map(m=>`<li>${esc(m)}</li>`).join('')}</ul></div>`).join(''):'<small>Belum ada penugasan mengajar.</small>';
   const L=[...bn].sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id'));
   Q('pc').innerHTML=L.length?`<ul style="margin:0;padding-left:18px">${L.map(x=>`<li>${esc(x.nama)} <small>(${esc(x.nis)} · ${esc(x.kelas)})</small></li>`).join('')}</ul>`:'<small>Belum ada siswa binaan.</small>';
   Q('bw').innerHTML='<button class=btn id=be>Edit</button>';
   Q('be').onclick=()=>{edit=true;gambar()};
   return}

  /* ===== TAMPILAN EDIT ===== */
  // yang sudah dipegang guru lain tidak ditampilkan
  const diambil=new Set(PN.filter(x=>x.jenis!='wali_siswa'&&x.guruId!=uid).map(x=>x.kelas+'|'+x.mapel));
  const lainNis=new Set(PN.filter(x=>x.jenis=='wali_siswa'&&x.guruId!=uid).map(x=>String(x.nis)));
  // ----- A
  const has=new Map();mj.forEach(x=>has.set(x.kelas+'|'+x.mapel,x.id));
  const blok=kls.map(k=>{
   const L=MAPEL.filter(m=>!diambil.has(k+'|'+m));
   if(!L.length)return'';
   return`<div style="margin:14px 0" data-kb="${esc(k)}"><b>Kelas ${esc(k)}</b><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:4px 12px;margin-top:6px">${L.map(m=>`<label class=ck><input type=checkbox data-k="${esc(k)}" data-m="${esc(m)}"${has.has(k+'|'+m)?' checked':''}>${esc(m)}</label>`).join('')}</div></div>`}).join('');
  Q('pa').innerHTML=MAPEL.length&&kls.length?(blok?`<div class=alat><label>Tampilkan kelas<select id=fk><option value="">Semua kelas</option>${kls.map(k=>`<option>${esc(k)}</option>`).join('')}</select></label></div>`+blok:'<small>Semua kelas dan mapel sudah ditugaskan ke guru lain.</small>'):'Isi Data Mapel dan Data Siswa/Kelas terlebih dahulu.';
  if(Q('fk'))Q('fk').onchange=()=>Q('pa').querySelectorAll('[data-kb]').forEach(d=>d.hidden=!!Q('fk').value&&d.dataset.kb!=Q('fk').value);

  // ----- B: pilih kelas lewat tombol, lalu tampil siswa kelas tersebut (siswa milik guru lain tidak tampil)
  const pil=new Set(bn.map(x=>String(x.nis))),awal=new Set(pil),info=new Map();let kp='';
  bn.forEach(x=>info.set(String(x.nis),{nama:x.nama,kelas:x.kelas}));SISW.forEach(s=>info.set(String(s.nis),{nama:s.nama,kelas:s.kelas}));
  const KLS_URUT=[...kls].sort(urutKelas);
  Q('pc').innerHTML=`<p><b>Siswa binaan (<span id=jc></span>)</b></p><div id=lb></div>
   <hr><p><small>Pilih kelas untuk menampilkan siswanya. Siswa yang sudah dibina guru lain tidak ditampilkan.</small></p>
   <div id=kb style="display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;padding:4px 2px 8px"></div>
   <div class=daftar-centang id=lc></div>`;
  const gamTombol=()=>{Q('kb').innerHTML=KLS_URUT.map(k=>`<button type=button class="${k==kp?'btn':'btn2'}" data-kl="${esc(k)}" style="padding:4px 12px;white-space:nowrap">${esc(k)}</button>`).join('')};
  const gamBina=()=>{const L=[...pil].map(n=>({nis:n,...(info.get(n)||{nama:n,kelas:''})})).sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id'));
   Q('lb').innerHTML=L.map(s=>`<div class=ck style="display:flex;gap:8px;align-items:center;margin:3px 0">${esc(s.nama)} <small>(${esc(s.nis)} · ${esc(s.kelas)})</small> <button type=button class="btn2 bahaya" data-x="${esc(s.nis)}" style="padding:2px 8px">Hapus</button></div>`).join('')||'<small>Belum ada siswa binaan.</small>';
   Q('jc').textContent=pil.size};
  const gamCari=()=>{
   if(!kp){Q('lc').innerHTML='<small>Klik salah satu kelas di atas.</small>';return}
   const L=SISW.filter(s=>s.kelas==kp&&!pil.has(String(s.nis))&&!lainNis.has(String(s.nis))).sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id'));
   Q('lc').innerHTML=L.map(s=>`<div class=ck style="display:flex;gap:8px;align-items:center;margin:3px 0">${esc(s.nama)} <small>(${esc(s.nis)} · ${esc(s.kelas)})</small> <button type=button class=btn2 data-t="${esc(s.nis)}" style="padding:2px 8px">Tambah</button></div>`).join('')||'<small>Tidak ada siswa yang tersedia di kelas ini.</small>'};
  Q('kb').onclick=e=>{const k=e.target.dataset.kl;if(k===undefined)return;kp=(kp==k)?'':k;gamTombol();gamCari()};
  Q('lb').onclick=e=>{const n=e.target.dataset.x;if(n){pil.delete(n);gamBina();gamCari()}};
  Q('lc').onclick=e=>{const n=e.target.dataset.t;if(n){pil.add(n);gamBina();gamCari()}};
  gamTombol();gamBina();gamCari();

  // ----- satu tombol Simpan di bawah (A + B sekaligus)
  Q('bw').innerHTML='<button class=btn id=sa>Simpan</button>'+(ada?'<button type=button class=btn2 id=bb>Batal</button>':'');
  if(Q('bb'))Q('bb').onclick=()=>{edit=false;gambar()};
  Q('sa').onclick=async()=>{
   try{
    PN=await ambilPN(true); // baca segar satu kali, supaya tidak menimpa penugasan guru lain
    const ambilLain=new Set(PN.filter(x=>x.jenis!='wali_siswa'&&x.guruId!=uid).map(x=>x.kelas+'|'+x.mapel)),nisLain=new Set(PN.filter(x=>x.jenis=='wali_siswa'&&x.guruId!=uid).map(x=>String(x.nis)));
    const ops=[],tam=[],hap=[];let bentrok=0,lama=false;
    // Data lama (tanpa sem) berlaku dua semester: jangan dihapus, sisakan untuk semester lainnya.
    const lepas=id=>{const x=PN.find(p=>p.id===id),ref=fs.collection('penugasan').doc(id);
     if(x&&!x.sem){lama=true;ops.push(b=>b.set(ref,{ta:AKTIF.ta,sem:AKTIF.sem=='Ganjil'?'Genap':'Ganjil'},{merge:true}))}
     else ops.push(b=>b.delete(ref));
     hap.push(id)};   // tam/hap dipakai memperbarui cache lokal setelah commit
    // A: mengajar
    Q('pa').querySelectorAll('input[type=checkbox]').forEach(c=>{const key=c.dataset.k+'|'+c.dataset.m,id=has.get(key);
     if(c.checked&&!id){if(ambilLain.has(key)){bentrok++;return}
      const did=idk('pm',AKTIF.ta,AKTIF.sem,uid,c.dataset.k,c.dataset.m),dat={jenis:'mapel',guruId:uid,guru:g.nama,kelas:c.dataset.k,mapel:c.dataset.m,ta:AKTIF.ta,sem:AKTIF.sem,dibuat:Date.now()};
      ops.push(b=>b.set(fs.collection('penugasan').doc(did),dat,{merge:true}));tam.push({id:did,...dat})}
     if(!c.checked&&id)lepas(id)});
    // B: siswa binaan
    pil.forEach(nis=>{if(awal.has(nis))return;if(nisLain.has(nis)){bentrok++;return}const s=SISW.find(x=>String(x.nis)==nis);if(!s)return;
     const did=idk('ws',AKTIF.ta,AKTIF.sem,uid,nis),dat={jenis:'wali_siswa',guruId:uid,guru:g.nama,nis,nama:s.nama,kelas:s.kelas,ta:AKTIF.ta,sem:AKTIF.sem,dibuat:Date.now()};
     ops.push(b=>b.set(fs.collection('penugasan').doc(did),dat,{merge:true}));tam.push({id:did,...dat})});
    awal.forEach(nis=>{if(pil.has(nis))return;bn.filter(x=>String(x.nis)==nis).forEach(x=>lepas(x.id))});
    if(!ops.length){if(bentrok)toast('Sebagian sudah diambil guru lain; muat ulang halaman.',false);else toast('Tidak ada perubahan.');if(ada){edit=false;gambar()}return}
    for(let i=0;i<ops.length;i+=400){const b=fs.batch();ops.slice(i,i+400).forEach(f=>f(b));await b.commit()}
    /* perbarui cache lokal agar sama dengan isi server (tanpa baca ulang) */
    const c=Memo.lihat('penugasan');
    if(c){hap.forEach(id=>{const i=c.findIndex(x=>x.id===id);if(i>=0)c.splice(i,1)});
     tam.forEach(o=>{const i=c.findIndex(x=>x.id===o.id);i>=0?c[i]=o:c.push(o)});Memo.sahkan('penugasan')}
    if(lama)Memo.buang('penugasan');
    await syncAkses();toast('Penugasan tersimpan'+(bentrok?` (${bentrok} dilewati karena sudah diambil guru lain)`:''));
    await muat()}
   catch(x){Memo.buang('penugasan');   // status penulisan tidak pasti: baca ulang saat dibutuhkan
    toast('Gagal menyimpan: '+x.message,false)}}};

 const muat=async()=>{PN=await ambilPN();edit=false;gambar()};   // dari cache: ganti guru tidak membaca Firestore
 Q('gu').onchange=muat;muat()},
};