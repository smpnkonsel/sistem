/* =====================================================
   MESIN TEMA — mode warna, warna aksen, gaya, ukuran huruf, sudut.
   Pengaturan sekolah disimpan admin di sagu_sekolah/publik (boleh dibaca publik agar halaman masuk ikut berubah)
   dan disalin ke cache lokal. Pilihan pribadi (tombol Mode gelap di bilah atas) menimpa MODE saja.
   Semua warna aplikasi memakai variabel CSS (--nm-*), jadi satu perubahan di sini mengganti seluruh tampilan.
   Muat SETELAH firebase-config.js (butuh LS), SEBELUM berkas lain.
===================================================== */
const TEMA_DEF={mode:'otomatis',aksen:'biru',gaya:'neumorfik',huruf:'normal',sudut:'bulat'};
// aksen: [terang, terang-muda, gelap, gelap-muda]
const AKSEN={
 biru:['Biru','#2B86E8','#7DB9F7','#5EA8F5','#8EC4FA'],
 hijau:['Hijau','#1F8A57','#6CC59A','#5BD39A','#8FE3BB'],
 teal:['Teal','#0E8C93','#6CC8CD','#4FD0D8','#8BE3E8'],
 ungu:['Ungu','#7A4FD6','#B39AEB','#A98BF2','#CBB9F7'],
 oranye:['Oranye','#D9731A','#F0AE72','#F2A15C','#F7C493'],
 merah:['Merah','#C9354A','#EA8D98','#F07A8A','#F5A8B2'],
 abu:['Abu-abu','#4F5D75','#98A3B8','#9FB0CC','#C0CBE0']};
const OPSI_TEMA={
 mode:[['otomatis','Ikuti perangkat'],['terang','Terang'],['gelap','Gelap']],
 gaya:[['neumorfik','Neumorfik (timbul)'],['datar','Datar (flat)']],
 huruf:[['kecil','Kecil'],['normal','Normal'],['besar','Besar']],
 sudut:[['bulat','Membulat'],['tajam','Tegas']]};
let TEMA_AKTIF=(()=>{try{return{...TEMA_DEF,...JSON.parse(LS.get('tema_app'))}}catch(_){return{...TEMA_DEF}}})();

function terapkanTema(t){
 TEMA_AKTIF=t={...TEMA_DEF,...(t||TEMA_AKTIF)};
 const r=document.documentElement,own=LS.get('tema');   // 'dark' | 'light' | null (pilihan pribadi)
 let m=own==='dark'?'gelap':own==='light'?'terang':t.mode;
 if(m=='otomatis')m=matchMedia('(prefers-color-scheme: dark)').matches?'gelap':'terang';
 if(m=='gelap')r.dataset.t='dark';else delete r.dataset.t;
 r.dataset.gaya=t.gaya;r.dataset.huruf=t.huruf;r.dataset.sudut=t.sudut;
 const a=AKSEN[t.aksen]||AKSEN.biru;let st=document.getElementById('tema-aksen');
 if(!st){st=document.createElement('style');st.id='tema-aksen';document.head.appendChild(st)}
 st.textContent=`:root{--nm-accent:${a[1]};--nm-accent2:${a[2]}}:root[data-t=dark]{--nm-accent:${a[3]};--nm-accent2:${a[4]}}`}
const temaGelap=()=>document.documentElement.dataset.t==='dark';
// Tombol "Mode gelap" di bilah atas: pilihan pribadi pengguna.
function balikMode(){LS.set('tema',temaGelap()?'light':'dark');terapkanTema()}
// Dibaca dari sagu_sekolah/publik; dipanggil di Boot & halaman masuk.
async function muatTema(){
 try{const d=await getDok('sekolah','publik');
  if(d){window.PUBLIK=d;
   const t={};Object.keys(TEMA_DEF).forEach(k=>{if(d.tema&&d.tema[k])t[k]=d.tema[k]});
   LS.set('tema_app',JSON.stringify(t));terapkanTema(t)}}catch(_){}
 return TEMA_AKTIF}
window.PUBLIK=window.PUBLIK||{};
terapkanTema();
