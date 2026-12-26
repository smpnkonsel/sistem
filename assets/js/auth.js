/* =====================================================
   AUTENTIKASI, PROFIL PENGGUNA, SINKRONISASI HAK AKSES, BOOT HALAMAN
   Menggabungkan auth.js + auth-guard.js lama (Boot hanya ada di sini).
===================================================== */

// Profil sekolah dibaca dari sagu_sekolah/profil (boleh dibaca publik agar halaman masuk menampilkan nama sekolah).
const SEKOLAH_AWAL={nama:'SMP Negeri 20 Konawe Selatan',npsn:'40401903'}; // dari berkas RCHK sekolah; hanya dipakai untuk mengisi awal
async function muatSekolah(){
 try{
  let d=await getDok('sekolah','profil');
  if(!d&&ME&&ADM()){d={...SEKOLAH_AWAL};await fs.collection('sekolah').doc('profil').set({...d,dibuat:Date.now()},{merge:true})} // pengisian awal oleh admin
  if(d){SEKOLAH={...d};LS.set('sekolah',JSON.stringify({nama:d.nama||'',npsn:d.npsn||'',logo:d.logo||''}))}
 }catch(_){}
 return SEKOLAH}

// Periode aktif dari Pengaturan Aplikasi (sagu_pengaturan/utama); bila belum ada, dari tanggal. (dibaca lewat cache)
async function muatAktif(){
 try{const d=await getDok('pengaturan','utama',{strict:true});if(d){if(d.ta)AKTIF.ta=d.ta;if(d.sem)AKTIF.sem=d.sem;AKTIF.periodeId=idPeriode(AKTIF.ta,AKTIF.sem);AKTIF.batasHadir=+d.batasHadir||75;AKTIF.batasPoin=+d.batasPoin||50;AKTIF.ctl=d}}catch(_){}
 // Batas per periode (sakti_periode) menimpa nilai sekolah bila ada.
 try{const t=Periode.tampil(),p=await getDok('periode',idPeriode(t.ta,t.sem),{strict:true});if(p){if(+p.batasHadir)AKTIF.batasHadir=+p.batasHadir;if(+p.batasPoin)AKTIF.batasPoin=+p.batasPoin}}catch(_){}
 return AKTIF}

// Halaman utama tiap peran.
const rumah=r=>r=='admin_sekolah'?'dashboard-admin.html':r=='wali_murid'?'dashboard-orangtua.html':r=='siswa'?'dashboard-siswa.html':'dashboard-guru.html';
// Identitas login siswa memakai email teknis deterministik; siswa cukup memasukkan NIS.
const emailLoginSiswa=nis=>String(nis||'').trim()+'@siswa.sagu.id';
// Pengendali sistem dari Admin > Pengaturan Aplikasi (tersimpan di sagu_pengaturan/utama).
const CTL=(k,def)=>AKTIF.ctl&&AKTIF.ctl[k]!=null&&AKTIF.ctl[k]!==''?AKTIF.ctl[k]:def;
// Profil + hak akses dibaca SEKALI per 5 menit (cache sesi) lalu dipakai ulang di setiap halaman.
// Cache otomatis kedaluwarsa bila users/penugasan/kelas/siswa ditulis dari tab ini.
async function bacaProfil(uid){
 const s=await fs.collection('users').doc(uid).get();
 if(!s.exists)throw Error('Akun belum terdaftar di data pengguna');
 const p=s.data();
 if(p.aktif===false)throw Error('Akun Anda dinonaktifkan. Hubungi admin sekolah.');
 const m={uid,nama:p.nama||p.email||'Pengguna',role:p.role,email:p.email||'',nip:p.nip||'',hp:p.hp||'',foto:p.foto||'',nis:String(p.nis||''),siswaDocId:p.siswaDocId||'',guruDocId:p.guruDocId||'',kelas:[],mapel:[],pairs:[],waliKelas:[],binaan:[],kelasAll:[],anak:p.role=='wali_murid'?(p.anak||[]).map(a=>({...a})):[]};
 if(p.role=='guru'){
  // Wali kelas = kelas yang waliId-nya akun ini (ditetapkan admin di Data Kelas). Data lama memakai ID dokumen guru.
  const ids=[uid];if(m.guruDocId&&m.guruDocId!==uid)ids.push(m.guruDocId);
  // Periode aktif, penugasan, dan kelas diambil paralel (jumlah read sama, lebih cepat).
  const [,pn,...kls]=await Promise.all([
   muatAktif(),
   fs.collection('penugasan').where('guruId','==',uid).get(),
   ...ids.map(id=>fs.collection('kelas').where('waliId','==',id).get())
  ]);
  // Penugasan mapel + wali siswa (hanya periode aktif; yang lama tersimpan sebagai riwayat).
  pn.forEach(d=>{const x=d.data();if(!pnBerlaku(x))return;if(x.status=='berakhir')return;
   if(x.jenis=='wali_siswa'){if(!m.binaan.some(b=>b.nis==String(x.nis)))m.binaan.push({nis:String(x.nis||''),nama:x.nama||'',kelas:x.kelas||''});return}
   m.pairs.push(x.kelas+'|'+x.mapel);
   if(!m.kelas.includes(x.kelas))m.kelas.push(x.kelas);if(!m.mapel.includes(x.mapel))m.mapel.push(x.mapel)});
  kls.forEach(q=>q.forEach(d=>{const n=d.data().nama;if(n&&!m.waliKelas.includes(n))m.waliKelas.push(n)}));
  m.waliKelas.sort();
  m.kelasAll=[...new Set([...m.kelas,...m.waliKelas])]}
 if(p.role=='siswa'){
  if(!m.nis)throw Error('Profil akun siswa belum memiliki NIS. Hubungi admin sekolah.');
  const sd=await fs.collection('siswa').doc(m.nis).get();
  if(!sd.exists)throw Error('Data siswa dengan NIS '+m.nis+' tidak ditemukan. Hubungi admin sekolah.');
  const x=sd.data();m.nama=x.nama||m.nama;m.kelas=x.kelas||'';m.jk=x.jk||'';m.siswaDocId=m.nis;
 }
 if(p.role=='wali_murid'){ // nama & kelas anak selalu diambil dari Data Siswa (kelas bisa berubah)
  await Promise.all(m.anak.map(async a=>{try{
   const q=await fs.collection('siswa').where('nis','==',String(a.nis)).limit(1).get();
   if(!q.empty){const x=q.docs[0].data();a.nama=x.nama||a.nama;a.kelas=x.kelas||a.kelas;a.jk=x.jk||a.jk||''}
  }catch(_){}}))}
 return m}

async function muatProfil(uid) {
  const m = await Memo.ambilTTL(
    'sesi:profil:' + uid,
    5 * 6e4,
    () => bacaProfil(uid),
    false,
    { deps: ['users', 'penugasan', 'kelas', 'siswa'] }
  );

  ME = JSON.parse(JSON.stringify(m));
  return ME;
}

/* =====================================================
   MASUK PENGGUNA
===================================================== */

// Ingat saya = LOCAL.
// Tidak dicentang = SESSION.
async function masuk(email, pw, ingat = false) {
  const persistence = ingat
    ? firebase.auth.Auth.Persistence.LOCAL
    : firebase.auth.Auth.Persistence.SESSION;

  await auth.setPersistence(persistence);

  return auth.signInWithEmailAndPassword(String(email || '').trim(), pw);
}

/* =====================================================
   KELUAR PENGGUNA
===================================================== */

let _keluarJalan = false;

const keluar = async () => {
  if (_keluarJalan) return;
  _keluarJalan = true;

  // Simpan role sebelum profil dan cache dibersihkan.
  const role = ME?.role;
  const tujuan = ROOT + (role === 'wali_murid' ? 'orangtua.html' : role === 'siswa' ? 'login-siswa.html' : 'login.html');

  // Bersihkan cache aplikasi.
  Memo.bersihkan();

  try {
    await auth.signOut();
  } catch (_) {}

  location.href = tujuan;
};


// Admin membuat akun lewat aplikasi Firebase kedua agar admin tidak ikut keluar.
// Membuat akun login memakai aplikasi Firebase SEKUNDER sementara, supaya admin yang sedang masuk tidak ikut berganti akun.
// Dipakai bersama oleh buatAkun (guru) dan buatAkunOrtu (orang tua). fn(s) dijalankan lalu aplikasi sekunder dibersihkan.
async function denganAppSekunder(awalan,fn){
 const s=firebase.initializeApp(CFG,awalan+Date.now());
 try{await s.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);return await fn(s)}
 finally{try{await s.auth().signOut()}catch(_){}await s.delete()}}
async function buatAkun(email,pw,nama,extra){
 if(!ADM())throw Error('Hanya admin yang boleh membuat akun');
 email=String(email||'').trim().toLowerCase();
 return denganAppSekunder('s',async s=>{
  const u=await s.auth().createUserWithEmailAndPassword(email,pw);
  // extra di depan agar tidak bisa menimpa uid/email/role/aktif.
  await fs.collection('users').doc(u.user.uid).set({...extra,uid:u.user.uid,email,nama,role:'guru',aktif:true,dibuat:Date.now()});
  DB.log('membuat akun','users')})}

/* SINKRONISASI HAK AKSES (khusus admin)
   Firestore Security Rules tidak bisa "mencari" penugasan, jadi ringkasan hak akses tiap guru disalin ke
   dokumen sagu_users/{uid}: kelasAkses, pasangan, waliKelas, binaanNis. Rules membaca field ini untuk
   menolak akses di server. Dipanggil otomatis setelah penugasan / wali kelas berubah dan saat admin membuka dasbor. */
async function syncAkses(){
 if(!ME||!ADM())return 0;
 await muatAktif();
 // Dibaca lewat cache pusat: tanpa perubahan data, pemanggilan berulang = 0 read.
 const [us,pn,kl]=await Promise.all([DB.list('users'),DB.list('penugasan'),DB.list('kelas')]);
 const gdoc={},A={};
 us.forEach(x=>{if(x.guruDocId)gdoc[x.guruDocId]=x.id;A[x.id]={kelasAkses:[],pasangan:[],waliKelas:[],binaanNis:[],mapelAkses:[]}});
 const add=(a,v)=>{if(v&&!a.includes(v))a.push(v)};
 pn.forEach(x=>{const a=A[x.guruId];if(!a||!pnBerlaku(x)||x.status=='berakhir')return;
  if(x.jenis=='wali_siswa'){add(a.binaanNis,String(x.nis||''));return}
  add(a.kelasAkses,x.kelas);add(a.pasangan,x.kelas+'|'+x.mapel);add(a.mapelAkses,x.mapel)});
 kl.forEach(x=>{const u=A[x.waliId]?x.waliId:gdoc[x.waliId],a=A[u];if(!a)return;add(a.waliKelas,x.nama);add(a.kelasAkses,x.nama)});
 let n=0,antri=0,b=fs.batch();
 for(const x of us){const a=A[x.id];Object.values(a).forEach(v=>v.sort());
  const beda=Object.keys(a).some(k=>JSON.stringify(a[k])!=JSON.stringify([...(x[k]||[])].sort()));
  if(beda){b.update(fs.collection('users').doc(x.id),a);n++;antri++;if(antri==400){await b.commit();b=fs.batch();antri=0}}}
 if(antri)await b.commit();
 return n}

/* KELAS OTOMATIS: setiap kelas yang dipakai di Data Siswa dibuatkan dokumen sagu_kelas (tanpa wali) bila belum ada,
   sehingga langsung muncul di Data Kelas, Penugasan, dan Jadwal. Mengembalikan jumlah kelas baru. */
async function sinkronKelas(){
 if(!ME||!ADM())return 0;
 const [si,kl]=await Promise.all([DB.list('siswa'),DB.list('kelas')]);
 const ada=new Set(kl.map(x=>kunciKelas(x.nama||x.id.replace(/_/g,' ')))),baru=new Map();
 si.forEach(x=>{const n=String(x.kelas||'').replace(/\s+/g,' ').trim(),k=kunciKelas(n);if(n&&!ada.has(k)&&!baru.has(k))baru.set(k,n)});
 if(!baru.size)return 0;
 const b=fs.batch();baru.forEach(n=>b.set(fs.collection('kelas').doc(n.replace(/[\/\s]+/g,'_')),{nama:n,wali:'',waliId:'',dibuat:Date.now()},{merge:true}));
 await b.commit();return baru.size}

// Setiap halaman memanggil Boot(fn): cek login, cek peran sesuai folder, muat profil sekolah, bangun menu, lalu jalankan fn.
// Hanya SATU listener autentikasi seumur hidup tab (navigasi tanpa muat ulang memanggil Boot berkali-kali; dulu tiap
// panggilan menambah listener baru). Akun yang berganti (mis. dari tab lain) => halaman dimuat ulang agar menu tidak tercampur.

let _uidAwal = null,
    _authPasang = false,
    _bootSeq = 0;

const _authSiap = () => new Promise(ok => {
  const un = auth.onAuthStateChanged(u => {
    un();
    ok(u);
  });
});

function Boot(fn) {

  if (!_authPasang) {
    _authPasang = true;

    auth.onAuthStateChanged(u => {
      if (!u) {
        if (_keluarJalan) return; // keluar() sudah mengarahkan halaman

        // Pada halaman dashboard, role masih tersedia di ME.
        const roleTerakhir = ME?.role;

        Memo.bersihkan();

        location.href = ROOT + (
          roleTerakhir === 'wali_murid'
            ? 'orangtua.html'
            : roleTerakhir === 'siswa' ? 'login-siswa.html' : 'login.html'
        );

        return;
      }

      if (_uidAwal && u.uid !== _uidAwal) {
        location.reload();
      }
    });
  }

  const seq = ++_bootSeq;

  return (async () => {

    const u = await _authSiap();

    if (!u) return;
    if (seq !== _bootSeq) return;

    _uidAwal = _uidAwal || u.uid;

    if (u.uid !== _uidAwal) {
      location.reload();
      return;
    }

    try {
      await muatProfil(u.uid);
    } catch (e) {
      if (seq !== _bootSeq) return;
      await SAKTIUI.alert(e.message,{jenis:'error',judul:'Gagal memuat profil'});
      return keluar();
    }

    if (seq !== _bootSeq) return;

    await Promise.all([
      muatSekolah(),
      muatAktif(),
      Promise.resolve().then(() => muatTema()).catch(() => {}),
      ME.role !== 'wali_murid'
        ? Rel.muat().catch(() => {})
        : 0
    ]);

    // Kalender pendidikan (hari efektif/libur) dimuat sekali per periode lewat cache pusat; dipakai semua halaman lewat cekHari().
    if (typeof Kalender !== 'undefined') await Kalender.siap().catch(e => console.warn('Kalender belum termuat:', e));

    if (seq !== _bootSeq) return;

    const p = location.pathname;

    const dA = p.includes('/ADMIN/') ||
               p.endsWith('dashboard-admin.html');

    const dG = p.includes('/GURU/') ||
               p.endsWith('dashboard-guru.html');

    const dW = p.includes('/ORANGTUA/') ||
               p.endsWith('dashboard-orangtua.html');
    const dS = p.includes('/SISWA/') || p.endsWith('dashboard-siswa.html');

    if (
      dA ? !ADM() :
      dG ? ME.role !== 'guru' :
      dW ? ME.role !== 'wali_murid' :
      dS ? ME.role !== 'siswa' :
      ME.role === 'siswa'
    ) {
      location.href = ROOT + rumah(ME.role);
      return;
    }

    // Pemeriksaan hak akses wali kelas dan wali siswa.
    if (
      (p.includes('/GURU/walikelas/') &&
       !ME.waliKelas.length) ||

      (p.includes('/GURU/walisiswa/') &&
       !ME.binaan.length)
    ) {
      location.href = ROOT + 'dashboard-guru.html';
      return;
    }

    buildSidebar();

    // Antrian profil diproses tanpa polling, maksimal sekali tiap 10 menit per sesi admin.
    if (ADM() && typeof Sinkron !== 'undefined' && Sinkron.bukaAdmin) {
      try { await Sinkron.bukaAdmin(); } catch (e) { console.warn('Antrian profil belum diproses:', e); }
    }

    SCOPE = 'own';

    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast('Terjadi kesalahan: ' + (e.message || e), false);
      if (window.SAKTIRouter && SAKTIRouter.galat) SAKTIRouter.galat(e);   // pesan juga di area utama bila halaman masih kosong
    } finally {
      document.dispatchEvent(new CustomEvent('sakti:page-ready', {
        detail: { path: location.pathname, sequence: seq }
      }));
    }

  })();
}