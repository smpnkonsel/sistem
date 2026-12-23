/* =====================================================
   ADMIN > PENGATURAN  (versi hemat kuota Firestore)
   Halaman: Profil Saya, Profil Sekolah (4 bagian), Akun Guru, Akun Orang Tua, Pengaturan Aplikasi, Pemeliharaan Data.

   Ringkasan optimasi:
   - Memo: cache pusat (TTL + de-duplikasi permintaan yang sedang berjalan + invalidasi otomatis).
   - Tidak ada baca ulang setelah simpan/ubah: cache dan tampilan diperbarui lokal.
   - Pencarian/filter dikerjakan di memori (nol read).
   - Simpan hanya jika ada perubahan, dan hanya field yang berubah.
   - Data siswa dimuat malas (hanya saat benar-benar perlu).
   - Data sensitif (sandi awal guru) hanya disimpan di memori oleh cache pusat, tidak pernah di sessionStorage.
   - Struktur koleksi/dokumen, Security Rules, dan konfigurasi Firebase TIDAK diubah.
===================================================== */
/* ---------- Dialog konfirmasi/pemberitahuan di tengah layar (pengganti confirm/alert bawaan) ---------- */
window.dialogApp=window.dialogApp||function(pesan,o={}){return new Promise(selesai=>{
 const bahaya=o.bahaya??/hapus|tolak/i.test(pesan),el=document.createElement('dialog'),asal=document.activeElement;
 el.style.cssText='margin:auto;position:fixed;inset:0;width:min(380px,calc(100vw - 32px));height:fit-content;max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;border:0;border-radius:16px;padding:24px;background:#fff;color:#1f2937;box-shadow:0 20px 50px rgba(0,0,0,.3);font-size:14px;line-height:1.5;font-family:inherit;text-align:center';
 const tbl='border:0;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;flex:1';
 el.innerHTML=`<h3 style="margin:0 0 8px;font-size:17px">${o.info?'Pemberitahuan':'Konfirmasi'}</h3><p style="margin:0 0 20px;white-space:pre-line"></p><div style="display:flex;gap:10px">${o.info?'':`<button type=button value=tidak style="${tbl};background:#e5e7eb;color:#1f2937">Batal</button>`}<button type=button value=ya style="${tbl};color:#fff;background:${bahaya?'#dc2626':'#2563eb'}">${o.info?'Mengerti':bahaya?'Ya, lanjutkan':'Ya'}</button></div>`;
 el.querySelector('p').textContent=pesan;
 const latar=document.createElement('style');latar.textContent='dialog::backdrop{background:rgba(15,23,42,.55)}';el.appendChild(latar);
 const tutup=v=>{el.close();el.remove();if(asal&&asal.focus)asal.focus();selesai(v)};
 el.onclick=e=>{const b=e.target.closest('button');if(b)tutup(b.value=='ya')};
 el.oncancel=e=>{e.preventDefault();tutup(false)};
 document.body.appendChild(el);el.showModal();el.querySelector('button').focus()})};
const DOMAIN_GURU=(window.GuruUmum&&GuruUmum.DOMAIN)||'@smp.belajar.id',DOMAIN_ORTU='@ortu.belajar.id';
const sandiAcak=()=>{const c='abcdefghjkmnpqrstuvwxyz23456789',a=new Uint32Array(8);crypto.getRandomValues(a);return[...a].map(v=>c[v%c.length]).join('')};
const emailSintetis=e=>/@(wali|ortu)\.belajar\.id$/i.test(e||'');

// Dokumen tunggal (sekolah/profil, pengaturan/utama, sekolah/publik): dibaca sekali per TTL lewat getDok (cache pusat).
const dokCache=(c,d)=>getDok(c,d).then(x=>x||{}).catch(()=>({}));
// Hanya field yang benar-benar berbeda.
const beda=(lama,baru)=>{const o={};for(const k in baru)if(String(lama[k]??'')!==String(baru[k]??''))o[k]=baru[k];return o};
// Tulis hanya jika berubah. Mengembalikan true bila ada penulisan.
async function tulisDiff(c,d,v){const lama=await dokCache(c,d),df=beda(lama||{},v);if(!Object.keys(df).length)return false;
 await fs.collection(c).doc(d).set({...df,diperbarui:Date.now()},{merge:true});Memo.patch(kunciDok(c,d),df);return true}

// Membuat akun login orang tua (aplikasi Firebase kedua agar admin tidak keluar) + dokumen sagu_users.
// o: {email (opsional, email asli orang tua), foto, hp}
// Mengembalikan {email,sandi,uid,data} (data = isi dokumen users, dipakai memperbarui tampilan tanpa baca ulang).
async function buatAkunOrtu(nama,anak,o={}){
 if(!ADM())throw Error('Hanya admin yang boleh membuat akun');
 const sandi=sandiAcak();
 return denganAppSekunder('o',async s=>{let email,u;
  if(o.email){email=o.email.trim();u=await s.auth().createUserWithEmailAndPassword(email,sandi)}
  else for(let i=0;i<30&&!u;i++){email=`ot${anak[0].nis}${i?i+1:''}${DOMAIN_ORTU}`;
   try{u=await s.auth().createUserWithEmailAndPassword(email,sandi)}catch(e){if(e.code!='auth/email-already-in-use')throw e}}
  if(!u)throw Error('Gagal membuat nama pengguna unik.');
  const data={uid:u.user.uid,role:'wali_murid',nama,email,aktif:true,foto:o.foto||'',hp:o.hp||'',anak,anakNis:anak.map(a=>a.nis),dibuat:Date.now()};
  await fs.collection('users').doc(u.user.uid).set(data);
  return{email,sandi,uid:u.user.uid,data}})}

/* ---------- Penandaan periode data lama + sakelar filter server (lihat PERIODE_SERVER di firebase-config.js) ---------- */
const PenandaPeriode={
 async pindai(){const r={};for(const c of PERIODE_SERVER){const q=await fs.collection(c).get();let tanpa=0;q.docs.forEach(d=>{if(!d.data().ta)tanpa++});r[c]={total:q.size,tanpa}}return r},
 ringkas(r){return Object.entries(r).map(([c,v])=>c.padEnd(12)+' total '+String(v.total).padStart(6)+'   tanpa periode '+v.tanpa).join('\n')},
 // Menandai dokumen tanpa periode. Satu batch (maks 400) bersifat atomik: bila Rules menolak SATU dokumen (mis. nilai bukan angka
 // 0-100 atau status presensi di luar Hadir/Izin/Sakit/Alpa), seluruh batch gagal; maka tiap dokumen dicoba sendiri-sendiri
 // dan yang ditolak dilaporkan (koleksi, id, isi bermasalah) supaya bisa dibetulkan. Mengembalikan {n, gagal}.
 async tandai(){const ta=AKTIF.ta,sem=AKTIF.sem,gagal=[];let n=0;
  const alasan=(c,x)=>c=='nilai'?'nilai='+JSON.stringify(x.nilai):c=='presensi'?'status='+JSON.stringify(x.status):'ditolak Rules';
  for(const c of PERIODE_SERVER){const q=await fs.collection(c).get(),tgt=q.docs.filter(d=>!d.data().ta);
   for(let i=0;i<tgt.length;i+=400){const grp=tgt.slice(i,i+400),b=fs.batch();
    grp.forEach(d=>b.update(d.ref,{ta,sem}));
    try{await b.commit();n+=grp.length}
    catch(_){for(const d of grp){try{await d.ref.update({ta,sem});n++}catch(e){gagal.push(c+'/'+d.id+'  ('+alasan(c,d.data())+')')}}}}}
  return{n,gagal}},
 async setFlag(v){await fs.collection('pengaturan').doc('utama').set({periodeTerTag:v,periodeTerTagPada:Date.now()},{merge:true});
  AKTIF.ctl={...(AKTIF.ctl||{}),periodeTerTag:v};Memo.patch(kunciDok('pengaturan','utama'),{periodeTerTag:v});PERIODE_SERVER.forEach(c=>Memo.buang(c))},
 pasang(){
  const st=()=>Q('st4').innerHTML='<small>Status filter periode di server: <b>'+(AKTIF.ctl&&AKTIF.ctl.periodeTerTag===true?'AKTIF':'nonaktif')+'</b></small>';
  Q('pa').textContent=AKTIF.ta+' · '+AKTIF.sem;st();
  const kunci=b=>{['m4a','m4b','m4c'].forEach(i=>Q(i).disabled=b)};
  Q('m4a').onclick=async()=>{kunci(true);Q('h4').textContent='Membaca...';
   try{Q('h4').textContent=PenandaPeriode.ringkas(await PenandaPeriode.pindai())}catch(e){Q('h4').textContent='Gagal: '+e.message}kunci(false)};
  Q('m4b').onclick=async()=>{
   const t=+LS.get('cadangan_terakhir')||0;
   if(Date.now()-t>60*60*1000){Q('h4').textContent='DITOLAK: belum ada cadangan dalam 1 jam terakhir dari perangkat ini. Unduh cadangan di kartu bawah, lalu ulangi.';return}
   if(!await dialogApp('Tandai semua data lama tanpa periode dengan '+AKTIF.ta+' / '+AKTIF.sem+' lalu aktifkan filter periode di server? Cadangan sudah diunduh?'))return;
   kunci(true);
   try{Q('h4').textContent='Menandai dokumen...';const {n,gagal}=await PenandaPeriode.tandai();
    Q('h4').textContent=n+' dokumen ditandai. Memverifikasi...';const v=await PenandaPeriode.pindai(),sisa=Object.values(v).reduce((a,x)=>a+x.tanpa,0);
    if(sisa){Q('h4').textContent=n+' ditandai, tetapi masih ada '+sisa+' dokumen tanpa periode. Filter TIDAK diaktifkan (dokumen itu akan tidak terbaca bila filter menyala).'
      +(gagal.length?'\n\nDitolak Rules, betulkan isinya (Firebase Console atau halaman datanya) lalu jalankan lagi:\n'+gagal.slice(0,30).join('\n')+(gagal.length>30?'\n... dan '+(gagal.length-30)+' lainnya':''):'\n(Mungkin ada dokumen yang baru ditulis; jalankan lagi.)')+'\n\n'+PenandaPeriode.ringkas(v)}
    else{await PenandaPeriode.setFlag(true);Q('h4').textContent=n+' dokumen ditandai, verifikasi bersih, filter periode di server AKTIF.\n'+PenandaPeriode.ringkas(v)}}
   catch(e){Q('h4').textContent='Gagal: '+e.message+'. Filter tidak diaktifkan; aman dijalankan ulang.'}
   st();kunci(false)};
  Q('m4c').onclick=async()=>{kunci(true);try{await PenandaPeriode.setFlag(false);Q('h4').textContent='Filter periode di server dimatikan. Tanda periode pada dokumen tetap (tidak berbahaya).'}catch(e){Q('h4').textContent='Gagal: '+e.message}st();kunci(false)}}};

/* ---------- Migrasi & pemeriksaan relasi ID (lihat ADMIN/js/sinkron.js) ---------- */
const Relasi={
 pasang(){
  const st=()=>{const n=Sinkron.antrian().length;Q('st5').innerHTML='<small>Sinkronisasi tertunda: <b>'+n+'</b>'+(n?' (tekan "Lanjutkan sinkronisasi tertunda")':'')+'</small>'};st();
  const kunci=b=>['m5a','m5b','m5c'].forEach(i=>Q(i).disabled=b);
  Q('m5a').onclick=async()=>{kunci(true);Q('h5').textContent='Membaca...';
   try{Q('h5').textContent=Sinkron.ringkas(await Sinkron.periksa())}catch(e){Q('h5').textContent='Gagal: '+e.message}kunci(false)};
  Q('m5b').onclick=async()=>{
   const t=+LS.get('cadangan_terakhir')||0;
   if(Date.now()-t>60*60*1000){Q('h5').textContent='DITOLAK: belum ada cadangan dalam 1 jam terakhir dari perangkat ini. Unduh cadangan di kartu bawah, lalu ulangi.';return}
   if(!await dialogApp('Lengkapi kelasId/mapelId dan selaraskan nama mapel dengan Data Master? Cadangan sudah diunduh?'))return;
   kunci(true);
   try{Q('h5').textContent='Memeriksa...';const l=await Sinkron.periksa();
    if(!l.perbaikan.length){Q('h5').textContent='Tidak ada yang perlu diperbaiki.\n\n'+Sinkron.ringkas(l)}
    else{Q('h5').textContent='Menulis '+l.perbaikan.length+' dokumen...';const h=await Sinkron.selaraskan(l);
     Q('h5').textContent=h.n+' dokumen diperbarui.'+(h.gagal.length?'\nDitolak Rules ('+h.gagal.length+'), betulkan lalu ulangi:\n'+h.gagal.slice(0,30).join('\n'):'')+'\n\n'+Sinkron.ringkas(l)}}
   catch(e){Q('h5').textContent='Gagal: '+e.message+'. Aman dijalankan ulang.'}
   st();kunci(false)};
  Q('m5c').onclick=async()=>{kunci(true);Q('h5').textContent='Melanjutkan...';
   try{const h=await Sinkron.lanjutkanTertunda();Q('h5').textContent=h.n+' dokumen disinkronkan.'+(h.gagal.length?'\nMasih tertunda ('+h.gagal.length+'):\n'+h.gagal.slice(0,30).join('\n'):'\nSemua sinkronisasi selesai.')}
   catch(e){Q('h5').textContent='Gagal: '+e.message}st();kunci(false)}}};

const AdmPengaturan={

profilSaya(){return ProfilSaya()},

/* ---------- Profil Sekolah: 4 bagian ---------- */
async profilSekolah(){
 // 2 dokumen, dari cache bila masih valid (0 read pada kunjungan berikutnya).
 const [p,u]=await Promise.all([dokCache('sekolah','profil'),dokCache('pengaturan','utama')]);
 const F=(d,[k,l,t,o,w])=>t=='select'?`<label>${l}<select name=${k}>${o.map(v=>`<option${d[k]==v?' selected':''}>${esc(v)}</option>`).join('')}</select></label>`
  :t=='textarea'?`<label>${l}<textarea name=${k} rows=3 placeholder="${esc(o||'')}">${esc(d[k])}</textarea></label>`
  :`<label>${l}<input name=${k} type="${t||'text'}" value="${esc(d[k])}"${w?' required':''}${t=='number'?' min=0':''}></label>`;
 const K=(id,no,judul,d,fields,ket)=>`<div class=card><h3>${no}. ${judul}</h3><form id=${id} class=fm>${fields.map(f=>F(d,f)).join('')}${ket?`<small>${ket}</small>`:''}<div class=alat><button class=btn>Simpan ${judul.toLowerCase()}</button></div></form></div>`;
 const drive='Tautan Google Drive (bagikan dengan akses "Siapa saja yang memiliki link").';
 u.batasHadir=AKTIF.batasHadir||u.batasHadir;u.batasPoin=AKTIF.batasPoin||u.batasPoin;
 Q('main').innerHTML=`<h1>Profil Sekolah</h1>
  ${K('f1',1,'Identitas Sekolah',p,[['nama','Nama sekolah (menjadi nama aplikasi)','text',0,1],['npsn','NPSN'],['provinsi','Provinsi'],['kabupaten','Kabupaten/Kota'],['kecamatan','Kecamatan'],['desa','Desa/Kelurahan'],['alamat','Alamat'],['kodepos','Kode pos'],['telp','Telepon'],['logo','Tautan logo sekolah (Google Drive, opsional)']],drive)}
  ${K('f2',2,'Identitas Kepala Sekolah',p,[['kepala','Nama kepala sekolah'],['nipKepala','NIP kepala sekolah'],['ttd','Tautan tanda tangan kepala sekolah (Google Drive, opsional)'],['stempel','Tautan stempel sekolah (Google Drive, opsional)']],'Tanda tangan dan stempel tampil pada rapor dan surat. '+drive+' Gunakan gambar berlatar transparan (PNG).')}
  ${K('f3',3,'Kop Surat',p,[['kopDinas','Nama kedinasan (satu baris per tingkat)','textarea','PEMERINTAH KABUPATEN ...\nDINAS PENDIDIKAN DAN KEBUDAYAAN'],['kopLogoDinas','Tautan logo dinas/pemerintah daerah (Google Drive)'],['kopLogoSekolah','Tautan logo sekolah atau Tut Wuri Handayani (Google Drive)']],'Kop dipakai pada surat dan rapor. '+drive)}
  <div class=card><h3>Pratinjau kop surat</h3><div class=surat style="box-shadow:none" id=pk></div></div>
  ${K('f4',4,'Batas Kehadiran dan Pelanggaran',u,[['batasHadir','Batas kehadiran (%)','number'],['batasPoin','Batas poin pelanggaran','number']],`Periode aktif saat ini: <b>${esc(Periode.label(AKTIF.ta,AKTIF.sem))}</b>. Tahun ajaran dan semester hanya diubah di <a href="${ROOT}ADMIN/akademik/periode.html">Akademik &rsaquo; Periode Akademik</a> (satu sumber periode untuk semua pengguna).`)}`;
 const pk=()=>Q('pk').innerHTML=kopHtml();pk();
 const simpan=(id,col,doc,after)=>{Q(id).onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target)),bt=e.target.querySelector('.btn');bt.disabled=true;
  try{
   // Hanya menulis field yang berubah; tanpa perubahan = 0 write.
   if(await tulisDiff(col,doc,v)){after(v);toast('Tersimpan')}else toast('Tidak ada perubahan')}
  catch(x){toast('Gagal menyimpan: '+x.message,false)}bt.disabled=false}};
 const sekolahSetelah=v=>{SEKOLAH={...SEKOLAH,...v};LS.set('sekolah',JSON.stringify({nama:SEKOLAH.nama||'',npsn:SEKOLAH.npsn||'',logo:SEKOLAH.logo||''}));isiHeaderSidebar();pk()};
 simpan('f1','sekolah','profil',sekolahSetelah);simpan('f2','sekolah','profil',sekolahSetelah);simpan('f3','sekolah','profil',sekolahSetelah);
 simpan('f4','pengaturan','utama',v=>{AKTIF.batasHadir=+v.batasHadir||75;AKTIF.batasPoin=+v.batasPoin||50;
    fs.collection('periode').doc(AKTIF.periodeId).update({batasHadir:AKTIF.batasHadir,batasPoin:AKTIF.batasPoin}).catch(()=>toast('Dokumen periode aktif belum ada. Buat dulu di Periode Akademik, lalu simpan lagi.',false))})},

/* ---------- Akun Guru ---------- */
akunGuru(){
 const db=firebase.firestore(),main=Q('main'),DATA='sagu_guru',USR='sagu_users',CK='guru:daftar';let FILTER='',rows=[];
 function kred(nama,akh){if(!window.GuruUmum)throw Error('GuruUmum belum dimuat.');return GuruUmum.kredensial(nama,akh||'')}
 const app2=()=>firebase.apps.find(a=>a.name==='sekunder')||firebase.initializeApp(firebase.app().options,'sekunder');
 async function buatAuth(d){const a2=app2().auth();
  for(let i=0;i<20;i++){const k=(i===0&&d.email&&d.sandi&&d.username)?{username:d.username,sandi:d.sandi,email:d.email}:kred(d.nama,i===0?'':String(i+1));
   try{const c=await a2.createUserWithEmailAndPassword(k.email,k.sandi);await a2.signOut();return{...k,uid:c.user.uid}}catch(e){if(e.code!=='auth/email-already-in-use')throw e}}
  throw Error('Gagal membuat username unik.')}
 // Mengembalikan patch yang diterapkan ke cache lokal (tanpa baca ulang).
 async function aktifkan(ref,d){const b=db.batch();
  if(d.uid){b.set(db.collection(USR).doc(d.uid),{aktif:true},{merge:true});b.set(ref,{aktif:true},{merge:true});await b.commit();return{aktif:true}}
  const k=await buatAuth(d);
  b.set(db.collection(USR).doc(k.uid),{uid:k.uid,role:'guru',nama:d.nama||'',email:k.email,username:k.username,nip:d.nip||'',hp:d.hp||'',foto:'',aktif:true,guruDocId:ref.id,dibuat:Date.now()});
  const patch={aktif:true,uid:k.uid,username:k.username,sandi:k.sandi,email:k.email};
  b.set(ref,patch,{merge:true});await b.commit();return patch}
 async function nonaktifkan(ref,d){const b=db.batch();if(d.uid)b.set(db.collection(USR).doc(d.uid),{aktif:false},{merge:true});b.set(ref,{aktif:false},{merge:true});await b.commit();return{aktif:false}}
 const galat=e=>({'auth/operation-not-allowed':'Login Email/Password belum diaktifkan di Firebase Console > Authentication.','auth/weak-password':'Sandi terlalu lemah.','auth/network-request-failed':'Koneksi gagal.','permission-denied':'Firestore Rules menolak. Pastikan Anda admin.'}[e.code]||'Gagal')+' ['+(e.code||e.message)+']';
 // Satu pemuatan terpusat (cache 5 menit). Tombol "Muat ulang" memaksa baca ulang.
 const ambil=paksa=>{if(paksa)Memo.del(CK);
  return Memo.get(CK,async()=>(await db.collection(DATA).get()).docs.map(d=>({ref:d.ref,id:d.id,d:d.data()})).sort((a,b)=>String(a.d.nama).localeCompare(String(b.d.nama),'id')),5*60*1000)};
 // Render tabel dari memori: dipakai oleh filter dan setelah aksi (0 read).
 function isiTabel(){const q=FILTER.toLowerCase(),L=rows.filter(r=>!q||(String(r.d.nama)+String(r.d.nip)).toLowerCase().includes(q));
  Q('gt').innerHTML=`<table><thead><tr><th>Nama</th><th>NIP</th><th>Status</th><th>Email (login)</th><th>Sandi</th><th>Aksi</th></tr></thead><tbody>${L.length?L.map(r=>`<tr><td>${esc(r.d.nama)}</td><td>${esc(r.d.nip)}</td><td>${r.d.aktif?'Aktif':'Nonaktif'}</td><td>${esc(r.d.email||'-')}</td><td>${r.d.aktif?(r.d.sandiDiganti?'(sudah diganti guru)':esc(r.d.sandi)):'-'}</td><td><button type=button class="btn2${r.d.aktif?' bahaya':''}" data-id="${esc(r.id)}">${r.d.aktif?'Nonaktifkan':'Aktifkan'}</button></td></tr>`).join(''):'<tr><td colspan=6>Belum ada data guru. Isi di Data Master > Data Guru.</td></tr>'}</tbody></table>`}
 async function muat(paksa){main.innerHTML='<p>Memuat...</p>';
  try{rows=await ambil(paksa)}catch(e){main.innerHTML='<p>Gagal memuat data guru: '+esc(e.code||e.message)+'</p>';return}
  main.innerHTML=`<h1>Akun Guru</h1><div class=alat><input id=gq placeholder="Cari nama / NIP..." value="${esc(FILTER)}"><span class=sp></span><button class=btn2 id=mu>Muat ulang</button><button class=btn id=sm>Aktifkan semua yang belum aktif</button></div><div class=card id=gt></div>`;
  isiTabel();
  // Filter hanya di memori; input tidak dirender ulang sehingga fokus/kursor tetap.
  Q('gq').oninput=e=>{FILTER=e.target.value;clearTimeout(muat.t);muat.t=setTimeout(isiTabel,200)};
  Q('mu').onclick=()=>muat(true);
  Q('sm').onclick=async()=>{const b=rows.filter(r=>!r.d.aktif);if(!b.length)return toast('Semua guru sudah aktif.');if(!await dialogApp(`Aktifkan ${b.length} akun guru?`))return;
   Q('sm').disabled=true;let n=0;
   for(const r of b){try{Object.assign(r.d,await aktifkan(r.ref,r.d));n++}catch(e){toast(galat(e),false);break}}
   toast(n+' akun diaktifkan');Q('sm').disabled=false;isiTabel()};
  Q('gt').onclick=async e=>{const btn=e.target.closest('button[data-id]');if(!btn||btn.disabled)return;const r=rows.find(x=>x.id===btn.dataset.id);if(!r)return;btn.disabled=true;
   try{Object.assign(r.d,await(r.d.aktif?nonaktifkan(r.ref,r.d):aktifkan(r.ref,r.d)));isiTabel()}catch(x){await dialogApp(galat(x),{info:true});btn.disabled=false}}}
 muat()},

/* =====================================================
   AKUN ORANG TUA
   - Admin membuat akun (email sintetis ot<NIS>@ortu.belajar.id, sandi acak tampil sekali) atau memakai email asli orang tua.
   - Orang tua dapat mendaftar sendiri di halaman masuk (NIS + nama anak dicocokkan dengan Data Siswa).
     Yang tidak otomatis cocok masuk daftar "Pendaftaran menunggu" untuk disetujui admin.
   - Reset sandi: email asli -> tautan reset dikirim ke email; akun buatan admin -> kredensial baru dibuat.
   Hemat kuota: daftar kelas, akun, dan pendaftaran di-cache; data siswa hanya dimuat saat dibutuhkan
   (pencocokan pendaftaran, atau per kelas saat "Tampilkan siswa"); setelah aksi tampilan diperbarui lokal.
===================================================== */
async akunOrtu(){
 const kls=(await Memo.get('opts:kelas',()=>opts('@kelas'),15*60*1000)).map(x=>x[0]);let AK=[],PD=[];
 const siswaSemua=()=>Memo.get('siswa:all',()=>DB.list('siswa'),10*60*1000);          // hanya bila ada pendaftaran menunggu
 const siswaK=k=>Memo.get('siswa:k:'+k,()=>siswaKelas(k),10*60*1000);                 // per kelas, sekali per TTL
 const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
 const urut=(a,b)=>String(a.nama).localeCompare(String(b.nama),'id');
 const slip=(jud,nm,k)=>`<div class=card style="margin-top:14px"><h3>${jud}${nm?' '+esc(nm):''} &mdash; catat sekarang</h3><p>Email: <b>${esc(k.email)}</b><br>Sandi: <b>${esc(k.sandi)}</b></p><small>Sandi tidak disimpan dan tidak bisa dilihat lagi.</small><div class=alat><button class=btn2 onclick=print()>Cetak slip</button></div></div>`;
 Q('main').innerHTML=`<h1>Akun Orang Tua</h1>
  <div class=card id=cpd hidden><h3>Pendaftaran menunggu persetujuan</h3><div id=pd></div></div>
  <div class=card><h3>Buat akun baru / hubungkan anak</h3><div class=alat><label>Nama orang tua/wali<input id=nm placeholder="mis. Bapak Ahmad"></label><label>Email asli (opsional)<input id=em type=email placeholder="kosongkan = dibuatkan otomatis"></label><label>Akun<select id=ak><option value="">(Buat akun baru)</option></select></label>${sel('kl','Kelas anak',kls)}<button class=btn2 id=go>Tampilkan siswa</button></div>
   <div id=ls><small>Pilih kelas, centang anak (boleh lebih dari satu), lalu simpan. Untuk menambah anak ke akun yang sudah ada, pilih akunnya pada kolom Akun.</small></div><div id=kr></div></div>
  <div class=card><h3>Daftar akun orang tua</h3><div class=alat><input id=aq placeholder="Cari nama / email / anak..."><button class=btn2 id=mu>Muat ulang</button></div><div id=dp>Memuat...</div></div>`;
 const isiPilihAkun=()=>{const cur=Q('ak').value;
  Q('ak').innerHTML='<option value="">(Buat akun baru)</option>'+AK.map(a=>`<option value="${esc(a.uid)}">${esc(a.nama)} (${esc(a.email)})</option>`).join('');
  if(AK.some(a=>a.uid==cur))Q('ak').value=cur};
 const tampilAkun=()=>{const q=Q('aq').value.toLowerCase();
  Q('dp').innerHTML=tabel(['Nama orang tua','Email login','Anak','Status',''],AK.filter(a=>JSON.stringify([a.nama,a.email,a.anak]).toLowerCase().includes(q)).map(a=>`<tr><td>${esc(a.nama)}${a.daftarMandiri?' <small>(daftar sendiri)</small>':''}</td><td>${esc(a.email)}</td><td>${(a.anak||[]).map(x=>esc(x.nama)+' ('+esc(x.kelas)+')').join(', ')}</td><td${a.aktif===false?' class=low':''}>${a.aktif===false?'Nonaktif':'Aktif'}</td><td><button class=btn2 data-r="${a.uid}">Reset sandi</button> <button class=btn2 data-t="${a.uid}">${a.aktif===false?'Aktifkan':'Nonaktifkan'}</button> <button class="btn2 bahaya" data-h="${a.uid}">Hapus</button></td></tr>`))
  +'<p><small>Reset sandi: akun dengan email asli menerima tautan reset lewat email; akun buatan admin (email otomatis) dibuatkan username dan sandi baru yang tampil sekali.</small></p>'};
 const tampilPD=async()=>{Q('cpd').hidden=!PD.length;if(!PD.length)return;
  let SA=[];try{SA=await siswaSemua()}catch(_){}   // dimuat hanya jika memang ada pendaftaran
  Q('pd').innerHTML=tabel(['Nama orang tua','Email','NIS anak','Nama anak (diisi)','Pencocokan',''],PD.map(p=>{const s=SA.find(x=>String(x.nis)==String(p.nis)),st=!s?'NIS tidak ditemukan':norm(s.nama)==norm(p.namaAnak)?'Cocok ('+s.kelas+')':'Nama berbeda: '+s.nama;
   return`<tr><td>${esc(p.nama)}</td><td>${esc(p.email)}</td><td>${esc(p.nis)}</td><td>${esc(p.namaAnak)}</td><td${s&&norm(s.nama)==norm(p.namaAnak)?'':' class=low'}>${esc(st)}</td><td>${s?`<button class=btn data-s="${p.id}">Setujui</button> `:''}<button class="btn2 bahaya" data-x="${p.id}">Tolak</button></td></tr>`}))};
 // Pemuatan terpusat. AK/PD adalah referensi yang sama dengan cache, jadi perubahan lokal otomatis konsisten.
 const muat=async paksa=>{if(paksa){Memo.del('ortu:akun');Memo.del('ortu:pend')}
  try{[AK,PD]=await Promise.all([
    Memo.get('ortu:akun',async()=>(await fs.collection('users').where('role','==','wali_murid').get()).docs.map(d=>({uid:d.id,...d.data()})).sort(urut),10*60*1000),
    Memo.get('ortu:pend',async()=>{try{return(await fs.collection('pendaftaran').get()).docs.map(d=>({id:d.id,...d.data()}))}catch(_){return[]}},2*60*1000)]);
   isiPilihAkun();tampilAkun();await tampilPD()}
  catch(x){Q('dp').innerHTML='<p>Gagal memuat: '+esc(x.code||x.message)+'</p>'}};
 Q('aq').oninput=tampilAkun;
 Q('mu').onclick=()=>muat(true);
 Q('pd').onclick=async e=>{const s=e.target.dataset.s,x=e.target.dataset.x,p=PD.find(z=>z.id==(s||x));if(!p)return;
  try{if(s){const sw=(await siswaSemua()).find(z=>String(z.nis)==String(p.nis));if(!sw||!await dialogApp(`Setujui ${p.nama} sebagai orang tua ${sw.nama}?`))return;
    const anak=[{nis:String(sw.nis),nama:sw.nama,kelas:sw.kelas}],uid=p.uid||p.id,data={uid,role:'wali_murid',nama:p.nama,email:p.email,aktif:true,foto:'',anak,anakNis:anak.map(a=>a.nis),daftarMandiri:true,dibuat:Date.now()};
    await fs.collection('users').doc(uid).set(data);
    await fs.collection('pendaftaran').doc(p.id).delete();
    AK=AK.filter(a=>a.uid!=uid);AK.push(data);AK.sort(urut);PD.splice(PD.indexOf(p),1);Memo.set('ortu:akun',AK,10*60*1000);Memo.set('ortu:pend',PD,2*60*1000);
    toast('Pendaftaran disetujui')}
   else if(await dialogApp('Tolak dan hapus pendaftaran ini?')){await fs.collection('pendaftaran').doc(p.id).delete();PD.splice(PD.indexOf(p),1);toast('Pendaftaran ditolak')}
   isiPilihAkun();tampilAkun();await tampilPD()}catch(err){toast('Gagal: '+err.message,false)}};
 Q('dp').onclick=async e=>{const t=e.target.dataset.t,h=e.target.dataset.h,r=e.target.dataset.r;
  try{if(t){const a=AK.find(x=>x.uid==t),aktifBaru=a.aktif===false;await fs.collection('users').doc(t).update({aktif:aktifBaru});a.aktif=aktifBaru;toast('Status akun diperbarui');tampilAkun()}
   if(h&&await dialogApp('Hapus akses akun orang tua ini?')){await fs.collection('users').doc(h).delete();AK.splice(AK.findIndex(x=>x.uid==h),1);toast('Akses dihapus');isiPilihAkun();tampilAkun()}
   if(r){const a=AK.find(x=>x.uid==r);
    if(!emailSintetis(a.email)){await auth.sendPasswordResetEmail(a.email);toast('Tautan reset sandi dikirim ke '+a.email)}
    else if(await dialogApp(`Buat username dan sandi baru untuk ${a.nama}? Akun lama tidak dapat dipakai lagi.`)){
     const k=await buatAkunOrtu(a.nama,a.anak||[],{foto:a.foto,hp:a.hp});await fs.collection('users').doc(a.uid).delete();
     AK.splice(AK.findIndex(x=>x.uid==a.uid),1);AK.push(k.data);AK.sort(urut);
     Q('kr').innerHTML=slip('Kredensial baru untuk',a.nama,k);Q('kr').scrollIntoView();toast('Sandi direset');isiPilihAkun();tampilAkun()}}}
  catch(x){toast('Gagal: '+(x.code||x.message),false)}};
 Q('go').onclick=async()=>{Q('go').disabled=true;let sis=[];
  try{sis=await siswaK(Q('kl').value)}catch(x){toast('Gagal memuat siswa: '+(x.code||x.message),false)}Q('go').disabled=false;
  Q('ls').innerHTML=sis.length?`<div class=alat><input id=sq placeholder="Cari nama atau NIS..."><button class=btn id=sv>Simpan</button></div><div class=daftar-centang>${sis.map(s=>`<label class=ck data-cari="${esc(s.nama+' '+s.nis)}"><input type=checkbox value="${esc(s.nis)}">${esc(s.nama)} <small>(${esc(s.nis)})</small></label>`).join('')}</div>`:'Belum ada siswa di kelas ini.';
  if(!sis.length)return;Q('sq').oninput=()=>saring(Q('ls'),Q('sq').value);
  Q('sv').onclick=async()=>{const pil=sis.filter(s=>Q('ls').querySelector(`input[value="${s.nis}"]`).checked).map(s=>({nis:String(s.nis),nama:s.nama,kelas:s.kelas})),uid=Q('ak').value;
   if(!pil.length)return toast('Pilih minimal satu anak.',false);Q('sv').disabled=true;
   try{if(uid){const a=AK.find(x=>x.uid==uid),lamaNis=new Set((a.anak||[]).map(x=>x.nis)),m=new Map((a.anak||[]).map(x=>[x.nis,x]));pil.forEach(x=>m.set(x.nis,x));const anak=[...m.values()];
     if(anak.length==lamaNis.size&&anak.every(x=>lamaNis.has(x.nis))){toast('Anak sudah terhubung ke akun ini.')}   // tanpa perubahan = 0 write
     else{await fs.collection('users').doc(uid).update({anak,anakNis:anak.map(x=>x.nis)});a.anak=anak;a.anakNis=anak.map(x=>x.nis);toast('Anak dihubungkan ke akun');tampilAkun()}}
    else{const nm=Q('nm').value.trim();if(!nm){Q('sv').disabled=false;return toast('Isi nama orang tua/wali.',false)}
     const k=await buatAkunOrtu(nm,pil,{email:Q('em').value});
     AK.push(k.data);AK.sort(urut);
     Q('kr').innerHTML=slip('Akun dibuat','',k);toast('Akun orang tua dibuat');isiPilihAkun();tampilAkun()}
   }catch(x){toast('Gagal: '+(x.code||x.message),false)}Q('sv').disabled=false}};
 muat()},

/* =====================================================
   PENGATURAN APLIKASI
   Tampilan (mode warna, aksen, gaya, huruf, sudut) -> sagu_sekolah/publik (berlaku untuk semua pengguna, termasuk halaman masuk)
   Kendali sistem -> sagu_pengaturan/utama
===================================================== */
async aplikasi(){
 let u=await dokCache('pengaturan','utama');const pub=window.PUBLIK||{},T={...TEMA_DEF,...(pub.tema||{})};
 const opt=(k)=>OPSI_TEMA[k].map(([v,n])=>`<option value="${v}"${T[k]==v?' selected':''}>${n}</option>`).join('');
 const cb=(k,l,def,src)=>`<label class=ck><input type=checkbox name=${k}${(src[k]??def)===true||(src[k]??def)==='true'?' checked':''}>${l}</label>`;
 Q('main').innerHTML=`<h1>Pengaturan Aplikasi</h1>
  <div class=card><h3>Tampilan seluruh aplikasi</h3><form id=ft class=fm>
   <label>Mode warna<select name=mode>${opt('mode')}</select></label>
   <div><b style="font-size:13px">Warna aksen</b><div class=alat style="margin-top:6px">${Object.entries(AKSEN).map(([k,a])=>`<label class=ck style="cursor:pointer"><input type=radio name=aksen value=${k}${T.aksen==k?' checked':''}><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${a[1]}"></span>${a[0]}</label>`).join('')}</div></div>
   <label>Gaya tampilan<select name=gaya>${opt('gaya')}</select></label>
   <label>Ukuran huruf<select name=huruf>${opt('huruf')}</select></label>
   <label>Bentuk sudut<select name=sudut>${opt('sudut')}</select></label>
   <small>Perubahan langsung dipratinjau di layar ini dan baru berlaku untuk semua pengguna setelah <b>Simpan</b>. Pengguna tetap dapat memakai tombol Mode gelap/terang pribadi di bilah atas.</small>
   <div class=alat><button class=btn>Simpan tampilan</button><button type=button class=btn2 id=rt>Kembalikan bawaan</button></div></form></div>
  <div class=card><h3>Kendali sistem</h3><form id=fk class=fm>
   ${cb('daftarOrtu','Izinkan orang tua mendaftar sendiri di halaman masuk (NIS + nama anak dicocokkan dengan Data Siswa)',false,pub)}
   ${cb('guruKktp','Izinkan guru mengatur KKTP dan bobot nilai per tingkat',true,u)}
   ${cb('kunciNilai','Kunci input nilai (guru tidak dapat menyimpan nilai)',false,u)}
   ${cb('kunciPresensi','Kunci input presensi',false,u)}
   <label>Batas mapel belum tuntas untuk Tidak Naik / Tidak Lulus (Leger Nilai)<input type=number name=batasBelumTuntas min=1 max=20 value="${esc(u.batasBelumTuntas||3)}"></label>
   <small>Tahun ajaran, semester, batas kehadiran, dan batas poin pelanggaran diatur di Pengaturan &gt; Profil Sekolah (bagian 4).</small>
   <div class=alat><button class=btn>Simpan kendali</button></div></form></div>`;
 const ambilT=()=>Object.fromEntries(['mode','aksen','gaya','huruf','sudut'].map(k=>[k,(new FormData(Q('ft'))).get(k)]));
 Q('ft').onchange=()=>terapkanTema(ambilT());
 Q('rt').onclick=()=>{terapkanTema(TEMA_DEF);Q('ft').querySelectorAll('select').forEach(s=>s.value=TEMA_DEF[s.name]);Q('ft').querySelector(`[name=aksen][value=${TEMA_DEF.aksen}]`).checked=true};
 Q('ft').onsubmit=async e=>{e.preventDefault();const t=ambilT(),bt=e.target.querySelector('.btn');bt.disabled=true;
  try{const sekarang={...TEMA_DEF,...((window.PUBLIK||{}).tema||{})};
   if(!Object.keys(beda(sekarang,t)).length){terapkanTema(t);toast('Tidak ada perubahan tampilan')}   // 0 write
   else{await fs.collection('sekolah').doc('publik').set({tema:t,diperbarui:Date.now()},{merge:true});window.PUBLIK={...(window.PUBLIK||{}),tema:t};Memo.patch(kunciDok('sekolah','publik'),{tema:t});LS.set('tema_app',JSON.stringify(t));LS.del('tema');terapkanTema(t);toast('Tampilan disimpan untuk semua pengguna')}}
  catch(x){toast('Gagal menyimpan: '+x.message,false)}bt.disabled=false};
 Q('fk').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),on=k=>f.get(k)=='on',bt=e.target.querySelector('.btn');bt.disabled=true;
  const bol=(v,def)=>(v??def)===true||(v??def)==='true';
  try{const pubNow=window.PUBLIK||{},daftar=on('daftarOrtu'),d={guruKktp:on('guruKktp'),kunciNilai:on('kunciNilai'),kunciPresensi:on('kunciPresensi'),batasBelumTuntas:+f.get('batasBelumTuntas')||3};
   let tulis=0;
   // Dokumen publik: hanya ditulis bila daftarOrtu berubah.
   if(bol(pubNow.daftarOrtu,false)!==daftar){await fs.collection('sekolah').doc('publik').set({daftarOrtu:daftar,diperbarui:Date.now()},{merge:true});window.PUBLIK={...pubNow,daftarOrtu:daftar};Memo.patch(kunciDok('sekolah','publik'),{daftarOrtu:daftar});tulis++}
   // Dokumen utama: hanya field yang berubah.
   const lama={guruKktp:bol(u.guruKktp,true),kunciNilai:bol(u.kunciNilai,false),kunciPresensi:bol(u.kunciPresensi,false),batasBelumTuntas:+(u.batasBelumTuntas||3)},df=beda(lama,d);
   if(Object.keys(df).length){await fs.collection('pengaturan').doc('utama').set(df,{merge:true});Memo.patch(kunciDok('pengaturan','utama'),df);u={...u,...df};tulis++}
   AKTIF.ctl={...(AKTIF.ctl||{}),...d};
   toast(tulis?'Kendali sistem disimpan':'Tidak ada perubahan kendali')}
  catch(x){toast('Gagal menyimpan: '+x.message,false)}bt.disabled=false}},

/* ---------- Permintaan Koreksi Data Siswa ---------- */
async permintaanKoreksi(){
 if(!ADM())throw Error('Halaman ini hanya untuk admin sekolah.');
 if(!window.SiswaUmum)throw Error('SiswaUmum belum dimuat.');
 const escK=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const muat=async(paksa)=>{Q('main').innerHTML='<h1>Permintaan Koreksi</h1><p>Memuat permintaan...</p>';
  // Cache 3 menit; setujui/tolak (update ke koreksi) otomatis membuatnya kedaluwarsa, tombol Muat ulang memaksa baca baru.
  const rows=await Memo.ambilTTL('koreksi:semua',3*6e4,async()=>(await fs.collection('koreksi').orderBy('dibuat','desc').get()).docs.map(d=>({id:d.id,...d.data()})),paksa===true,{deps:['koreksi']});
  const tunggu=rows.filter(x=>x.status==='menunggu');
  Q('main').innerHTML=`<h1>Permintaan Koreksi Data Siswa</h1><p>Periksa data dan alasan sebelum menyetujui. Perubahan baru diterapkan setelah admin menyetujui.</p>
   <div class="card"><b>${tunggu.length}</b> permintaan menunggu</div><div id="list-koreksi">${rows.length?rows.map(x=>`<article class="card" style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><b>${escK(x.field==='nis'?'NIS':x.field==='kelas'?'Kelas':'No. KK')} · NIS ${escK(x.nis)}</b><span class="badge">${escK(x.status||'')}</span></div>
   <p>${escK(x.nilaiLama||'-')} → <b>${escK(x.nilaiBaru||'-')}</b></p><p>Alasan: ${escK(x.alasan||'-')}</p><small>Pemohon: ${escK(x.oleh||'-')} · Peran: ${escK(x.peran||'-')}</small>
   ${x.catatanAdmin?`<p>Catatan admin: ${escK(x.catatanAdmin)}</p>`:''}${x.status==='menunggu'?`<div class="alat"><button class="btn" data-setuju="${escK(x.id)}">Setujui</button><button class="btn2" data-tolak="${escK(x.id)}">Tolak</button></div>`:''}</article>`).join(''):'<div class="card">Belum ada permintaan koreksi.</div>'}</div><div class="alat"><button class="btn2" id="muat-koreksi">Muat ulang</button></div>`;
  Q('muat-koreksi').onclick=()=>muat(true);
  document.querySelectorAll('[data-setuju]').forEach(b=>b.onclick=async()=>{const id=b.dataset.setuju,x=rows.find(a=>a.id===id);if(!x)return;
   const catatan=await SAKTIUI.prompt('Catatan admin untuk pemohon (opsional):',{judul:'Catatan persetujuan',nilai:'Disetujui admin',ok:'Simpan'});if(catatan===null)return;
   try{b.disabled=true;
    if(x.field==='nis'){
      const h=await SiswaUmum.gantiNis(x.nis,x.nilaiBaru);if(h.dibatalkan){b.disabled=false;return;}if(h.sudah)toast('NIS sudah pernah dipindahkan; permintaan ditandai selesai.');
    }else{
      const ix=await SiswaUmum.muatIndeks(),snap=await fs.collection('siswa').doc(String(x.nis)).get();if(!snap.exists)throw Error('Data siswa tidak ditemukan.');const d=snap.data()||{};
      const mentah={nis:x.nis,nama:d.nama,kelas:x.field==='kelas'?x.nilaiBaru:d.kelas,jk:d.jk,agama:d.agama,hp:d.hp,nokk:x.field==='nokk'?x.nilaiBaru:d.nokk};
      const h=SiswaUmum.terapkan(ix,mentah);if(h.status==='galat')throw Error(h.galat);if(h.tulis)await SiswaUmum.simpan([h.tulis]);
    }
    await fs.collection('koreksi').doc(id).update({status:'disetujui',catatanAdmin:String(catatan||'').trim(),diprosesPada:firebase.firestore.FieldValue.serverTimestamp(),diprosesOleh:ME.uid});toast('Permintaan disetujui.');await muat();
   }catch(e){toast('Gagal menyetujui: '+e.message,false);b.disabled=false;}
  });
  document.querySelectorAll('[data-tolak]').forEach(b=>b.onclick=async()=>{const id=b.dataset.tolak,catatan=await SAKTIUI.prompt('Catatan alasan penolakan:',{judul:'Alasan penolakan',ok:'Simpan'});if(catatan===null)return;if(String(catatan).trim().length<3){toast('Catatan penolakan minimal 3 karakter.',false);return;}b.disabled=true;try{await fs.collection('koreksi').doc(id).update({status:'ditolak',catatanAdmin:String(catatan).trim(),diprosesPada:firebase.firestore.FieldValue.serverTimestamp(),diprosesOleh:ME.uid});toast('Permintaan ditolak.');await muat()}catch(e){toast('Gagal menolak: '+e.message,false);b.disabled=false}});
 };
 await muat();
},

/* ---------- Pemeliharaan Data ----------
   Alat ini sengaja membaca banyak dokumen. Sekarang ada konfirmasi sebelum berjalan agar tidak terpicu tanpa sengaja. */
pemeliharaan(){
 Q('main').innerHTML=`<h1>Pemeliharaan Data</h1>
  <div class=card><h3>Sinkronisasi perubahan profil mandiri</h3><p>Memproses antrean perubahan nama guru dan siswa agar salinan pada wali kelas, catatan akademik, serta akun orang tua ikut diperbarui. Catatan lama tetap mempertahankan snapshot kelasnya.</p><div class=alat><button class=btn id=m6>Proses maksimal 50 perubahan</button></div><pre id=h6 style="white-space:pre-wrap"></pre></div>
  <div class=card><h3>Lengkapi NIS pada data lama</h3><p>Presensi, nilai, catatan, pelanggaran, remedial, dan pengayaan lama yang belum memuat NIS dicocokkan dengan Data Siswa (kelas + nama). Hanya yang cocok tepat satu siswa yang diisi.</p><small>Membaca seluruh dokumen enam koleksi tersebut. Jalankan seperlunya (biasanya sekali).</small><div class=alat><button class=btn id=m1>Jalankan</button></div><pre id=h1 style="white-space:pre-wrap"></pre></div>
  <div class=card><h3>Sinkronkan kelas &amp; hak akses guru</h3><p>Membuat data kelas dari Data Siswa yang belum tercatat dan menyalin penugasan/wali kelas/wali siswa ke hak akses akun guru.</p><div class=alat><button class=btn id=m2>Jalankan</button></div><pre id=h2 style="white-space:pre-wrap"></pre></div>
  <div class=card><h3>Tandai periode pada data lama (hemat kuota baca)</h3><p>Data akademik lama yang belum bertanda tahun pelajaran/semester diberi tanda periode yang sedang <b>aktif</b> (<span id=pa></span>), sama persis dengan cara aplikasi memperlakukannya selama ini. Setelah semua dokumen bertanda, aplikasi hanya membaca data periode yang dipilih, bukan semua tahun: kuota baca tidak lagi naik tiap tahun. Berlaku untuk presensi, nilai, pelanggaran, catatan, remedial, pengayaan, pesan, materi, TP, dan evaluasi.</p><small><b>Wajib:</b> unduh cadangan (kartu di bawah) paling lama 1 jam sebelumnya. Proses membaca seluruh dokumen tiga kali (periksa, tandai, verifikasi); jalankan sekali saja. Hanya dokumen tanpa <i>ta</i> yang ditulis; dokumen bertanda tidak disentuh. Filter baru menyala jika verifikasi menunjukkan tidak ada dokumen tersisa.</small><div class=alat><button class=btn2 id=m4a>Periksa saja (hanya baca)</button><button class=btn id=m4b>Tandai &amp; aktifkan filter periode</button><button class=btn2 id=m4c>Matikan filter (kembali seperti semula)</button></div><div id=st4><small></small></div><pre id=h4 style="white-space:pre-wrap"></pre></div>
  <div class=card><h3>Periksa &amp; selaraskan relasi (ID kelas &amp; mapel)</h3><p>Melengkapi <b>kelasId</b> dan <b>mapelId</b> pada catatan lama (presensi, nilai, jurnal, jadwal, penugasan, materi, TP, KKTP, siswa, dll.) berdasarkan nama yang cocok tepat dengan Data Master, dan menyamakan nama mapel pada catatan dengan nama master berdasarkan ID. Nama yang tidak ada di master dilaporkan, <b>tidak diubah otomatis</b>. Catatan lama, nilai, dan kelas historis tidak diubah.</p><small><b>Wajib:</b> cadangan diunduh paling lama 1 jam sebelumnya. Membaca seluruh dokumen koleksi terkait. Hanya field ID (dan nama mapel yang tidak sama dengan master) yang ditulis. Aman dijalankan ulang.</small><div class=alat><button class=btn2 id=m5a>Periksa saja (hanya baca)</button><button class=btn id=m5b>Lengkapi ID &amp; selaraskan</button><button class=btn2 id=m5c>Lanjutkan sinkronisasi tertunda</button></div><div id=st5><small></small></div><pre id=h5 style="white-space:pre-wrap"></pre></div>
  <div class=card><h3>Unduh cadangan data</h3><p>Mengunduh seluruh data sekolah (siswa, kelas, mapel, jadwal, penugasan, nilai, presensi, jurnal, pesan, dll.) sebagai satu berkas JSON. Data guru yang berisi sandi awal tidak disertakan.</p><small>Membaca seluruh dokumen pada semua koleksi tersebut.</small><div class=alat><button class=btn id=m3>Unduh cadangan</button></div><pre id=h3 style="white-space:pre-wrap"></pre></div>`;
 PenandaPeriode.pasang();Relasi.pasang();
 Q('m6').onclick=async()=>{Q('m6').disabled=true;Q('h6').textContent='Memproses antrian...';try{const h=await Sinkron.prosesAntrianProfil();Q('h6').textContent=`Berhasil: ${h.diproses} dari ${h.dibaca} perubahan.
Gagal: ${h.gagal.length}${h.gagal.length?'\n'+h.gagal.join('\n'):''}`;}catch(e){Q('h6').textContent='Gagal: '+e.message}Q('m6').disabled=false};
 Q('m1').onclick=async()=>{if(!await dialogApp('Proses ini membaca seluruh dokumen presensi, nilai, catatan, pelanggaran, remedial, dan pengayaan. Lanjutkan?'))return;
  Q('m1').disabled=true;Q('h1').textContent='Memproses...';
  try{const sis=await DB.list('siswa'),pet=new Map();Memo.set('siswa:all',sis,10*60*1000);   // hasil baca segar disimpan untuk halaman lain
   sis.forEach(s=>{const k=kunciKelas(s.kelas)+'|'+String(s.nama).trim().toLowerCase();pet.set(k,pet.has(k)?null:s)});
   let isi=0,ambigu=0,tak=0;const L=[];
   for(const c of['presensi','nilai','catatan','pelanggaran','remedial','pengayaan']){
    Q('h1').textContent='Memproses '+c+'...';
    const q=await fs.collection(c).get();let b=fs.batch(),o=0,n=0;
    for(const d of q.docs){const x=d.data();if(x.nis)continue;const s=pet.get(kunciKelas(x.kelas)+'|'+String(x.nama||'').trim().toLowerCase());
     if(s===undefined){tak++;continue}if(s===null){ambigu++;continue}
     b.update(d.ref,{nis:String(s.nis)});n++;isi++;if(++o==400){await b.commit();b=fs.batch();o=0}}
    if(o)await b.commit();L.push(c+': '+n+' diisi')}
   Q('h1').textContent=L.join('\n')+`\nTotal diisi ${isi}; nama kembar (dilewati) ${ambigu}; tidak cocok dengan Data Siswa ${tak}.`}
  catch(e){Q('h1').textContent='Gagal: '+e.message}Q('m1').disabled=false};
 Q('m2').onclick=async()=>{Q('m2').disabled=true;
  try{const a=await sinkronKelas(),b=await syncAkses();Memo.del('opts:kelas');Q('h2').textContent=`${a} kelas baru dibuat; hak akses ${b} guru diperbarui.`}   // daftar kelas berubah -> cache dibuang
  catch(e){Q('h2').textContent='Gagal: '+e.message}Q('m2').disabled=false};
 Q('m3').onclick=async()=>{if(!await dialogApp('Cadangan membaca seluruh data sekolah dan dapat memakan banyak kuota baca. Lanjutkan?'))return;
  Q('m3').disabled=true;Q('h3').textContent='Membaca data...';
  const KOL=['sekolah','pengaturan','kelas','mapel','siswa','kktp','penugasan','jadwal','kalender','materi','tp','jurnal','presensi','nilai','catatan','pelanggaran','remedial','pengayaan','rapor','rchk','pesan','surat','surat_siswa','evaluasi','piket','jadwal_draf'],out={dibuat:new Date().toISOString(),ta:TA(),sem:SEM()};
  try{for(const c of KOL){Q('h3').textContent='Membaca '+c+'...';out[c]=(await fs.collection(c).get()).docs.map(d=>({id:d.id,...d.data()}))}
   const url=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='cadangan-sekolah-'+hariIni()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);LS.set('cadangan_terakhir',String(Date.now()));
   Q('h3').textContent='Cadangan diunduh ('+KOL.length+' koleksi).'}
  catch(e){Q('h3').textContent='Gagal: '+e.message}Q('m3').disabled=false}}
};