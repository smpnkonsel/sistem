/* =====================================================
   ID GURU SAKTI — Sistem Akademik Terpadu dan Informatif  (versi hemat kuota Firestore)

   Dimuat oleh ADMIN/data-master/id-card-guru.html, dijalankan lewat
   Boot(()=>{IdCardGuru.mulai()}).

   Memakai sesi Admin yang sudah aktif di SPA SAKTI:
   ME, ADM(), Memo, fs, TA(), SEKOLAH, Boot()

   SUMBER DATA
   - guru   (sagu_guru)  : nama, NIP, jabatan, mapel, idCas
   - users  (sagu_users) : foto profil, status akun guru
   - penugasan           : hanya dibaca bila ada guru tanpa mapel
   - sekolah/profil (getDok, cache pusat): nama sekolah, logo, Tut Wuri
     (kopLogoSekolah), tanda tangan, kepala sekolah, NIP kepala sekolah

   OPTIMASI FIRESTORE
   - Semua baca lewat cache bersama Memo.
   - "Muat ulang data" satu-satunya yang memaksa baca ulang.
   - Filter, ganti guru, ubah tanggal, dan cetak = 0 read.
   - Tulis hanya ID CAS yang baru (batch 400).

   Dibungkus IIFE agar tidak bentrok dengan variabel global SAKTI.
===================================================== */
(function(){
'use strict';

/* ---------- KONFIGURASI ---------- */

// Cadangan bila tautan logo/ttd belum diisi di Pengaturan > Profil Sekolah.
/* Relatif terhadap alamat aplikasi (ROOT), bukan akar domain: aplikasi di-host pada subfolder. */
const _AKAR=(typeof ROOT!=='undefined'&&ROOT)?ROOT:'../../';
const ASSET={
 logo:_AKAR+'assets/image/logo.png',
 tut :_AKAR+'assets/image/tutwuri.png',
 sign:_AKAR+'assets/image/ttd-kepsek.png'
};

const KOLEKSI_GURU ='guru';            // -> sagu_guru
const KOLEKSI_USERS='users';           // -> sagu_users
const PREFIX_ID='SAKTI';               // format ID: SAKTI-2026001
const PREFIX_LAMA='SGU';               // awalan lama, dialihkan otomatis ke SAKTI

const W=1080, H=720;                   // piksel kartu (rasio 3:2)
const CARD_W=90, CARD_H=60;            // mm
const FONT='Arial,Helvetica,sans-serif';
const NAMA_SEKOLAH_DEF='SMPN 20 Konawe Selatan';
// false = stempel ikut digambar apa adanya (tampilan saat ini).
// true  = hanya goresan tanda tangan yang digambar (stempel pudar dibuang), ukuran dihitung dari goresan.
const TTD_TANPA_STEMPEL=false;

/* ---------- UTIL ---------- */

const $=id=>document.getElementById(id);
let guruList=[];      // semua guru hasil muat
let tampil=[];        // guru setelah filter
const imgCache={};
let logoGagal='';     // '' = logo sekolah termuat; 'hilang' / 'cadangan' = tautan Profil Sekolah gagal
let tutGagal='';      // '' = logo Tut Wuri termuat; 'kosong' / 'tautan' = penyebab gagal

function setStatus(t,err){
 const s=$('status');
 s.textContent=t;
 s.classList.toggle('err',!!err);
}
function safe(v){ return String(v==null?'':v).trim(); }
function esc(v){
 return String(v==null?'':v).replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
}
function fileSafe(t){ return safe(t).replace(/[^\w-]+/g,'_'); }

let profilSek=null;
function sekolah(){
 return {...((typeof SEKOLAH!=='undefined' && SEKOLAH) || {}), ...(profilSek||{})};
}
async function muatProfilSekolah(paksa){
 try{
  if(typeof getDok!=='function') return;
  if(paksa && typeof Memo!=='undefined' && Memo && typeof kunciDok==='function'){
   const k=kunciDok('sekolah','profil');
   if(typeof Memo.del==='function') Memo.del(k);
   else if(typeof Memo.buang==='function') Memo.buang(k);
  }
  profilSek=(await getDok('sekolah','profil'))||null;
 }catch(_){ profilSek=null; }
}

async function tanya(pesan){
 return (typeof dialogApp==='function') ? dialogApp(pesan) : UI.confirm(pesan);
}

// Baca koleksi lewat cache bersama Memo.
async function ambil(nama,paksa){
 if(typeof Memo!=='undefined' && Memo && typeof Memo.ambil==='function'){
  return (await Memo.ambil(nama,!!paksa))||[];
 }
 if(typeof DB!=='undefined' && DB && typeof DB.list==='function'){
  return (await DB.list(nama,{paksa:!!paksa}))||[];
 }
 return (await fs.collection(nama).get()).docs.map(d=>({id:d.id,...d.data()}));
}

/* tautan Google Drive -> alamat gambar yang bisa digambar di canvas */
function driveId(u){
 u=safe(u);
 if(!u || u.startsWith('data:')) return '';
 const m=u.match(/\/file\/d\/([\w-]+)/)||u.match(/[?&]id=([\w-]+)/)||u.match(/\/d\/([\w-]+)/);
 if(m) return m[1];
 return /^[\w-]{25,}$/.test(u)?u:'';
}
function urlGambar(u,cadangan,lebar){
 u=safe(u);
 if(!u) return cadangan||'';
 if(u.startsWith('data:')||u.startsWith('/')) return u;
 const id=driveId(u);
 return id?`https://drive.google.com/thumbnail?id=${id}&sz=w${lebar||600}`:u;
}

// Tautan Drive -> beberapa alamat gambar yang dicoba berurutan, lalu cadangan.
function kandidatGambar(u,cadangan,lebar){
 u=safe(u); const L=[];
 const id=driveId(u);
 if(id){
  const w=lebar||600;
  L.push(`https://lh3.googleusercontent.com/d/${id}=w${w}`);
  L.push(`https://drive.google.com/thumbnail?id=${id}&sz=w${w}`);
  L.push(`https://drive.usercontent.google.com/download?id=${id}&export=view`);
  L.push(`https://drive.google.com/uc?export=view&id=${id}`);
 }else if(u){
  L.push(u);
 }
 if(cadangan) L.push(cadangan);
 return L;
}
async function loadImgDaftar(L){
 for(const u of L){ const i=await loadImg(u); if(i) return i; }
 return null;
}

function loadImg(url){
 if(!url) return Promise.resolve(null);
 if(imgCache[url]) return imgCache[url];
 const p=new Promise(res=>{
  const i=new Image();
  i.crossOrigin='anonymous';
  i.onload=()=>res(i);
  i.onerror=()=>res(null);   // gagal/CORS -> dilewati, kartu tetap jadi
  i.src=url;
 });
 // Data URL (QR) tidak disimpan; hasil gagal tidak disimpan agar bisa dicoba lagi.
 if(!url.startsWith('data:')){
  imgCache[url]=p;
  p.then(r=>{ if(!r) delete imgCache[url]; });
 }
 return p;
}

function rr(c,x,y,w,h,r){
 c.beginPath();
 c.moveTo(x+r,y);
 c.arcTo(x+w,y,x+w,y+h,r);
 c.arcTo(x+w,y+h,x,y+h,r);
 c.arcTo(x,y+h,x,y,r);
 c.arcTo(x,y,x+w,y,r);
 c.closePath();
}

// Kecilkan font sampai muat; bila masih lebar, potong dengan "…".
function fitTxt(c,t,max,size,weight,min,style){
 weight=weight||'bold'; style=style||''; min=min||14;
 t=String(t==null||t===''?'-':t);
 const set=s=>{ c.font=`${style} ${weight} ${s}px ${FONT}`.trim(); };
 set(size);
 while(size>min && c.measureText(t).width>max){ size-=2; set(size); }
 if(c.measureText(t).width>max){
  while(t.length>1 && c.measureText(t+'…').width>max) t=t.slice(0,-1);
  t+='…';
 }
 return t;
}

// Pecah teks menjadi beberapa baris (maks. maxBaris). Font canvas harus sudah diatur.
function bungkus(c,t,max,maxBaris){
 const out=[]; let cur='';
 for(const k of String(t||'-').split(' ')){
  const tes=cur?cur+' '+k:k;
  if(cur && c.measureText(tes).width>max){ out.push(cur); cur=k; }
  else cur=tes;
 }
 out.push(cur);
 return out.slice(0,maxBaris);
}

// Cari area berisi (tinta tanda tangan/stempel) dan buang ruang kosong di sekelilingnya.
// Warna latar diambil dari keempat sudut, jadi latar putih, abu-abu tipis, atau
// transparan sama-sama dikenali; noise JPEG diabaikan (butuh >=2 piksel per baris/kolom).
const trimCache=new WeakMap();
function areaIsi(img){
 if(trimCache.has(img)) return trimCache.get(img);
 let r={sx:0,sy:0,sw:img.width,sh:img.height};
 try{
  const sk=Math.min(1,700/Math.max(img.width,img.height));
  const w=Math.max(2,Math.round(img.width*sk)), h=Math.max(2,Math.round(img.height*sk));
  const t=document.createElement('canvas'); t.width=w; t.height=h;
  const x=t.getContext('2d'); x.drawImage(img,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data;
  // warna di atas putih (piksel transparan dianggap putih)
  const warna=(px,py)=>{
   const i=(py*w+px)*4, a=d[i+3]/255;
   return [d[i]*a+255*(1-a), d[i+1]*a+255*(1-a), d[i+2]*a+255*(1-a)];
  };
  const sudut=[warna(0,0),warna(w-1,0),warna(0,h-1),warna(w-1,h-1)];
  const bgc=[0,1,2].map(k=>sudut.reduce((s,c)=>s+c[k],0)/4);
  const kol=new Uint16Array(w), bar=new Uint16Array(h);
  const kol2=new Uint16Array(w), bar2=new Uint16Array(h);   // tinta pekat saja
  for(let y=0;y<h;y++) for(let xx=0;xx<w;xx++){
   const c=warna(xx,y);
   const dist=Math.abs(c[0]-bgc[0])+Math.abs(c[1]-bgc[1])+Math.abs(c[2]-bgc[2]);
   if(dist>45){ kol[xx]++; bar[y]++; }
   if(dist>420){ kol2[xx]++; bar2[y]++; }
  }
  const awal=a=>{ for(let i=0;i<a.length;i++) if(a[i]>=2) return i; return -1; };
  const akhir=a=>{ for(let i=a.length-1;i>=0;i--) if(a[i]>=2) return i; return -1; };
  let x0=awal(kol), x1=akhir(kol), y0=awal(bar), y1=akhir(bar);
  if(x0>=0 && x1>x0 && y0>=0 && y1>y0){
   const pad=3;
   x0=Math.max(0,x0-pad); y0=Math.max(0,y0-pad);
   x1=Math.min(w-1,x1+pad); y1=Math.min(h-1,y1+pad);
   r={sx:x0/sk,sy:y0/sk,sw:(x1-x0+1)/sk,sh:(y1-y0+1)/sk,bg:bgc};
  }
  // area goresan pekat (tanpa stempel pudar); dipakai bila ada, jika tidak pakai area biasa
  let a0=awal(kol2), a1=akhir(kol2), b0=awal(bar2), b1=akhir(bar2);
  if(r.bg && a0>=0 && a1>a0 && b0>=0 && b1>b0){
   const pad=3;
   a0=Math.max(0,a0-pad); b0=Math.max(0,b0-pad);
   a1=Math.min(w-1,a1+pad); b1=Math.min(h-1,b1+pad);
   r.inti={sx:a0/sk,sy:b0/sk,sw:(a1-a0+1)/sk,sh:(b1-b0+1)/sk};
  }
 }catch(_){}
 trimCache.set(img,r);
 return r;
}

// Potong ruang kosong lalu buang warna latar (jadi transparan) agar hanya tinta yang tergambar.
// Dengan TTD_TANPA_STEMPEL, hanya goresan pekat yang dipakai: stempel pudar dibuang dan
// ukuran dihitung dari goresan, sehingga tanda tangan tampil besar seperti pada desain.
const bersihCache=new WeakMap();
function ttdBersih(img){
 if(bersihCache.has(img)) return bersihCache.get(img);
 const a=areaIsi(img);
 const tanpa=TTD_TANPA_STEMPEL && a.inti;
 const z=tanpa?a.inti:a;
 const k=Math.min(1,900/Math.max(z.sw,z.sh));
 const w=Math.max(1,Math.round(z.sw*k)), h=Math.max(1,Math.round(z.sh*k));
 const t=document.createElement('canvas'); t.width=w; t.height=h;
 const x=t.getContext('2d');
 x.drawImage(img,z.sx,z.sy,z.sw,z.sh,0,0,w,h);
 try{
  const im=x.getImageData(0,0,w,h), d=im.data, bg=a.bg||[255,255,255];
  const batas=tanpa?300:25, rentang=tanpa?150:70;
  for(let i=0;i<d.length;i+=4){
   const al=d[i+3]/255;
   const r=d[i]*al+255*(1-al), g=d[i+1]*al+255*(1-al), b=d[i+2]*al+255*(1-al);
   const dist=Math.abs(r-bg[0])+Math.abs(g-bg[1])+Math.abs(b-bg[2]);
   const f=Math.min(1,Math.max(0,(dist-batas)/rentang));
   d[i+3]=Math.round(d[i+3]*f);
  }
  x.putImageData(im,0,0);
 }catch(_){}
 bersihCache.set(img,t);
 return t;
}

// Rapatkan huruf. Aman bila browser belum mendukung letterSpacing pada canvas.
function spasi(c,px){
 if('letterSpacing' in c) c.letterSpacing=px+'px';
}

function infoKartu(g){ return [g.jabatan,g.mapel].filter(Boolean).join(' · '); }

function qrDataUrl(g){
 const q=qrcode(0,'M');
 q.addData(KartuQR.isi({
  jenis:'guru', idCas:g.idCas, nama:g.nama, info:infoKartu(g),
  sekolah:g.unit||NAMA_SEKOLAH_DEF
 }),'Byte');
 q.make();
 return q.createDataURL(7,2);
}

// Masa berlaku selalu dikembalikan sebagai dd-mm-yyyy, baik dari input teks
// maupun input type="date" (yyyy-mm-dd).
function nilaiBerlaku(){
 const v=safe($('validUntil').value);
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
 return m?`${m[3]}-${m[2]}-${m[1]}`:v;
}

function debounce(fn,ms){
 let t;
 return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); };
}

/* ---------- ID CAS ---------- */

// Lanjutkan nomor dari ID terbesar yang ada. ID baru ditandai g.baru dan
// permanen setelah tombol "Simpan ID CAS baru" ditekan.
function buatIdBaru(rows){
 const year=new Date().getFullYear();
 const re=new RegExp('^(?:'+PREFIX_ID+'|'+PREFIX_LAMA+')-\\d{4}(\\d{3,})$');
 let maxNo=0;
 rows.forEach(g=>{
  const m=re.exec(g.idCas);
  if(m) maxNo=Math.max(maxNo,parseInt(m[1],10));
 });
 // ID lama berawalan SGU -> SAKTI (nomor tetap), ditandai baru agar bisa disimpan.
 rows.forEach(g=>{
  if(g.idCas && g.idCas.startsWith(PREFIX_LAMA+'-')){
   g.idCas=PREFIX_ID+'-'+g.idCas.slice(PREFIX_LAMA.length+1);
   g.baru=true;
  }
 });
 rows.filter(g=>!g.idCas).forEach(g=>{
  maxNo++;
  g.idCas=`${PREFIX_ID}-${year}${String(maxNo).padStart(3,'0')}`;
  g.baru=true;
 });
}

function bisaDisimpan(){ return guruList.filter(g=>g.baru && g.target); }

function perbaruiCatatanId(){
 const baru=guruList.filter(g=>g.baru);
 const note=$('noteId');
 const bisa=bisaDisimpan().length;
 if(baru.length){
  note.hidden=false;
  note.textContent=
   `${baru.length} guru belum punya ID CAS tersimpan (${bisa} bisa disimpan). `+
   'Tekan "Simpan ID CAS baru" sebelum mencetak agar nomor kartu tetap sama di cetakan berikutnya.';
 }else{
  note.hidden=true;
 }
}

/* ---------- STATUS TOMBOL ---------- */

let sibuk=false;
function segarkanTombol(){
 const ada=tampil.length>0;
 $('btnPng').disabled=sibuk||!ada;
 $('btnPdfOne').disabled=sibuk||!ada;
 $('btnPdfAll').disabled=sibuk||!ada;
 $('btnReload').disabled=sibuk;
 $('btnSaveId').disabled=sibuk||!bisaDisimpan().length;
}
function lock(v){ sibuk=v; segarkanTombol(); }

/* ---------- MEMUAT DATA GURU ---------- */

async function muatGuru(paksa){
 setStatus(paksa
  ? 'Membaca ulang data guru dari server…'
  : 'Memeriksa sesi Admin dan memuat data guru SAKTI…');
 lock(true);

 try{
  if(typeof ME==='undefined' || !ME || typeof ADM!=='function' || !ADM()){
   throw new Error('Sesi Admin Sekolah tidak ditemukan. Silakan masuk melalui halaman utama SAKTI.');
  }
  if(typeof fs==='undefined'){
   throw new Error('Koneksi database SAKTI belum siap. Muat ulang halaman utama SAKTI.');
  }

  const [guruDocs,usersAll]=await Promise.all([
   ambil(KOLEKSI_GURU,paksa),
   ambil(KOLEKSI_USERS,paksa),
   muatProfilSekolah(paksa)
  ]);

  const users=usersAll.filter(u=>u.role==='guru');
  const userByUid=new Map(), userByDoc=new Map();
  users.forEach(u=>{
   const uid=safe(u.uid||u.id);
   if(uid) userByUid.set(uid,u);
   if(u.guruDocId) userByDoc.set(safe(u.guruDocId),u);
  });

  let rows=guruDocs.map(d=>{
   const id=safe(d.id);
   const u=userByUid.get(safe(d.uid))||userByDoc.get(id)||null;
   return{
    nama   :safe(d.nama||(u&&u.nama)||'Guru'),
    nip    :safe(d.nip||(u&&u.nip)),
    jabatan:safe(d.jabatan),
    mapel  :safe(d.mapel),
    unit   :safe(d.unitKerja||(u&&u.unitKerja)),
    foto   :safe((u&&(u.foto||u.photoURL||u.fotoUrl))||d.foto),
    uid    :safe(d.uid||(u&&(u.uid||u.id))),
    aktif  :d.aktif===true || (u?u.aktif!==false:false),
    idCas  :safe(d.idCas||d.idGuru||d.idCard||(u&&(u.idCas||u.idGuru||u.idCard))),
    target :{koleksi:KOLEKSI_GURU,id},
    src    :d,
    baru   :false
   };
  });

  // Cadangan: belum ada Data Guru -> pakai akun guru yang ada.
  if(!rows.length){
   rows=users.map(u=>({
    nama   :safe(u.nama||u.email||'Guru'),
    nip    :safe(u.nip),
    jabatan:safe(u.jabatan),
    mapel  :safe(u.mapel),
    unit   :safe(u.unitKerja),
    foto   :safe(u.foto||u.photoURL||u.fotoUrl),
    uid    :safe(u.uid||u.id),
    aktif  :u.aktif!==false,
    idCas  :safe(u.idCas||u.idGuru||u.idCard),
    target :{koleksi:KOLEKSI_USERS,id:safe(u.uid||u.id)},
    src    :u,
    baru   :false
   }));
  }

  // Penugasan hanya dibaca bila ada guru tanpa mapel.
  if(rows.some(g=>!g.mapel && g.uid)){
   let pn=[];
   try{ pn=await ambil('penugasan',paksa); }catch(_){ pn=[]; }
   const ta=(typeof TA==='function')?TA():'';
   rows.forEach(g=>{
    if(g.mapel||!g.uid) return;
    g.mapel=[...new Set(
     pn.filter(x=>safe(x.guruId)===g.uid && x.jenis!=='wali_siswa' && (!x.ta||!ta||x.ta===ta))
       .map(x=>safe(x.mapel)).filter(Boolean)
    )].sort((a,b)=>a.localeCompare(b,'id')).join(', ');
   });
  }
  rows.forEach(g=>{
   if(!g.mapel) g.mapel='-';
   if(!g.jabatan) g.jabatan=(g.mapel!=='-' && !g.mapel.includes(','))?'Guru '+g.mapel:'Guru';
  });

  rows.sort((a,b)=>a.nama.localeCompare(b.nama,'id'));
  buatIdBaru(rows);
  guruList=rows;

  const S=sekolah();
  if(S.nama && $('unit').value===NAMA_SEKOLAH_DEF) $('unit').value=S.nama;

  $('adminAktif').textContent='Admin: '+safe(ME.nama||ME.email);
  await terapkanFilter();
  setStatus(`${rows.length} data guru berhasil dimuat.`);

 }catch(e){
  console.error(e);
  setStatus('Gagal memuat data: '+(e.code||e.message),true);
 }finally{
  lock(false);
  perbaruiCatatanId();
 }
}

// Filter dikerjakan di memori (0 read).
async function terapkanFilter(){
 const hanyaAktif=$('chkAktif').checked;
 const lama=selected();
 tampil=guruList.filter(g=>!hanyaAktif||g.aktif);
 $('selGuru').innerHTML=tampil.length
  ? tampil.map((g,i)=>
     `<option value="${i}">${esc(g.nama)}${g.nip?' — '+esc(g.nip):''}</option>`
    ).join('')
  : '<option value="">Belum ada data guru</option>';
 const idx=lama?tampil.indexOf(lama):-1;
 if(idx>=0) $('selGuru').value=String(idx);
 segarkanTombol();
 if(tampil.length) await preview();
 else $('preview').getContext('2d').clearRect(0,0,W,H);
}

function selected(){
 const i=$('selGuru').value;
 return i===''?null:(tampil[Number(i)]||null);
}

/* ---------- MENYIMPAN ID CAS ---------- */

async function simpanId(){
 const baru=bisaDisimpan();
 if(!baru.length){
  setStatus('Tidak ada ID CAS baru yang bisa disimpan.');
  return;
 }
 lock(true);
 try{
  // batas 500 operasi per batch Firestore
  for(let i=0;i<baru.length;i+=400){
   const grup=baru.slice(i,i+400);
   const b=fs.batch();
   grup.forEach(g=>{
    b.update(fs.collection(g.target.koleksi).doc(g.target.id),{idCas:g.idCas});
   });
   await b.commit();
   grup.forEach(g=>{ g.baru=false; if(g.src) g.src.idCas=g.idCas; });
  }
  try{
   if(typeof Memo!=='undefined' && Memo && typeof Memo.sahkan==='function'){
    [...new Set(baru.map(g=>g.target.koleksi))].forEach(k=>Memo.sahkan(k));
   }
  }catch(_){}
  setStatus(`${baru.length} ID CAS berhasil disimpan.`);
 }catch(e){
  console.error(e);
  setStatus('Gagal menyimpan ID CAS: '+(e.code||e.message),true);
 }finally{
  lock(false);
  perbaruiCatatanId();
 }
}

/* ---------- GAMBAR KARTU ---------- */

// Font tulisan tangan untuk slogan (Google Fonts). Bila gagal dimuat, dipakai font cadangan.
const FONT_SLOGAN="'Dancing Script','Segoe Script','Brush Script MT','Lucida Handwriting',cursive";
let fontSiap=null;
function muatFont(){
 if(fontSiap) return fontSiap;
 fontSiap=(async()=>{
  try{
   if(!document.getElementById('gf-sakti')){
    await new Promise(res=>{
     const l=document.createElement('link');
     l.id='gf-sakti'; l.rel='stylesheet';
     l.href='https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap';
     l.onload=res; l.onerror=res;
     document.head.appendChild(l);
     setTimeout(res,3000);
    });
   }
   await Promise.race([
    document.fonts.load("700 40px 'Dancing Script'"),
    new Promise(r=>setTimeout(r,2500))
   ]);
  }catch(_){}
 })();
 return fontSiap;
}

// Nama: huruf kapital sebelum koma, gelar (S.Pd. dst.) dibiarkan.
function kapitalNama(t){
 t=safe(t);
 const i=t.indexOf(',');
 return i<0?t.toUpperCase():t.slice(0,i).toUpperCase()+t.slice(i);
}

// Teks "sempit": dirapatkan secara horizontal (sx), font dikecilkan sampai muat.
// Font canvas tetap terpasang setelah fungsi ini; panggil drawC() sesudahnya.
function fitC(c,t,max,size,weight,min,sx,style){
 sx=sx||1; style=style||''; min=min||12;
 t=String(t==null||t===''?'-':t);
 const set=s=>{ c.font=`${style} ${weight} ${s}px ${FONT}`.trim(); };
 set(size);
 while(size>min && c.measureText(t).width*sx>max){ size-=1; set(size); }
 if(c.measureText(t).width*sx>max){
  while(t.length>1 && c.measureText(t+'…').width*sx>max) t=t.slice(0,-1);
  t+='…';
 }
 return t;
}
function drawC(c,t,x,y,sx){
 c.save(); c.translate(x,y); c.scale(sx||1,1); c.fillText(t,0,0); c.restore();
}
function lebarC(c,t,sx){ return c.measureText(t).width*(sx||1); }

function ikonKalender(c,x,y){
 c.strokeStyle='#fff'; c.fillStyle='#fff'; c.lineWidth=3.5;
 rr(c,x,y+6,46,40,7); c.stroke();
 c.fillRect(x,y+8,46,11);
 c.fillRect(x+10,y,4,12); c.fillRect(x+32,y,4,12);
 for(let r=0;r<2;r++) for(let k=0;k<3;k++) c.fillRect(x+9+k*11,y+25+r*10,6,6);
}

// Cabang daun laurel di sepanjang busur (hiasan latar).
function laurel(c,cx,cy,r,a0,a1,n,col){
 c.strokeStyle=col; c.lineWidth=2.5;
 c.beginPath(); c.arc(cx,cy,r,a0,a1); c.stroke();
 c.fillStyle=col;
 for(let i=0;i<n;i++){
  const a=a0+(a1-a0)*i/(n-1);
  const x=cx+r*Math.cos(a), y=cy+r*Math.sin(a);
  [-1,1].forEach(sg=>{
   c.save(); c.translate(x,y); c.rotate(a);
   c.beginPath(); c.ellipse(sg*8,0,5,13,sg*0.55,0,Math.PI*2); c.fill();
   c.restore();
  });
 }
}

async function drawCard(g,canvas){
 const S=sekolah();
 const namaSekolah=safe(S.nama)||NAMA_SEKOLAH_DEF;
 const kepala=safe(S.kepala);
 const nipKepala=safe(S.nipKepala||S.nipKepsek||S.nip_kepala||S.nipKepalaSekolah);

 await muatFont();
 const c=canvas.getContext('2d');
 c.clearRect(0,0,W,H);
 spasi(c,0);

 const [logo,sign,photo,qr]=await Promise.all([
  loadImgDaftar(kandidatGambar(S.logo,ASSET.logo,400)),
  loadImgDaftar(kandidatGambar(S.ttd,ASSET.sign,400)),
  loadImgDaftar(kandidatGambar(g.foto,'',700)),
  loadImg(qrDataUrl(g))
 ]);
 tutGagal='';
 logoGagal=!logo?'hilang':(safe(S.logo)&&String(logo.src).endsWith('assets/image/logo.png')?'cadangan':'');

 const navy='#0a2f73', blue='#1b6fd6', gold='#ffc400', ink='#0b2a63';

 c.save();
 rr(c,0,0,W,H,44);
 c.clip();

 /* ===== Latar ===== */
 const bg=c.createLinearGradient(0,0,W,H);
 bg.addColorStop(0,'#e4efff');
 bg.addColorStop(1,'#f8fbff');
 c.fillStyle=bg;
 c.fillRect(0,0,W,H);

 /* ===== Header ===== */
 const hg=c.createLinearGradient(0,0,W,0);
 hg.addColorStop(0,'#0a2c6e');
 hg.addColorStop(1,'#0c3b90');
 c.fillStyle=hg;
 c.beginPath();
 c.moveTo(0,0); c.lineTo(W,0); c.lineTo(W,118);
 c.bezierCurveTo(900,150,700,148,500,140);
 c.bezierCurveTo(330,134,160,136,0,140);
 c.closePath(); c.fill();

 // pita biru muda di bawah header
 const rg=c.createLinearGradient(0,0,W,0);
 rg.addColorStop(0,'#1f86ea');
 rg.addColorStop(1,'#9ccbfb');
 c.fillStyle=rg;
 c.beginPath();
 c.moveTo(0,140);
 c.bezierCurveTo(160,136,330,134,500,140);
 c.bezierCurveTo(700,148,900,150,W,118);
 c.lineTo(W,126);
 c.bezierCurveTo(900,164,700,166,500,156);
 c.bezierCurveTo(330,148,160,152,0,158);
 c.closePath(); c.fill();

 // swoosh kanan atas: kuning + biru
 c.fillStyle=gold;
 c.beginPath();
 c.moveTo(935,0); c.lineTo(W,0); c.lineTo(W,140);
 c.bezierCurveTo(1062,92,1010,42,935,0);
 c.fill();
 c.fillStyle='#1a76e0';
 c.beginPath();
 c.moveTo(880,0); c.lineTo(940,0);
 c.bezierCurveTo(1015,48,1062,100,W,140);
 c.lineTo(W,172);
 c.bezierCurveTo(1050,120,980,50,880,0);
 c.fill();

 /* Logo sekolah (proporsional, di tengah kotak) */
 if(logo){
  const bx=41,by=16,bw=124,bh=112;
  const s=Math.min(bw/logo.width,bh/logo.height);
  const dw=logo.width*s, dh=logo.height*s;
  c.drawImage(logo,bx+(bw-dw)/2,by+(bh-dh)/2,dw,dh);
 }

 c.fillStyle='#fff';
 c.textBaseline='alphabetic';
 c.fillRect(194,27,3,100);
 c.fillRect(523,27,3,100);
 c.textAlign='center';
 c.font=`900 82px ${FONT}`;
 c.fillText(fitTxt(c,'SAKTI',250,82,'900',60),356,92);
 { const t=fitC(c,'Sistem Akademik Terpadu dan Informatif',292,22,'500',12,.86);
   drawC(c,t,356,119,.86); }
 { const t=fitC(c,namaSekolah.toUpperCase(),410,40,'bold',22,.84);
   drawC(c,t,748,75,.84); }
 { const t=fitC(c,'Berprestasi • Berkarakter • Digital',345,28,'500',14,.9,'italic');
   drawC(c,t,750,110,.9); }

 /* ===== Ornamen bawah kiri ===== */
 // pita biru
 const bgr=c.createLinearGradient(0,540,700,720);
 bgr.addColorStop(0,'#1d78e6');
 bgr.addColorStop(1,'#0f4fb5');
 c.fillStyle=bgr;
 c.beginPath();
 c.moveTo(0,540);
 c.bezierCurveTo(150,558,330,568,470,556);
 c.bezierCurveTo(540,550,600,556,635,610);
 c.bezierCurveTo(650,640,668,680,690,720);
 c.lineTo(675,720);
 c.bezierCurveTo(650,680,625,630,590,585);
 c.bezierCurveTo(575,570,540,570,480,576);
 c.bezierCurveTo(330,590,150,580,0,560);
 c.closePath(); c.fill();

 // baji kuning di sisi kiri
 c.fillStyle=gold;
 c.beginPath();
 c.moveTo(0,494);
 c.bezierCurveTo(90,520,190,545,285,558);
 c.bezierCurveTo(190,562,90,552,0,540);
 c.closePath(); c.fill();

 // area biru tua (slogan + masa berlaku)
 const ng=c.createLinearGradient(0,560,675,720);
 ng.addColorStop(0,'#0a2c70');
 ng.addColorStop(1,'#0b3a8c');
 c.fillStyle=ng;
 c.beginPath();
 c.moveTo(0,560);
 c.bezierCurveTo(150,580,330,590,480,576);
 c.bezierCurveTo(540,570,575,570,590,585);
 c.bezierCurveTo(625,630,650,680,675,720);
 c.lineTo(0,720);
 c.closePath(); c.fill();

 /* ===== Panel pengesahan kanan bawah ===== */
 const panel=()=>{
  c.beginPath();
  c.moveTo(1080,520);
  c.bezierCurveTo(1040,505,980,497,900,497);
  c.bezierCurveTo(780,505,670,520,610,562);
  c.bezierCurveTo(640,610,668,680,690,720);
  c.lineTo(1080,720);
  c.closePath();
 };
 const pg=c.createLinearGradient(600,480,1080,720);
 pg.addColorStop(0,'#ffffff');
 pg.addColorStop(1,'#eaf3ff');
 c.fillStyle=pg;
 panel(); c.fill();

 // hiasan laurel + buku (sangat pudar)
 c.save();
 panel(); c.clip();
 const hias='rgba(140,185,235,.38)';
 laurel(c,770,610,100,2.09,4.19,9,hias);
 laurel(c,965,600,100,-1.05,1.05,9,hias);
 c.fillStyle='rgba(150,195,240,.32)';
 [-1,1].forEach(d=>{
  c.beginPath();
  c.moveTo(705+d*1,565);
  c.quadraticCurveTo(705+d*21,555,705+d*44,560);
  c.lineTo(705+d*44,612);
  c.quadraticCurveTo(705+d*21,606,705+d*1,616);
  c.closePath(); c.fill();
 });
 c.restore();

 // pita biru tua di tepi atas panel
 const tg=c.createLinearGradient(560,0,W,0);
 tg.addColorStop(0,'#0b3a8c');
 tg.addColorStop(1,'#0a2c70');
 c.fillStyle=tg;
 c.beginPath();
 c.moveTo(563,545);
 c.bezierCurveTo(650,510,760,485,900,473);
 c.bezierCurveTo(980,468,1040,478,W,490);
 c.lineTo(W,520);
 c.bezierCurveTo(1040,505,980,497,900,497);
 c.bezierCurveTo(780,505,670,520,610,562);
 c.bezierCurveTo(595,555,580,550,563,545);
 c.closePath(); c.fill();

 // kuning kecil di sudut kanan
 c.fillStyle=gold;
 c.beginPath();
 c.moveTo(1000,478); c.lineTo(W,452); c.lineTo(W,520);
 c.bezierCurveTo(1050,500,1030,488,1000,478);
 c.closePath(); c.fill();

 // tepi bawah panel: pita biru tua + sudut kuning
 c.fillStyle=navy;
 c.beginPath();
 c.moveTo(690,720);
 c.bezierCurveTo(800,712,900,708,1010,690);
 c.bezierCurveTo(1050,682,1070,670,W,655);
 c.lineTo(W,720);
 c.closePath(); c.fill();
 c.fillStyle=gold;
 c.beginPath();
 c.moveTo(W,640); c.lineTo(W,720); c.lineTo(1030,720);
 c.bezierCurveTo(1062,700,1076,672,W,640);
 c.closePath(); c.fill();

 /* ===== Foto guru (bingkai biru) ===== */
 const fx=27, fy=167, fw=259, fh=330;
 c.save();
 rr(c,fx,fy,fw,fh,22);
 c.clip();
 c.fillStyle='#cfe0f7';
 c.fillRect(fx,fy,fw,fh);
 if(photo){
  const s=Math.max(fw/photo.width,fh/photo.height);
  const dw=photo.width*s, dh=photo.height*s;
  c.drawImage(photo,fx+(fw-dw)/2,fy,dw,dh);   // rata atas agar wajah tidak terpotong
 }else{
  c.fillStyle='#8fb0dd';
  c.beginPath(); c.arc(fx+fw/2,fy+125,58,0,7); c.fill();
  c.beginPath(); c.ellipse(fx+fw/2,fy+fh,108,120,0,Math.PI,0); c.fill();
 }
 c.restore();
 c.strokeStyle=blue; c.lineWidth=3.5;
 rr(c,fx,fy,fw,fh,22);
 c.stroke();

 /* ===== Nama ===== */
 c.fillStyle=navy;
 c.textAlign='left';
 { const t=fitC(c,kapitalNama(g.nama),486,58,'bold',28,.86);
   drawC(c,t,318,232,.86); }

 /* NIP (pil) */
 c.fillStyle='#0a3a8c';
 rr(c,316,248,481,50,25);
 c.fill();
 c.fillStyle='#fff';
 c.textAlign='center';
 { const t=fitC(c,'NIP. '+(g.nip||'-'),440,38,'600',20,.92);
   drawC(c,t,556,286,.92); }

 /* Garis */
 c.fillStyle=blue;
 c.fillRect(316,314,481,2.5);

 /* ===== Detail ===== */
 const unitKerja=g.unit||$('unit').value||namaSekolah;
 const detail=[['Jabatan',g.jabatan],['Mapel',g.mapel],['Unit Kerja',unitKerja]];
 const maxV=305;
 detail.forEach(([label,val],i)=>{
  const y=368+i*46.5;
  c.fillStyle=ink;
  c.textAlign='left';
  c.font=`500 30px ${FONT}`;
  c.fillText(label,318,y);
  c.fillText(':',470,y);
  val=String(val||'-');
  let sz=30;
  c.font=`500 ${sz}px ${FONT}`;
  while(sz>24 && c.measureText(val).width>maxV){ sz--; c.font=`500 ${sz}px ${FONT}`; }
  if(c.measureText(val).width<=maxV){
   c.fillText(val,492,y);
  }else{
   c.font=`500 26px ${FONT}`;
   const L=bungkus(c,val,maxV,2);
   L.forEach((t,k)=>c.fillText(t,492,y-(L.length>1?9:0)+k*28));
  }
 });

 /* Garis pemisah vertikal */
 c.fillStyle=blue;
 c.fillRect(831,167,3,292);

 /* ===== QR (bingkai biru) ===== */
 c.fillStyle='#fff';
 rr(c,855,166,200,196,20);
 c.fill();
 c.strokeStyle=blue; c.lineWidth=3.5;
 rr(c,855,166,200,196,20);
 c.stroke();
 if(qr) c.drawImage(qr,871,180,168,168);

 /* ===== ID CARD GURU ===== */
 c.fillStyle='#0a3a8c';
 rr(c,852,372,207,89,18);
 c.fill();
 c.fillStyle='#fff';
 c.textAlign='center';
 { const t=fitC(c,'ID CARD GURU',172,28,'600',16,.88);
   drawC(c,t,955.5,406,.88); }
 { const t=fitC(c,g.idCas,176,38,'bold',18,.86);
   drawC(c,t,955.5,446,.86); }

 /* ===== Slogan (kiri bawah) ===== */
 c.fillStyle='#fff';
 c.textAlign='left';
 let fsz=44;
 c.font=`italic 700 ${fsz}px ${FONT_SLOGAN}`;
 while(fsz>22 && c.measureText('Mendidik dengan Hati,').width>315){
  fsz-=1; c.font=`italic 700 ${fsz}px ${FONT_SLOGAN}`;
 }
 c.fillText('Mendidik dengan Hati,',38,628);
 c.fillText('Membangun Negeri',68,628+Math.round(fsz*1.05));
 c.strokeStyle=gold; c.lineWidth=5; c.lineCap='round';
 c.beginPath();
 c.moveTo(95,702);
 c.quadraticCurveTo(190,676,312,684);
 c.stroke();
 c.lineCap='butt';

 /* ===== Masa berlaku ===== */
 c.fillStyle='#fff';
 c.fillRect(366,609,3,78);
 ikonKalender(c,390,619);
 c.textAlign='left';
 c.font=`600 22px ${FONT}`;
 c.fillText('Berlaku s.d.',450,637);
 { const t=fitC(c,nilaiBerlaku()||'31-12-2027',140,34,'bold',20,.84);
   drawC(c,t,450,669,.84); }

 /* ===== Blok pengesahan Kepala Sekolah ===== */
 const cx=846;
 c.fillStyle='#111827';
 c.textAlign='center';
 { const t=fitC(c,'Mengesahkan,',300,25,'bold',14,.88);
   drawC(c,t,cx,531,.88); }
 { const t=fitC(c,'Kepala '+namaSekolah,356,25,'bold',14,.86);
   drawC(c,t,cx,559,.86); }

 if(sign){
  const tb=ttdBersih(sign);
  const sk=Math.min(270/tb.width,86/tb.height);
  const dw=tb.width*sk, dh=tb.height*sk;
  c.drawImage(tb,cx-dw/2,650-dh,dw,dh);
 }

 c.fillStyle='#111827';
 if(kepala){
  const t=fitC(c,kapitalNama(kepala),310,27,'bold',16,.88);
  const lb=lebarC(c,t,.88);
  drawC(c,t,cx,661,.88);
  c.fillRect(cx-lb/2,665,lb,2);
  if(nipKepala){
   const n=fitC(c,'NIP. '+nipKepala,270,23,'500',14,.9);
   drawC(c,n,cx,689,.9);
  }
 }else{
  c.fillRect(cx-100,664,200,2);
  const t=fitC(c,'Kepala Sekolah',260,24,'bold',14,.88);
  drawC(c,t,cx,692,.88);
 }

 c.textAlign='left';
 c.restore();
 return canvas;
}

/* ---------- PRATINJAU ---------- */

async function preview(){
 const g=selected();
 if(!g) return;
 await drawCard(g,$('preview'));
 if(logoGagal){
  setStatus((logoGagal==='hilang'?'Logo sekolah tidak tampil. ':'Logo sekolah dari Profil Sekolah gagal dimuat, logo cadangan dipakai. ')+
   'Periksa tautan logo di Pengaturan > Profil Sekolah: file Drive harus dibagikan "Siapa saja yang memiliki link" dan berupa gambar (PNG/JPG). Lalu tekan "Muat ulang data".',true);
 }else if(tutGagal==='kosong'){
  setStatus('Logo Tut Wuri belum ada: isi "Tautan logo sekolah atau Tut Wuri Handayani" '+
   'di Pengaturan > Profil Sekolah (bagian 3, Kop Surat), lalu tekan "Muat ulang data". '+
   'Atau unggah file ke '+ASSET.tut+'.',true);
 }else if(tutGagal==='tautan'){
  setStatus('Logo Tut Wuri gagal dimuat dari tautan di Profil Sekolah (bagian 3). '+
   'Pastikan file Drive dibagikan "Siapa saja yang memiliki link" dan berupa gambar (PNG/JPG), bukan folder atau PDF.',true);
 }
}

/* ---------- DATA VERIFIKASI QR (halaman verifikasi.html) ---------- */

async function publikasiKartu(list){
 try{
  const data=list.filter(g=>g.idCas && !g.baru).map(g=>({
   id:g.idCas, jenis:'guru', nama:g.nama, info:infoKartu(g),
   sekolah:g.unit||NAMA_SEKOLAH_DEF, aktif:g.aktif!==false,
   berlaku:nilaiBerlaku()
  }));
  return await KartuQR.publikasi(data);
 }catch(e){
  console.warn('Data verifikasi QR gagal diperbarui:',e);
  return -1;
 }
}
const infoPublik=n=>n>=0?` Data verifikasi QR diperbarui (${n}).`:' Data verifikasi QR GAGAL diperbarui (cek aturan Firestore koleksi kartu_publik).';

async function sinkronQr(){
 if(!tampil.length) return setStatus('Tidak ada data guru.');
 lock(true);
 try{
  setStatus('Memperbarui data verifikasi QR…');
  const n=await publikasiKartu(tampil);
  setStatus('Selesai.'+infoPublik(n),n<0);
 }finally{ lock(false); }
}

/* ---------- UNDUH PNG ---------- */

async function unduhPng(){
 const g=selected();
 if(!g) return setStatus('Pilih guru terlebih dahulu.');
 try{
  await preview();
  const a=document.createElement('a');
  a.download=`IDCard_${fileSafe(g.nama)}.png`;
  a.href=$('preview').toDataURL('image/png');
  a.click();
  const n=await publikasiKartu([g]);
  setStatus('PNG berhasil dibuat.'+infoPublik(n),n<0);
 }catch(e){
  setStatus('Gagal membuat PNG: '+e.message,true);
 }
}

/* ---------- PDF ---------- */

async function makePdf(list,name){
 if(!list.length) return setStatus('Tidak ada data guru.');
 if(!(window.jspdf && window.jspdf.jsPDF)){
  return setStatus('Pustaka PDF belum termuat. Periksa koneksi internet lalu coba lagi.',true);
 }

 const belum=list.filter(g=>g.baru).length;
 if(belum && !await tanya(
  `${belum} guru belum punya ID CAS tersimpan.\n`+
  'Nomor ID bisa berubah di cetakan berikutnya jika belum disimpan.\n\nLanjut cetak?'
 )) return;

 lock(true);
 setStatus(`Membuat PDF ${list.length} kartu…`);

 try{
  const {jsPDF}=window.jspdf;
  const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});

  const gapX=4, gapY=4, cols=2, rows=4, per=cols*rows;
  const mx=(210-(cols*CARD_W+(cols-1)*gapX))/2;
  const my=(297-(rows*CARD_H+(rows-1)*gapY))/2;

  const cv=document.createElement('canvas');
  cv.width=W; cv.height=H;

  for(let i=0;i<list.length;i++){
   if(i && i%per===0) pdf.addPage();
   const j=i%per;
   const x=mx+(j%cols)*(CARD_W+gapX);
   const y=my+Math.floor(j/cols)*(CARD_H+gapY);

   await drawCard(list[i],cv);
   pdf.addImage(cv.toDataURL('image/jpeg',.93),'JPEG',x,y,CARD_W,CARD_H);
   setStatus(`Memproses ${i+1} dari ${list.length} kartu…`);
  }

  pdf.save(name);
  const n=await publikasiKartu(list);
  setStatus(`Selesai. ${list.length} kartu masuk ke PDF.`+infoPublik(n),n<0);

 }catch(e){
  console.error(e);
  setStatus('Gagal membuat PDF: '+e.message,true);
 }finally{
  lock(false);
  preview();
 }
}

/* ---------- EVENT ---------- */

const previewTunda=debounce(preview,150);

function cekTanggal(){
 const ok=/^\d{2}-\d{2}-\d{4}$/.test(nilaiBerlaku());
 $('validUntil').setAttribute('aria-invalid',ok?'false':'true');
}

function pasangEvent(){
 $('selGuru').onchange=preview;
 $('validUntil').oninput=()=>{ cekTanggal(); previewTunda(); };
 $('unit').oninput=previewTunda;
 $('chkAktif').onchange=terapkanFilter;
 $('btnReload').onclick=()=>muatGuru(true);
 $('btnPng').onclick=unduhPng;
 $('btnSaveId').onclick=simpanId;
 if($('btnSync')) $('btnSync').onclick=sinkronQr;
 $('btnPdfOne').onclick=()=>{
  const g=selected();
  if(g) makePdf([g],`IDCard_${fileSafe(g.nama)}.pdf`);
 };
 $('btnPdfAll').onclick=()=>{
  makePdf(tampil,`IDCard_Semua_Guru_${new Date().getFullYear()}.pdf`);
 };
}

/* ---------- TITIK MASUK (dipanggil dari HTML lewat Boot) ---------- */

window.IdCardGuru={
 versi:'2026-12-19-ttd-stempel',   // cek di Console: IdCardGuru.versi
 mulai(){
  pasangEvent();
  return muatGuru(false);
 }
};

})();