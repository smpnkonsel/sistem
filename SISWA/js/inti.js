// Inti portal siswa: login, profil, menu, dan alat bantu.
const HAL={};
const KKM=75; // batas tuntas sementara
// Akun uji untuk localhost. Kosongkan sebelum diunggah.
const AKUN_UJI={email:'isi-email-siswa',pw:'isi-sandi'};
const DEV=['localhost','127.0.0.1'].includes(location.hostname)&&AKUN_UJI.email.includes('@');

const aman=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kartu=h=>`<div class="card">${h}</div>`;
const tabel=(kepala,baris,kosong)=>baris.length?kartu(`<div style="overflow:auto"><table><tr>${kepala.map(k=>`<th>${k}</th>`).join('')}</tr>${baris.map(b=>`<tr>${b.map(v=>`<td>${aman(v)}</td>`).join('')}</tr>`).join('')}</table></div>`):kartu(kosong);
const ambil=async q=>(await q.get()).docs.map(d=>({id:d.id,...d.data()}));
const milikSaya=(kol,me)=>ambil(fs.collection(kol).where('nis','==',me.nis));
function rataMapel(nilai){const m={};nilai.forEach(n=>(m[n.mapel]=m[n.mapel]||[]).push(+n.nilai||0));
 return Object.entries(m).map(([mapel,v])=>({mapel,rata:Math.round(v.reduce((a,b)=>a+b,0)/v.length)}))}

function menu(){const d=ROOT+'SISWA/';
 document.getElementById('menu').innerHTML=[['dashboard','Beranda'],['pembelajaran/materi','Materi'],['tugas/daftar','Tugas'],['ujian/daftar','Ujian'],['nilai/nilai-saya','Nilai'],['perkembangan/dashboard','Perkembangan'],['profil/profil','Profil']]
 .map(([h,t])=>`<a href="${d}${h}.html">${t}</a>`).join('')+(DEV?'':'<a href="#" id="keluar">Keluar</a>');
 const k=document.getElementById('keluar');
 if(k)k.onclick=async e=>{e.preventDefault();Memo.bersihkan();await auth.signOut()}}

addEventListener('DOMContentLoaded',()=>{
 menu();const isi=document.getElementById('isi');
 auth.onAuthStateChanged(async u=>{
  try{
   if(DEV&&(!u||u.email!==AKUN_UJI.email.toLowerCase())){await auth.signInWithEmailAndPassword(AKUN_UJI.email,AKUN_UJI.pw);return}
   if(!u){location.replace(ROOT+'login.html');return}
   const a=(await fs.collection('users').doc(u.uid).get()).data();
   if(!a||a.role!=='siswa'||a.aktif===false||!a.nis)throw Error('Akun ini bukan akun siswa aktif yang memiliki NIS.');
   const nis=String(a.nis),s=(await fs.collection('siswa').doc(nis).get()).data()||{};
   await HAL[document.body.dataset.hal]({nis,nama:s.nama||a.nama||'Siswa',kelas:s.kelas||'',email:u.email},isi);
  }catch(e){console.error(e);isi.innerHTML=kartu('<span class="bahaya">Gagal memuat: '+aman(e.message)+'</span>')}
 });
});
