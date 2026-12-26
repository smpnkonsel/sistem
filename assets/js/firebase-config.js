/* =====================================================
   KONFIGURASI FIREBASE + LAPISAN DATA (DB)
   Satu-satunya tempat konfigurasi Firebase. Semua halaman memuat file ini SATU kali.
   Proyek dipakai bersama aplikasi lain: semua koleksi diberi awalan "sakti_" di Firestore
   (awalan hanya nama teknis di database, tidak tampil di layar). Daftar nama: tools/peta-koleksi.json.
===================================================== */
const CFG = {
  apiKey: "AIzaSyB1wir6FcFWJ7EtbsU746utZj2o5ccHASQ",
  authDomain: "apk-pembelajaran-f71cb.firebaseapp.com",
  projectId: "apk-pembelajaran-f71cb",
  storageBucket: "apk-pembelajaran-f71cb.firebasestorage.app",
  messagingSenderId: "167140222467",
  appId: "1:167140222467:web:299235d34fd5d74a451036",
  measurementId: "G-9PXYYZDPMV"
};
firebase.initializeApp(CFG);

// ROOT = alamat induk aplikasi (mutlak). Dihitung dari lokasi berkas ini,
// jadi halaman tidak perlu mendefinisikan ROOT sendiri.
const ROOT = new URL('../../', document.currentScript.src).href;

const auth = firebase.auth();
const _fs = firebase.firestore();

/* =====================================================
   FIRESTORE COLLECTION ADAPTER
   Kode memakai NAMA LOGIS (fs.collection('users'), DB.list('nilai'), ...). Nama fisik di Firestore:
     sakti_ + peta (users -> sakti_pengguna, nilai -> sakti_penilaian, tp -> sakti_tujuan_pembelajaran,
     catatan -> sakti_catatan_sikap, penugasan -> sakti_penugasan_guru, tugas_online -> sakti_tugas),
     lainnya hanya berganti awalan (siswa -> sakti_siswa).
   Nama yang ditulis dengan awalan lama (sagu_users) atau baru (sakti_pengguna) juga diterima,
   termasuk lewat firebase.firestore().collection(...) langsung (prototipe Firestore ditambal di bawah).
   Peta ini HARUS sama dengan tools/peta-koleksi.json.
===================================================== */
const NS = 'sakti_';
const PETA_KOLEKSI = { users: 'pengguna', nilai: 'penilaian', tp: 'tujuan_pembelajaran', catatan: 'catatan_sikap', penugasan: 'penugasan_guru', tugas_online: 'tugas' };
const PETA_BALIK = Object.fromEntries(Object.entries(PETA_KOLEKSI).map(([k, v]) => [v, k]));

// Nama apa pun (logis / sagu_ / sakti_) -> nama logis.
function normalisasiKoleksi(nama) {
  const c = String(nama || '').trim();
  if (!c) throw new Error('Nama koleksi Firestore tidak boleh kosong.');
  const dasar = c.replace(/^(sagu_|sakti_)+/, '');
  return PETA_BALIK[dasar] || dasar;
}
// Nama logis -> nama fisik di Firestore.
const namaFisik = logis => NS + (PETA_KOLEKSI[logis] || logis);

// Tambal Firestore.collection agar semua pemanggilan langsung ber-awalan sagu_/sakti_ ikut terpetakan.
(function () {
  const P = Object.getPrototypeOf(_fs), asli = P.collection;
  P.collection = function (n) {
    const s = String(n);
    return asli.call(this, /^(sagu_|sakti_)/.test(s) ? namaFisik(normalisasiKoleksi(s)) : s);
  };
})();

const fs = {
  collection(nama) {
    return _fs.collection(namaFisik(normalisasiKoleksi(nama)));
  },

  batch() {
    return _fs.batch();
  },

  // Transaksi Firestore
  runTransaction(callback, options) {
    return _fs.runTransaction(callback, options);
  },

  // Akses Firestore asli
  get app() {
    return _fs.app;
  }
};

/* =====================================================
   RELASI ID (Single Source of Truth)
   Master punya identitas tetap = ID dokumennya: kelasId (sagu_kelas), mapelId (sagu_mapel),
   siswa = NIS (id dokumen siswa), guru = guruId (uid akun).
   Setiap catatan yang membawa nama kelas/mapel otomatis diberi kelasId/mapelId SAAT DITULIS
   (kait penulisan di bawah, jadi berlaku untuk semua halaman, termasuk batch).
   Nama pada catatan tetap disimpan sebagai salinan tampilan, dan disinkronkan oleh
   Sinkron (ADMIN/js/sinkron.js) bila nama master berubah.
   Nama kembar pada master => ID tidak dibubuhkan (ambigu), dan dilaporkan oleh
   Pemeliharaan > Periksa relasi.
===================================================== */
const REL_KOL = new Set([
  'presensi', 'nilai', 'jurnal', 'pelanggaran', 'catatan', 'remedial', 'pengayaan',
  'materi', 'tp', 'evaluasi', 'jadwal', 'jadwal_draf', 'penugasan', 'kktp', 'siswa'
]);

const Rel = {
  K: new Map(),
  M: new Map(),

  // Normalisasi nama kelas / mapel agar pencocokan tidak sensitif terhadap spasi, huruf, dan tanda baca.
  nk: k => String(k ?? '').replace(/\s+/g, ' ').trim().toUpperCase().replace(/[.\-_\s]+/g, ''),
  nm: m => String(m ?? '').replace(/\s+/g, ' ').trim().toLowerCase(),

  // Muat peta nama -> ID dari master (cache pusat; 2 koleksi kecil, 10 menit).
  async muat() {
    const [kl, mp] = await Promise.all([
      DB.list('kelas', { all: true }),
      DB.list('mapel', { all: true })
    ]);
    const K = new Map();
    const M = new Map();
    // '' = nama kembar (ambigu)
    const isi = (peta, kunci, id) => {
      if (!kunci) return;
      peta.set(kunci, peta.has(kunci) && peta.get(kunci) !== id ? '' : id);
    };
    kl.forEach(x => isi(K, Rel.nk(x.nama || String(x.id).replace(/_/g, ' ')), x.id));
    mp.forEach(x => isi(M, Rel.nm(x.nama), x.id));
    Rel.K = K;
    Rel.M = M;
    return Rel;
  },

  // Muat ulang peta setelah master kelas/mapel berubah (tidak menunggu halaman berikutnya).
  refresh() {
    if (typeof ME != 'undefined' && ME && ME.role != 'wali_murid') {
      Rel.muat().catch(() => {});
    }
  },

  kelasId: n => Rel.K.get(Rel.nk(n)) || '',
  mapelId: n => Rel.M.get(Rel.nm(n)) || '',

  // Nama master terkini berdasarkan ID (dari cache; null bila belum dimuat/tidak ada).
  nama(jenis, id) {
    const e = Memo.entri(DB.kunci(jenis == 'kelas' ? 'kelas' : 'mapel', { all: true }));
    const r = e && e.v.find(x => x.id === id);
    return r ? (r.nama || String(r.id).replace(/_/g, ' ')) : null;
  },

  // Tambahkan kelasId/mapelId pada data yang akan ditulis (salinan; objek pemanggil tidak diubah).
  cap(col, d) {
    // Setiap dokumen yang membawa ta + sem otomatis diberi periodeId baku (semua jalur tulis).
    if (d && typeof d == 'object' && !Array.isArray(d) && typeof d.ta == 'string' && typeof d.sem == 'string'
      && d.ta && d.sem && !d.periodeId) {
      d = { ...d, periodeId: idPeriode(d.ta, d.sem) };
    }
    if (!REL_KOL.has(col) || !d || typeof d != 'object' || Array.isArray(d)) return d;
    let o = d;
    if (typeof d.kelas == 'string' && d.kelas) {
      const id = Rel.kelasId(d.kelas);
      if (id && d.kelasId !== id) o = { ...o, kelasId: id };
    }
    if (col != 'siswa' && typeof d.mapel == 'string' && d.mapel) {
      const id = Rel.mapelId(d.mapel);
      if (id && d.mapelId !== id) o = { ...o, mapelId: id };
    }
    return o;
  }
};


/* =====================================================
   KAIT PENULISAN (satu tempat)
   Setiap set/update/delete/add/batch.commit ke koleksi sagu_* otomatis menandai cache
   koleksi itu kedaluwarsa (Memo.tandai, lihat cache.js). Jadi tidak ada penulisan yang
   luput dari invalidasi cache, di halaman mana pun dan oleh kode apa pun.
===================================================== */
(function pasangKait() {
  const proto = o => Object.getPrototypeOf(o);
  const dp = proto(_fs.collection(NS + '_').doc('_'));   // prototipe DocumentReference
  const cp = proto(_fs.collection(NS + '_'));            // prototipe CollectionReference
  const bp = proto(_fs.batch());                         // prototipe WriteBatch

  // Nama koleksi tanpa awalan NS (null bila bukan koleksi sagu_*).
  const nm = id => {
    if (typeof id != 'string' || !id.startsWith(NS)) return null;
    const d = id.slice(NS.length);
    return PETA_BALIK[d] || d;   // nama fisik -> nama logis
  };
  const kolDok = r => {
    try { return nm(r.parent.id); } catch (_) { return null; }
  };

  // Setelah penulisan selesai (berhasil atau gagal): tandai cache kedaluwarsa.
  const ikut = (p, c) => {
    if (!c) return p;
    const t = () => {
      Memo.tandai(c);
      if (c == 'kelas' || c == 'mapel') Rel.refresh();
    };
    return p.then(
      r => { t(); return r; },
      e => { t(); throw e; }
    );
  };

  // DocumentReference: set / update / delete
  ['set', 'update', 'delete'].forEach(m => {
    const asli = dp[m];
    dp[m] = function (...a) {
      const c = kolDok(this);
      if (m != 'delete' && c) a[0] = Rel.cap(c, a[0]);
      return ikut(asli.apply(this, a), c);
    };
  });

  // CollectionReference: add
  {
    const asli = cp.add;
    cp.add = function (...a) {
      const c = nm(this.id);
      if (c) a[0] = Rel.cap(c, a[0]);
      return ikut(asli.apply(this, a), c);
    };
  }

  // WriteBatch: set / update / delete (catat koleksi yang tersentuh)
  ['set', 'update', 'delete'].forEach(m => {
    const asli = bp[m];
    bp[m] = function (ref, ...a) {
      const c = kolDok(ref);
      if (c) {
        (this._kol || (this._kol = new Set())).add(c);
        if (m != 'delete') a[0] = Rel.cap(c, a[0]);
      }
      return asli.call(this, ref, ...a);
    };
  });

  // WriteBatch: commit (tandai semua koleksi yang tersentuh)
  {
    const asli = bp.commit;
    bp.commit = function (...a) {
      const s = this._kol;
      this._kol = null;
      const p = asli.apply(this, a);
      const t = () => s.forEach(c => {
        Memo.tandai(c);
        if (c == 'kelas' || c == 'mapel') Rel.refresh();
      });
      return (s && s.size)
        ? p.then(r => { t(); return r; }, e => { t(); throw e; })
        : p;
    };
  }
})();


/* =====================================================
   STATE GLOBAL
===================================================== */
let ME = null; // {uid,nama,role,foto,kelas:[],mapel:[],pairs:["kelas|mapel"],waliKelas:[],binaan:[{nis,nama,kelas}],kelasAll:[]}
const ADM = () => !!ME && ME.role === 'admin_sekolah';

// Cakupan data pada halaman tertentu: 'own' (data sendiri), 'wali' (seluruh kelas yang diwalikan),
// 'binaan' (siswa binaan wali siswa), 'anak' (anak dari akun Wali Murid).
// Halaman Wali Kelas / Wali Siswa mengubahnya sebelum memuat data.
let SCOPE = 'own';

// Penyimpanan lokal yang aman (mode privat Safari bisa melempar galat).
const LS = {
  get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} },
  del: k => { try { localStorage.removeItem(k); } catch (_) {} }
};

// Periode aktif: default dari tanggal (Jul-Des = Ganjil, Jan-Jun = Genap);
// Admin bisa menimpanya di Pengaturan Aplikasi.
function periodeDefault() {
  const d = new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 6
    ? { ta: y + '/' + (y + 1), sem: 'Ganjil' }
    : { ta: (y - 1) + '/' + y, sem: 'Genap' };
}
let AKTIF = periodeDefault();

/* =====================================================
   PERIODE AKADEMIK (satu sumber kebenaran)
   - ID baku: "2026/2027" + "Ganjil" -> "2026-2027_GANJIL" (id dokumen sagu_periode).
   - Periode AKTIF sekolah hanya berasal dari sagu_pengaturan/utama (diubah Admin lewat
     Akademik > Periode Akademik). Pilihan di localStorage TIDAK lagi dipakai.
   - Melihat arsip adalah mode terpisah, HANYA BACA, disimpan per tab (sessionStorage).
===================================================== */
function idPeriode(ta, sem) {
  const t = String(ta || '').trim().replace('/', '-');
  const s = String(sem || '').trim().toUpperCase();
  return t && s ? t + '_' + s : '';
}
AKTIF.periodeId = idPeriode(AKTIF.ta, AKTIF.sem);

// Penugasan berlaku per tahun pelajaran + semester. Data lama tanpa "sem" berlaku di kedua semester.
const pnBerlaku = (x, ta = AKTIF.ta, sem = AKTIF.sem) => (!x.ta || x.ta == ta) && (!x.sem || x.sem == sem);

// Jadwal per semester. Data lama tanpa "sem" dianggap Ganjil.
const jadwalBerlaku = (x, sem = Periode.tampil().sem) => (x.sem || 'Ganjil') == sem;

const Periode = {
  KUNCI: 'sakti.lihatPeriode',
  id: idPeriode,
  // Periode arsip yang sedang dilihat (null = periode aktif sekolah).
  lihat() {
    try {
      const v = JSON.parse(sessionStorage.getItem(Periode.KUNCI) || 'null');
      return v && v.ta && v.sem && idPeriode(v.ta, v.sem) !== AKTIF.periodeId ? v : null;
    } catch (_) { return null; }
  },
  setLihat(p) {
    try {
      if (p && p.ta && p.sem) sessionStorage.setItem(Periode.KUNCI, JSON.stringify({ ta: p.ta, sem: p.sem }));
      else sessionStorage.removeItem(Periode.KUNCI);
    } catch (_) {}
  },
  tampil() { const v = Periode.lihat(); return v ? { ta: v.ta, sem: v.sem } : { ta: AKTIF.ta, sem: AKTIF.sem }; },
  hanyaBaca() { return !!Periode.lihat(); },
  label(ta, sem) { return String(ta || '') + ' \u00b7 ' + String(sem || '').toUpperCase(); }
};
// Buang sisa pilihan periode lama di localStorage (dulu bisa mengalahkan periode aktif sekolah).
LS.del('taPilih'); LS.del('semPilih');

// Profil sekolah (nama aplikasi = nama sekolah).
// Disimpan di cache agar halaman masuk langsung menampilkan nama.
let SEKOLAH = (() => {
  try { return JSON.parse(LS.get('sekolah')) || {}; } catch (_) { return {}; }
})();
const NAMA_APP = () => SEKOLAH.nama || 'Aplikasi Sekolah';


/* =====================================================
   JENIS DATA
   master (siswa/kelas/mapel), open (semua pengguna aktif lihat), adm (khusus admin),
   assign (penugasan), users (akun), log (aktivitas); selain itu "data" milik guru yang menginput.
===================================================== */
const SC = {
  siswa: 'master', kelas: 'master', mapel: 'master',
  kalender: 'open', jadwal: 'open', periode: 'open', sekolah: 'open', pengaturan: 'open', kktp: 'open', pengumuman: 'open',
  surat: 'adm', surat_siswa: 'adm', guru: 'adm', log_perubahan: 'adm',
  penugasan: 'assign',
  users: 'users',
  aktivitas: 'log'
};

// Data perencanaan guru (materi, TP) tidak terikat pasangan kelas|mapel;
// cukup milik guru yang menginput.
const BEBAS = ['materi', 'tp'];
// Materi & TP juga TIDAK terikat periode: guru bebas mengisi/melihat semester mana pun
// (admin boleh sedang di Genap sementara guru menyusun Ganjil). Tidak diberi ta/sem dan tidak disaring per periode.
const periodeBebas = c => BEBAS.includes(c);

// Kolom yang dipakai sebagai ID dokumen (mencegah data ganda, selaras dengan impor Excel).
const IDFROM = { siswa: 'nis' };


/* =====================================================
   DOKUMEN TUNGGAL
   (sekolah/profil, pengaturan/utama, sekolah/publik, setup/done) dibaca lewat cache (10 menit).
   Mode bawaan: bila dokumen belum ada, dipakai dokumen pertama koleksi (data lama ber-ID acak).
   Mode ketat (o.strict, otomatis untuk sekolah/publik dan setup/*): hanya dokumen itu sendiri.
   Mengembalikan data, atau null bila tidak ada. o.paksa = abaikan cache.
===================================================== */
const kunciDok = (c, d, strict) =>
  'd:' + c + '/' + d + ((strict || (c == 'sekolah' && d == 'publik') || c == 'setup') ? '!' : '');

function getDok(col, id, o = {}) {
  const strict = o.strict || (col == 'sekolah' && id == 'publik') || col == 'setup';
  return Memo.ambilTTL(
    kunciDok(col, id, strict),
    (col == 'pengaturan' ? 2 : 10) * 6e4,   // periode aktif: perubahan Admin terlihat pengguna lain <= 2 menit
    async () => {
      const r = fs.collection(col);
      const s = await r.doc(id).get();
      if (s.exists) return s.data();
      if (strict) return null;
      const a = await r.limit(1).get();
      return a.empty ? null : a.docs[0].data();
    },
    !!o.paksa,
    { deps: [col] }
  );
}


/* =====================================================
   FILTER PERIODE DI SERVER
   Data akademik dulu dibaca SEMUA tahun lalu disaring di browser (inPeriode), jadi biaya baca
   naik terus tiap tahun. Setelah admin menjalankan Pemeliharaan > "Tandai periode pada data lama",
   setiap dokumen punya ta + sem dan kueri langsung dibatasi ke periode terpilih
   (where ta == ... AND sem == ..., hanya kesamaan => tanpa indeks gabungan).
   Aktif HANYA bila pengaturan/utama.periodeTerTag === true.
   Daftar ini hanya koleksi yang semua jalur tulisnya terbukti menyertakan ta+sem
   (jurnal dan piket ditulis admin tanpa ta, jadi sengaja tidak termasuk).
===================================================== */
const PERIODE_SERVER = [
  'presensi', 'nilai', 'pelanggaran', 'catatan', 'remedial',
  'pengayaan', 'pesan', 'evaluasi'     // materi & tp sengaja tidak termasuk (lihat periodeBebas)
];
const periodeServerAktif = c =>
  PERIODE_SERVER.includes(c) && !!(AKTIF.ctl && AKTIF.ctl.periodeTerTag === true);


/* =====================================================
   DB
===================================================== */
const DB = {
  kind: c => SC[c] || 'data',

  // Data akademik terikat tahun pelajaran + semester.
  // Data lama tanpa "ta" dianggap milik periode aktif.
  inPeriode: x => x.ta
    ? (x.ta == TA() && x.sem == SEM())
    : (TA() == AKTIF.ta && SEM() == AKTIF.sem),

  canAdd(c, x) {
    if (x.ro) return false;
    if (Periode.hanyaBaca() && c != 'periode' && c != 'pengaturan') return false;   // mode arsip: hanya baca
    if (x.acc) return ADM();
    if (x.mon) return false;
    const k = DB.kind(c);
    if (k == 'users' || k == 'log') return false;
    return k == 'data' ? !ADM() : ADM();
  },

  can(c, d) {
    if (Periode.hanyaBaca() && c != 'periode' && c != 'pengaturan') return false;
    const k = DB.kind(c);
    if (k == 'log') return false;
    if (k == 'users') return ADM() || d.uid == ME.uid;
    if (ADM()) return true;
    return k == 'data' && d.guruId == ME.uid;
  },

  // Pemeriksaan sisi aplikasi (rules Firestore memeriksa ulang di server).
  // Mapel kokurikuler dibuat Susun Jadwal dengan nama "Kokurikuler <mapel>" dan diajar guru mapel
  // yang sama, jadi dicocokkan dengan penugasan lewat nama mapel aslinya (tanpa awalan "Kokurikuler").
  chk(c, d) {
    if (ADM() || DB.kind(c) != 'data' || BEBAS.includes(c)) return;
    const mp = String(d.mapel || '').replace(/^Kokurikuler\s+/i, '');
    const ok = d.mapel
      ? ME.pairs.includes(d.kelas + '|' + mp)
      : (ME.kelasAll.includes(d.kelas) || ME.binaan.some(b => b.nis == String(d.nis || '')));
    if (!ok) {
      throw Error(
        'Hanya boleh mengisi kelas dan mapel yang ditugaskan kepada Anda (diperiksa: ' +
        d.kelas + ' | ' + mp + '; daftar penugasan Anda: ' + (ME.pairs || []).length + ' pasangan)'
      );
    }
  },

  log() {}, // pencatatan aktivitas guru dihentikan (menu Aktivitas Guru dihapus)


  /* ---------- CACHE DAFTAR (satu pintu untuk semua pembacaan koleksi) ----------
     Kunci cache = koleksi + pengguna + cakupan (SCOPE) + periode (untuk data akademik),
     sehingga halaman Wali Kelas / Wali Siswa / Guru tidak saling mencampur isi.
     Masa berlaku menurut sifat data. */
  kunci(c, o = {}) {
    const adm = ADM();
    const k = DB.kind(c);
    return [
      'list',
      c,
      adm ? 'adm' : 'u',
      SCOPE,
      (k == 'data') ? (periodeBebas(c) ? '' : TA() + '|' + SEM()) : c == 'jadwal' ? Periode.tampil().sem : '',
      (!adm && o.all) ? 'all' : '',
      periodeServerAktif(c) ? 'srv' : '',
      (adm && o.kelas && k == 'data') ? 'k:' + o.kelas : ''
    ].join('|');
  },

  ttl(c) {
    const k = DB.kind(c);
    const m = 6e4;
    if (k == 'master' || k == 'open') return 10 * m;            // jarang berubah
    if (k == 'assign' || k == 'users' || k == 'adm') return 5 * m;
    // data input guru; cakupan lintas-guru lebih pendek agar tetap akurat
    return ADM() ? 3 * m : SCOPE == 'own' ? 5 * m : 1.5 * m;
  },

  // Isi daftar (hasil di-cache).
  //   o.kelas = (admin) hanya satu kelas, untuk koleksi data (nilai, presensi, catatan...)
  //   o.all   = baca master lengkap
  //   o.paksa = abaikan cache
  //   o.raw   = pakai larik asli cache (untuk penambalan lokal)
  async list(c, o = {}) {
    const k = DB.kind(c);
    const adm = ADM();
    if (k == 'log') return [];
    if (k == 'users' && !adm) {
      return [{ uid: ME.uid, id: ME.uid, nama: ME.nama, email: ME.email, nip: ME.nip, hp: ME.hp, foto: ME.foto }];
    }
    const r = await Memo.ambilTTL(DB.kunci(c, o), DB.ttl(c), () => DB._baca(c, o), !!o.paksa, { deps: [c] });
    // salinan dangkal: halaman boleh mengubah baris tanpa merusak cache
    return o.raw ? r : r.map(x => ({ ...x }));
  },

  // Pembacaan sebenarnya ke Firestore (hanya dipanggil bila cache kosong/kedaluwarsa).
  async _baca(c, o = {}) {
    const k = DB.kind(c);
    const col = fs.collection(c);
    const adm = ADM();
    let q;

    if (adm) {
      // o.kelas: admin membaca satu kelas saja
      if (c == 'users') q = [col.where('role', '==', 'guru')];
      else q = (o.kelas && k == 'data') ? [col.where('kelas', '==', o.kelas)] : [col];
    }
    // JADWAL untuk guru/orang tua: hanya baris miliknya (guruId), kelas yang diwalikan, dan kelas anaknya.
    // Dulu SELURUH jadwal sekolah (ratusan dokumen) dibaca setiap kali halaman dibuka.
    // Halaman yang memang butuh semuanya memakai {all:true}.
    else if (c == 'jadwal' && !o.all) {
      const kelasTerkait = [...new Set(
        [...ME.waliKelas, ...ME.anak.map(a => a.kelas)].filter(Boolean)
      )];
      q = [
        col.where('guruId', '==', ME.uid),
        ...kelasTerkait.map(v => col.where('kelas', '==', v))
      ];
    }
    else if (k == 'open') {
      q = [col];
    }
    else if (k == 'master') {
      q = (c == 'siswa')
        ? [
            ...ME.kelasAll.map(v => col.where('kelas', '==', v)),
            ...ME.binaan.map(b => col.where('nis', '==', b.nis)),
            ...ME.anak.map(b => col.where('nis', '==', b.nis))
          ]
        : [col];
    }
    else if (k == 'assign') {
      q = [col.where('guruId', '==', ME.uid)];
    }
    else if (k == 'data') {
      if (SCOPE == 'wali')        q = ME.waliKelas.map(v => col.where('kelas', '==', v));
      else if (SCOPE == 'binaan') q = ME.binaan.map(b => col.where('nis', '==', b.nis));
      else if (SCOPE == 'anak')   q = ME.anak.map(b => col.where('nis', '==', b.nis));
      else                        q = [col.where('guruId', '==', ME.uid)];
    }
    else {
      q = [];
    }

    // hanya periode terpilih (lihat PERIODE_SERVER)
    if (k == 'data' && periodeServerAktif(c)) {
      q = q.map(x => x.where('ta', '==', TA()).where('sem', '==', SEM()));
    }

    // Satu kueri per nilai (bukan "in") agar tidak terbentur batas 10 nilai
    // dan cocok dengan Security Rules.
    const out = {};
    for (const x of q) {
      (await x.get()).docs.forEach(d => {
        out[d.id] = { ...(c == 'users' ? { uid: d.id } : {}), id: d.id, ...d.data() };
      });
    }
    let r = Object.values(out);

    if (!adm && !o.all) {
      if (c == 'kelas') r = r.filter(x => ME.kelasAll.includes(x.nama));
      if (c == 'mapel') r = r.filter(x => ME.mapel.includes(x.nama));
      if (c == 'penugasan') r = r.filter(x => pnBerlaku(x) && x.jenis != 'wali_siswa' && x.status != 'berakhir');
    }
    if (c == 'jadwal') r = r.filter(x => jadwalBerlaku(x));
    // bank soal dapat digunakan ulang lintas tahun/semester
    if (k == 'data') r = r.filter(x => (c == 'bank_soal' || periodeBebas(c)) ? true : DB.inPeriode(x));
    return r;
  },


  /* ---------- TULIS: cache ikut diperbarui lokal (tanpa membaca ulang koleksi) ---------- */
  async add(c, d, id) {
    if (!DB.canAdd(c, {})) throw Error('Peran Anda tidak boleh menambah data ini');
    DB.chk(c, d);

    const k = DB.kind(c);
    const s = k == 'data'
      ? (periodeBebas(c) ? { guruId: ME.uid, guru: ME.nama }                // materi/tp: tanpa periode
        : { guruId: ME.uid, guru: ME.nama, ta: AKTIF.ta, sem: AKTIF.sem })   // data baru selalu masuk periode AKTIF
      : c == 'penugasan' || c == 'jadwal' ? { ta: AKTIF.ta, sem: AKTIF.sem } : {};

    if (typeof Sinkron != 'undefined') await Sinkron.sebelumTambah(c, d);

    const doc = Rel.cap(c, { ...d, ...s, dibuat: Date.now() });
    const segar = Memo.daftarSegar(c);
    let rid = id;

    if (id) await fs.collection(c).doc(id).set(doc, { merge: true });
    else rid = (await fs.collection(c).add(doc)).id;

    // Tambal hanya daftar cakupan saat ini yang sinkron sebelum penulisan;
    // daftar lain dibiarkan kedaluwarsa (dibaca ulang bila perlu).
    const kini = Memo.entri(DB.kunci(c));
    if (kini && segar.includes(kini)) {
      Memo.tambal([kini], a => {
        const i = a.findIndex(x => x.id === rid);
        i >= 0 ? Object.assign(a[i], doc) : a.push({ id: rid, ...doc });
      });
    }
    DB.log('menambah', c);
  },

  async update(c, id, d) {
    if (Periode.hanyaBaca() && c != 'periode' && c != 'pengaturan') throw Error('Mode arsip: periode ini hanya dapat dilihat, tidak dapat diubah.');
    // baris dari cache bila ada: hemat 1 read per ubah
    const lama = Memo.cariBaris(c, id);
    const r = fs.collection(c).doc(id);
    // salinan: baris cache akan ditambal di bawah, sedangkan nilai LAMA masih dibutuhkan (deteksi ganti nama)
    const asal = { ...(lama || (await r.get()).data() || {}) };

    if (!DB.can(c, { ...asal, uid: asal.uid || id })) throw Error('Tidak punya izin mengubah data ini');
    DB.chk(c, d);

    // pencegah nama kembar + catatan riwayat kelas siswa
    if (typeof Sinkron != 'undefined') d = await Sinkron.sebelumUbah(c, id, asal, d);

    // Tidak ada perubahan nyata => tidak ada penulisan.
    if (lama && Object.keys(d).every(k => sama(lama[k], d[k]))) return;

    const segar = Memo.daftarSegar(c);
    await r.update(d);

    // Kolom penentu isi daftar (kelas/nis/guru/periode) benar-benar BERUBAH: biarkan kedaluwarsa
    // agar saringan dihitung ulang dari server. (Formulir mengirim semua kolom; yang nilainya sama
    // dengan di cache tidak dihitung sebagai perubahan.)
    const kolomPenentu = ['kelas', 'nis', 'guruId', 'ta', 'sem', 'role'];
    const berubahPenentu = Object.keys(d).some(k => kolomPenentu.includes(k) && !(lama && sama(lama[k], d[k])));
    if (!berubahPenentu) {
      Memo.tambal(segar, a => {
        const x = a.find(z => z.id === id);
        if (x) Object.assign(x, d);
      });
    }

    // nama master berubah => semua catatan terkait ikut
    if (typeof Sinkron != 'undefined') await Sinkron.setelahUbah(c, id, asal, d);
    DB.log('mengubah', c);
  },

  async remove(c, id) {
    if (Periode.hanyaBaca() && c != 'periode' && c != 'pengaturan') throw Error('Mode arsip: periode ini hanya dapat dilihat, tidak dapat diubah.');
    const lama = Memo.cariBaris(c, id);
    const r = fs.collection(c).doc(id);
    // salinan: baris cache akan ditambal di bawah, sedangkan nilai LAMA masih dibutuhkan (deteksi ganti nama)
    const asal = { ...(lama || (await r.get()).data() || {}) };

    if (!DB.can(c, { ...asal, uid: asal.uid || id })) throw Error('Tidak punya izin menghapus data ini');

    // data yang masih dipakai tidak boleh dihapus
    if (typeof Sinkron != 'undefined') await Sinkron.sebelumHapus(c, id, asal);

    const segar = Memo.daftarSegar(c);
    await r.delete();
    Memo.tambal(segar, a => {
      const i = a.findIndex(z => z.id === id);
      if (i >= 0) a.splice(i, 1);
    });
    DB.log('menghapus', c);
  }
};

// Dua nilai dianggap sama bila isinya sama
// (angka "80" dan 80 dianggap sama karena nilai dari formulir berupa teks).
function sama(a, b) {
  const t = v => v && typeof v == 'object' ? JSON.stringify(v) : String(v ?? '');
  return t(a) === t(b);
}