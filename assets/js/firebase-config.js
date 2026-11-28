/* =====================================================
   KONFIGURASI FIREBASE + LAPISAN DATA (DB)
   Satu-satunya tempat konfigurasi Firebase. Semua halaman memuat file ini SATU kali.
   Proyek dipakai bersama aplikasi lain: semua koleksi diberi awalan "sagu_" di Firestore
   (awalan hanya nama teknis di database, tidak tampil di layar).
===================================================== */
const CFG={apiKey:"AIzaSyDKtAkT6G7wkPqEeoEfDUh4oWW6DXpgC_U",authDomain:"my-aplikasi-pembelajaran.firebaseapp.com",projectId:"my-aplikasi-pembelajaran",storageBucket:"my-aplikasi-pembelajaran.firebasestorage.app",messagingSenderId:"81140168625",appId:"1:81140168625:web:7d4040f73f6d021d032f90"};
firebase.initializeApp(CFG);
// ROOT = alamat induk aplikasi (mutlak). Dihitung dari lokasi berkas ini, jadi halaman tidak perlu mendefinisikan ROOT sendiri.
const ROOT=new URL('../../',document.currentScript.src).href;
const auth=firebase.auth(),_fs=firebase.firestore();
const NS='sagu_',fs={collection:c=>_fs.collection(NS+c),batch:()=>_fs.batch()};

/* =====================================================
   RELASI ID (Single Source of Truth)
   Master punya identitas tetap = ID dokumennya: kelasId (sagu_kelas), mapelId (sagu_mapel), siswa = NIS (id dokumen siswa),
   guru = guruId (uid akun). Setiap catatan yang membawa nama kelas/mapel otomatis diberi kelasId/mapelId SAAT DITULIS
   (kait penulisan di bawah, jadi berlaku untuk semua halaman, termasuk batch). Nama pada catatan tetap disimpan sebagai
   salinan tampilan, dan disinkronkan oleh Sinkron (ADMIN/js/sinkron.js) bila nama master berubah.
   Nama kembar pada master => ID tidak dibubuhkan (ambigu), dan dilaporkan oleh Pemeliharaan > Periksa relasi.
===================================================== */
const REL_KOL=new Set(['presensi','nilai','jurnal','pelanggaran','catatan','remedial','pengayaan','materi','tp','evaluasi','jadwal','jadwal_draf','penugasan','kktp','siswa']);
const Rel={
 K:new Map(),M:new Map(),
 nk:k=>String(k??'').replace(/\s+/g,' ').trim().toUpperCase().replace(/[.\-_\s]+/g,''),
 nm:m=>String(m??'').replace(/\s+/g,' ').trim().toLowerCase(),
 // Muat peta nama -> ID dari master (cache pusat; 2 koleksi kecil, 10 menit).
 async muat(){
  const [kl,mp]=await Promise.all([DB.list('kelas',{all:true}),DB.list('mapel',{all:true})]);
  const K=new Map(),M=new Map(),isi=(m,k,id)=>{if(!k)return;m.set(k,m.has(k)&&m.get(k)!==id?'':id)};   // '' = nama kembar (ambigu)
  kl.forEach(x=>isi(K,Rel.nk(x.nama||String(x.id).replace(/_/g,' ')),x.id));
  mp.forEach(x=>isi(M,Rel.nm(x.nama),x.id));
  Rel.K=K;Rel.M=M;return Rel},
 // Muat ulang peta setelah master kelas/mapel berubah (tidak menunggu halaman berikutnya).
 refresh(){if(typeof ME!='undefined'&&ME&&ME.role!='wali_murid')Rel.muat().catch(()=>{})},
 kelasId:n=>Rel.K.get(Rel.nk(n))||'',
 mapelId:n=>Rel.M.get(Rel.nm(n))||'',
 // Nama master terkini berdasarkan ID (dari cache; null bila belum dimuat/tidak ada).
 nama(jenis,id){const e=Memo.entri(DB.kunci(jenis=='kelas'?'kelas':'mapel',{all:true}));const r=e&&e.v.find(x=>x.id===id);return r?(r.nama||String(r.id).replace(/_/g,' ')):null},
 // Tambahkan kelasId/mapelId pada data yang akan ditulis (salinan; objek pemanggil tidak diubah).
 cap(col,d){
  if(!REL_KOL.has(col)||!d||typeof d!='object'||Array.isArray(d))return d;
  let o=d;
  if(typeof d.kelas=='string'&&d.kelas){const id=Rel.kelasId(d.kelas);if(id&&d.kelasId!==id)o={...o,kelasId:id}}
  if(col!='siswa'&&typeof d.mapel=='string'&&d.mapel){const id=Rel.mapelId(d.mapel);if(id&&d.mapelId!==id)o={...o,mapelId:id}}
  return o}
};

/* KAIT PENULISAN (satu tempat): setiap set/update/delete/add/batch.commit ke koleksi sagu_* otomatis
   menandai cache koleksi itu kedaluwarsa (Memo.tandai, lihat cache.js). Jadi tidak ada penulisan yang
   luput dari invalidasi cache, di halaman mana pun dan oleh kode apa pun. */
(function pasangKait(){
 const proto=o=>Object.getPrototypeOf(o),dp=proto(_fs.collection(NS+'_').doc('_')),cp=proto(_fs.collection(NS+'_')),bp=proto(_fs.batch());
 const nm=id=>typeof id=='string'&&id.startsWith(NS)?id.slice(NS.length):null,kolDok=r=>{try{return nm(r.parent.id)}catch(_){return null}};
 const ikut=(p,c)=>{if(!c)return p;const t=()=>{Memo.tandai(c);if(c=='kelas'||c=='mapel')Rel.refresh()};return p.then(r=>{t();return r},e=>{t();throw e})};
 ['set','update','delete'].forEach(m=>{const asli=dp[m];dp[m]=function(...a){const c=kolDok(this);if(m!='delete'&&c)a[0]=Rel.cap(c,a[0]);return ikut(asli.apply(this,a),c)}});
 {const asli=cp.add;cp.add=function(...a){const c=nm(this.id);if(c)a[0]=Rel.cap(c,a[0]);return ikut(asli.apply(this,a),c)}}
 ['set','update','delete'].forEach(m=>{const asli=bp[m];bp[m]=function(ref,...a){const c=kolDok(ref);if(c){(this._kol||(this._kol=new Set())).add(c);if(m!='delete')a[0]=Rel.cap(c,a[0])}return asli.call(this,ref,...a)}});
 {const asli=bp.commit;bp.commit=function(...a){const s=this._kol;this._kol=null;const p=asli.apply(this,a);const t=()=>s.forEach(c=>{Memo.tandai(c);if(c=='kelas'||c=='mapel')Rel.refresh()});return s&&s.size?p.then(r=>{t();return r},e=>{t();throw e}):p}}
})();

let ME=null; // {uid,nama,role,foto,kelas:[],mapel:[],pairs:["kelas|mapel"],waliKelas:[],binaan:[{nis,nama,kelas}],kelasAll:[]}
const ADM=()=>ME.role=='admin_sekolah';

// Cakupan data pada halaman tertentu: 'own' (data sendiri), 'wali' (seluruh kelas yang diwalikan),
// 'binaan' (siswa binaan wali siswa), 'anak' (anak dari akun Wali Murid). Halaman Wali Kelas / Wali Siswa mengubahnya sebelum memuat data.
let SCOPE='own';

// Penyimpanan lokal yang aman (mode privat Safari bisa melempar galat).
const LS={get:k=>{try{return localStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}},del:k=>{try{localStorage.removeItem(k)}catch(_){}}};

// Periode aktif: default dari tanggal (Jul-Des = Ganjil, Jan-Jun = Genap); Admin bisa menimpanya di Pengaturan Aplikasi.
function periodeDefault(){const d=new Date(),y=d.getFullYear();return d.getMonth()>=6?{ta:y+'/'+(y+1),sem:'Ganjil'}:{ta:(y-1)+'/'+y,sem:'Genap'}}
let AKTIF=periodeDefault();
// Profil sekolah (nama aplikasi = nama sekolah). Disimpan di cache agar halaman masuk langsung menampilkan nama.
let SEKOLAH=(()=>{try{return JSON.parse(LS.get('sekolah'))||{}}catch(_){return{}}})();
const NAMA_APP=()=>SEKOLAH.nama||'Aplikasi Sekolah';

// Jenis data: master (siswa/kelas/mapel), open (semua pengguna aktif lihat), adm (khusus admin),
// assign (penugasan), users (akun), log (aktivitas); selain itu "data" milik guru yang menginput.
const SC={siswa:'master',kelas:'master',mapel:'master',kalender:'open',jadwal:'open',sekolah:'open',pengaturan:'open',kktp:'open',surat:'adm',surat_siswa:'adm',guru:'adm',penugasan:'assign',users:'users',aktivitas:'log'};
// Data perencanaan guru (materi, TP) tidak terikat pasangan kelas|mapel; cukup milik guru yang menginput.
const BEBAS=['materi','tp'];
// Kolom yang dipakai sebagai ID dokumen (mencegah data ganda, selaras dengan impor Excel).
const IDFROM={siswa:'nis'};
/* Dokumen tunggal (sekolah/profil, pengaturan/utama, sekolah/publik, setup/done) dibaca lewat cache (10 menit).
   Mode bawaan: bila dokumen belum ada, dipakai dokumen pertama koleksi (data lama ber-ID acak).
   Mode ketat (o.strict, otomatis untuk sekolah/publik dan setup/*): hanya dokumen itu sendiri.
   Mengembalikan data, atau null bila tidak ada. o.paksa = abaikan cache. */
const kunciDok=(c,d,strict)=>'d:'+c+'/'+d+((strict||(c=='sekolah'&&d=='publik')||c=='setup')?'!':'');
function getDok(col,id,o={}){
 const strict=o.strict||(col=='sekolah'&&id=='publik')||col=='setup';
 return Memo.ambilTTL(kunciDok(col,id,strict),10*6e4,async()=>{const r=fs.collection(col),s=await r.doc(id).get();
  if(s.exists)return s.data();if(strict)return null;
  const a=await r.limit(1).get();return a.empty?null:a.docs[0].data()},!!o.paksa,{deps:[col]})}

/* FILTER PERIODE DI SERVER. Data akademik dulu dibaca SEMUA tahun lalu disaring di browser (inPeriode), jadi biaya baca
   naik terus tiap tahun. Setelah admin menjalankan Pemeliharaan > "Tandai periode pada data lama", setiap dokumen punya
   ta + sem dan kueri langsung dibatasi ke periode terpilih (where ta == ... AND sem == ..., hanya kesamaan => tanpa indeks gabungan).
   Aktif HANYA bila pengaturan/utama.periodeTerTag === true. Daftar ini hanya koleksi yang semua jalur tulisnya terbukti
   menyertakan ta+sem (jurnal dan piket ditulis admin tanpa ta, jadi sengaja tidak termasuk). */
const PERIODE_SERVER=['presensi','nilai','pelanggaran','catatan','remedial','pengayaan','pesan','materi','tp','evaluasi'];
const periodeServerAktif=c=>PERIODE_SERVER.includes(c)&&!!(AKTIF.ctl&&AKTIF.ctl.periodeTerTag===true);

const DB={
 kind:c=>SC[c]||'data',
 // Data akademik terikat tahun pelajaran + semester. Data lama tanpa "ta" dianggap milik periode aktif.
 inPeriode:x=>x.ta?(x.ta==TA()&&x.sem==SEM()):(TA()==AKTIF.ta&&SEM()==AKTIF.sem),
 canAdd(c,x){if(x.ro)return false;if(x.acc)return ADM();if(x.mon)return false;const k=DB.kind(c);if(k=='users'||k=='log')return false;return k=='data'?!ADM():ADM()},
 can(c,d){const k=DB.kind(c);if(k=='log')return false;if(k=='users')return ADM()||d.uid==ME.uid;if(ADM())return true;return k=='data'&&d.guruId==ME.uid},
 // Pemeriksaan sisi aplikasi (rules Firestore memeriksa ulang di server).
 // Mapel kokurikuler dibuat Susun Jadwal dengan nama "Kokurikuler <mapel>" dan diajar guru mapel yang sama,
 // jadi dicocokkan dengan penugasan lewat nama mapel aslinya (tanpa awalan "Kokurikuler").
 chk(c,d){if(ADM()||DB.kind(c)!='data'||BEBAS.includes(c))return;
  const mp=String(d.mapel||'').replace(/^Kokurikuler\s+/i,'');
  const ok=d.mapel?ME.pairs.includes(d.kelas+'|'+mp):(ME.kelasAll.includes(d.kelas)||ME.binaan.some(b=>b.nis==String(d.nis||'')));
  if(!ok)throw Error('Hanya boleh mengisi kelas dan mapel yang ditugaskan kepada Anda (diperiksa: '+d.kelas+' | '+mp+'; daftar penugasan Anda: '+(ME.pairs||[]).length+' pasangan)')},
 log(){}, // pencatatan aktivitas guru dihentikan (menu Aktivitas Guru dihapus)

 /* ---------- CACHE DAFTAR (satu pintu untuk semua pembacaan koleksi) ----------
    Kunci cache = koleksi + pengguna + cakupan (SCOPE) + periode (untuk data akademik), sehingga halaman
    Wali Kelas / Wali Siswa / Guru tidak saling mencampur isi. Masa berlaku menurut sifat data. */
 kunci(c,o={}){const adm=ADM(),k=DB.kind(c);
  return['list',c,adm?'adm':'u',SCOPE,(k=='data')?TA()+'|'+SEM():'',(!adm&&o.all)?'all':'',periodeServerAktif(c)?'srv':'',(adm&&o.kelas&&k=='data')?'k:'+o.kelas:''].join('|')},
 ttl(c){const k=DB.kind(c),m=6e4;
  if(k=='master'||k=='open')return 10*m;      // jarang berubah
  if(k=='assign'||k=='users'||k=='adm')return 5*m;
  return ADM()?3*m:SCOPE=='own'?5*m:1.5*m},   // data input guru; cakupan lintas-guru lebih pendek agar tetap akurat
 // Isi daftar (hasil di-cache). o.kelas = (admin) hanya satu kelas, untuk koleksi data (nilai, presensi, catatan...); o.all = baca master lengkap; o.paksa = abaikan cache; o.raw = pakai larik asli cache (untuk penambalan lokal).
 async list(c,o={}){const k=DB.kind(c),adm=ADM();
  if(k=='log')return[];
  if(k=='users'&&!adm)return[{uid:ME.uid,id:ME.uid,nama:ME.nama,email:ME.email,nip:ME.nip,hp:ME.hp,foto:ME.foto}];
  const r=await Memo.ambilTTL(DB.kunci(c,o),DB.ttl(c),()=>DB._baca(c,o),!!o.paksa,{deps:[c]});
  return o.raw?r:r.map(x=>({...x}))},       // salinan dangkal: halaman boleh mengubah baris tanpa merusak cache
 // Pembacaan sebenarnya ke Firestore (hanya dipanggil bila cache kosong/kedaluwarsa).
 async _baca(c,o={}){const k=DB.kind(c),col=fs.collection(c),adm=ADM();let q;
  if(adm)q=c=='users'?[col.where('role','==','guru')]:(o.kelas&&k=='data'?[col.where('kelas','==',o.kelas)]:[col]);   // o.kelas: admin membaca satu kelas saja
  // JADWAL untuk guru/orang tua: hanya baris miliknya (guruId), kelas yang diwalikan, dan kelas anaknya. Dulu SELURUH jadwal
  // sekolah (ratusan dokumen) dibaca setiap kali halaman dibuka. Halaman yang memang butuh semuanya memakai {all:true}.
  else if(c=='jadwal'&&!o.all)q=[col.where('guruId','==',ME.uid),...[...new Set([...ME.waliKelas,...ME.anak.map(a=>a.kelas)].filter(Boolean))].map(v=>col.where('kelas','==',v))];
  else if(k=='open')q=[col];
  else if(k=='master')q=c=='siswa'?[...ME.kelasAll.map(v=>col.where('kelas','==',v)),...ME.binaan.map(b=>col.where('nis','==',b.nis)),...ME.anak.map(b=>col.where('nis','==',b.nis))]:[col];
  else if(k=='assign')q=[col.where('guruId','==',ME.uid)];
  else if(k=='data')q=SCOPE=='wali'?ME.waliKelas.map(v=>col.where('kelas','==',v)):SCOPE=='binaan'?ME.binaan.map(b=>col.where('nis','==',b.nis)):SCOPE=='anak'?ME.anak.map(b=>col.where('nis','==',b.nis)):[col.where('guruId','==',ME.uid)];
  else q=[];
  if(k=='data'&&periodeServerAktif(c))q=q.map(x=>x.where('ta','==',TA()).where('sem','==',SEM()));   // hanya periode terpilih (lihat PERIODE_SERVER)
  // Satu kueri per nilai (bukan "in") agar tidak terbentur batas 10 nilai dan cocok dengan Security Rules.
  const out={};for(const x of q)(await x.get()).docs.forEach(d=>out[d.id]={...(c=='users'?{uid:d.id}:{}),id:d.id,...d.data()});
  let r=Object.values(out);
  if(!adm&&!o.all){
   if(c=='kelas')r=r.filter(x=>ME.kelasAll.includes(x.nama));
   if(c=='mapel')r=r.filter(x=>ME.mapel.includes(x.nama));
   if(c=='penugasan')r=r.filter(x=>(!x.ta||x.ta==AKTIF.ta)&&x.jenis!='wali_siswa')}
  if(k=='data')r=r.filter(DB.inPeriode);
  return r},

 /* ---------- TULIS: cache ikut diperbarui lokal (tanpa membaca ulang koleksi) ---------- */
 async add(c,d,id){if(!DB.canAdd(c,{}))throw Error('Peran Anda tidak boleh menambah data ini');DB.chk(c,d);
  const k=DB.kind(c),s=k=='data'?{guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM()}:c=='penugasan'?{ta:AKTIF.ta}:{};
  if(typeof Sinkron!='undefined')await Sinkron.sebelumTambah(c,d);
  const doc=Rel.cap(c,{...d,...s,dibuat:Date.now()}),segar=Memo.daftarSegar(c);let rid=id;
  if(id)await fs.collection(c).doc(id).set(doc,{merge:true});else rid=(await fs.collection(c).add(doc)).id;
  // Tambal hanya daftar cakupan saat ini yang sinkron sebelum penulisan; daftar lain dibiarkan kedaluwarsa (dibaca ulang bila perlu).
  const kini=Memo.entri(DB.kunci(c));
  if(kini&&segar.includes(kini))Memo.tambal([kini],a=>{const i=a.findIndex(x=>x.id===rid);i>=0?Object.assign(a[i],doc):a.push({id:rid,...doc})});
  DB.log('menambah',c)},
 async update(c,id,d){
  const lama=Memo.cariBaris(c,id),r=fs.collection(c).doc(id);
  const asal={...(lama||(await r.get()).data()||{})};   // salinan: baris cache akan ditambal di bawah, sedangkan nilai LAMA masih dibutuhkan (deteksi ganti nama)          // baris dari cache bila ada: hemat 1 read per ubah
  if(!DB.can(c,{...asal,uid:asal.uid||id}))throw Error('Tidak punya izin mengubah data ini');DB.chk(c,d);
  if(typeof Sinkron!='undefined')d=await Sinkron.sebelumUbah(c,id,asal,d);     // pencegah nama kembar + catatan riwayat kelas siswa
  // Tidak ada perubahan nyata => tidak ada penulisan.
  if(lama&&Object.keys(d).every(k=>sama(lama[k],d[k])))return;
  const segar=Memo.daftarSegar(c);
  await r.update(d);
  // Kolom penentu isi daftar (kelas/nis/guru/periode) benar-benar BERUBAH: biarkan kedaluwarsa agar saringan dihitung ulang dari server.
  // (Formulir mengirim semua kolom; yang nilainya sama dengan di cache tidak dihitung sebagai perubahan.)
  if(!Object.keys(d).some(k=>['kelas','nis','guruId','ta','sem','role'].includes(k)&&!(lama&&sama(lama[k],d[k]))))Memo.tambal(segar,a=>{const x=a.find(z=>z.id===id);if(x)Object.assign(x,d)});
  if(typeof Sinkron!='undefined')await Sinkron.setelahUbah(c,id,asal,d);       // nama master berubah => semua catatan terkait ikut
  DB.log('mengubah',c)},
 async remove(c,id){
  const lama=Memo.cariBaris(c,id),r=fs.collection(c).doc(id);
  const asal={...(lama||(await r.get()).data()||{})};   // salinan: baris cache akan ditambal di bawah, sedangkan nilai LAMA masih dibutuhkan (deteksi ganti nama)
  if(!DB.can(c,{...asal,uid:asal.uid||id}))throw Error('Tidak punya izin menghapus data ini');
  if(typeof Sinkron!='undefined')await Sinkron.sebelumHapus(c,id,asal);        // data yang masih dipakai tidak boleh dihapus
  const segar=Memo.daftarSegar(c);
  await r.delete();
  Memo.tambal(segar,a=>{const i=a.findIndex(z=>z.id===id);if(i>=0)a.splice(i,1)});
  DB.log('menghapus',c)}
};
// Dua nilai dianggap sama bila isinya sama (angka "80" dan 80 dianggap sama karena nilai dari formulir berupa teks).
function sama(a,b){const t=v=>v&&typeof v=='object'?JSON.stringify(v):String(v??'');return t(a)===t(b)}