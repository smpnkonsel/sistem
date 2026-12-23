/* =====================================================
   KARTU QR — dipakai bersama oleh ID Card Guru & ID Card Siswa
   - isi(d)       : isi QR. Berupa TAUTAN VERIFIKASI bila alamat aplikasi publik,
                    atau TEKS terbaca (sekolah, nama, info, ID CAS) bila dibuka dari alamat lokal.
   - publikasi(l) : menulis data ringkas (tanpa NIP/NIS/foto/tanggal lahir) ke koleksi
                    "kartu_publik" supaya halaman verifikasi.html dapat membacanya tanpa login.
   Muat file ini SEBELUM id-card-guru.js / id-card-siswa.js.
===================================================== */
(function(){
'use strict';

/* Opsional: isi alamat PENUH halaman verifikasi bila ingin mencetak dari komputer lokal,
   mis. 'https://sagu.contoh.sch.id/verifikasi.html'. Kosongkan = otomatis memakai alamat aplikasi. */
const URL_PUBLIK='';
const KOLEKSI='kartu_publik';           // -> sagu_kartu_publik

function lokal(){
 const h=location.hostname;
 return location.protocol==='file:'||h==='localhost'||/^127\./.test(h)||/^192\.168\./.test(h)||/^10\./.test(h)||/\.local$/.test(h);
}
function dasar(){
 if(URL_PUBLIK) return URL_PUBLIK;
 if(lokal()) return '';
 return new URL('../../verifikasi.html',location.href).href;
}
function isi(d){
 const b=dasar();
 if(b) return b+(b.indexOf('?')>-1?'&':'?')+'id='+encodeURIComponent(d.idCas);
 return [d.sekolah,d.nama,d.info,'ID CAS: '+d.idCas].filter(Boolean).join('\n');
}
function mode(){ return dasar()?'tautan':'teks'; }

async function publikasi(list){
 const items=(list||[]).filter(x=>x&&x.id&&/^[A-Za-z0-9-]{4,40}$/.test(x.id));
 let n=0;
 for(let i=0;i<items.length;i+=400){
  const grup=items.slice(i,i+400), b=fs.batch();
  grup.forEach(x=>{
   b.set(fs.collection(KOLEKSI).doc(x.id),{
    jenis:x.jenis||'', nama:x.nama||'', info:x.info||'', sekolah:x.sekolah||'',
    aktif:x.aktif!==false, berlaku:x.berlaku||'',
    diperbarui:firebase.firestore.FieldValue.serverTimestamp()
   });
  });
  await b.commit();
  n+=grup.length;
 }
 return n;
}

function tampilMode(){
 const el=document.getElementById('qrMode'); if(!el) return;
 el.textContent=mode()==='tautan'
  ? 'QR kartu berisi tautan verifikasi: '+dasar()
  : 'QR kartu berisi teks (alamat ini lokal). Buka aplikasi dari alamat publik, atau isi URL_PUBLIK di kartu-qr.js, agar QR berisi tautan verifikasi.';
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',tampilMode); else tampilMode();
/* Navigasi sebagian (SPA): skrip ini hanya dimuat sekali, jadi isi ulang keterangan mode QR tiap halaman kartu dibuka. */
document.addEventListener('sakti:route-scripts-ready',tampilMode);

window.KartuQR={isi:isi,mode:mode,publikasi:publikasi};
})();