/* =====================================================
   ADMIN > AKADEMIK > SUSUN JADWAL PELAJARAN
   File terpisah dari admin-akademik.js.
   Pemakaian di HTML: Boot(()=>{AdmSusunJadwal.susunJadwal()})
   (AdmAkademik.susunJadwal() tetap berjalan lewat delegasi di admin-akademik.js)

   Alur:
     1. Klik "Susun jadwal otomatis"  -> form pengaturan tampil LANGSUNG di halaman (tanpa modal)
     2. Klik "Susun jadwal"           -> hasil tampil di bawah form (tab Jadwal induk / Per kelas /
                                         Per guru / Beban guru) + tombol "Simpan sebagai draf"
     3. Klik "Draf jadwal"            -> tampilan sama seperti hasil, tiap tab punya tombol Unduh;
                                         tombol "Terapkan jadwal" HANYA ada di tab Jadwal induk
     4. Setelah "Terapkan jadwal"     -> Jadwal Pelajaran diperbarui, DRAF TETAP ADA dan tetap
                                         tampil. Draf hanya hilang bila "Hapus draf" ditekan
                                         atau diganti draf baru.
   "Tambah jadwal per guru" tetap memakai modal.

   PENGGABUNGAN SAAT "TERAPKAN JADWAL":
     Entri dengan hari, kelas, mapel, guru, dan jenis (reguler/kokurikuler) yang sama, yang JP-nya
     berurutan, digabung menjadi SATU entri di koleksi 'jadwal' (satu pertemuan = satu presensi).
     Istirahat tidak memutus kelompok; rentang waktu per segmen ditulis terpisah dengan " / ".
       3 JP berurutan tanpa istirahat : "07.40–09.40"
       2 JP terpotong istirahat       : "09.00–09.40 / 10.10–10.50"
     Field tambahan pada entri gabungan: jp (jumlah JP) dan jamList (daftar jam tiap JP).
     Draf (koleksi 'jadwal_draf') tetap per JP dan tidak diubah.

   OPTIMASI KUOTA FIRESTORE (reads / writes / deletes):
     - Data master (mapel, penugasan, guru, users, tanda tangan) di-cache di memori selama 10 menit
       dan dibaca PARALEL sekali; users tidak lagi dibaca dua kali.
     - Koleksi profil cadangan (pengaturan, profil, sekolah, settings, config, admin) hanya dipindai
       bila Profil Sekolah belum lengkap.
     - Status "ada draf" cukup membaca 1 dokumen (_meta), bukan seluruh koleksi jadwal_draf.
     - Jadwal & draf di-cache (5 menit untuk tampilan; sebelum tulis/hapus dipastikan umur data <= 1 menit).
     - Tulis/hapus hanya untuk dokumen yang benar-benar berubah. Id dokumen deterministik, jadi dokumen
       yang sama cukup di-set (ditimpa), tidak dihapus lalu dibuat ulang; dokumen identik dilewati.
     - Setelah tulis, cache lokal diperbarui langsung (tanpa membaca ulang koleksi).
     - Tombol "Muat ulang data" / "Muat ulang draf" memaksa baca ulang dari Firestore.
     - Cache dikosongkan otomatis bila akun yang login berganti.
     - Tidak ada onSnapshot; tidak ada listener Firestore yang perlu di-unsubscribe.

   ATURAN PEMECAHAN JP per mapel per kelas dalam seminggu (setelah 1 JP diambil untuk kokurikuler):
     Mapel 6 JP -> kokurikuler 1 + reguler 5 = 3 + 2
     Mapel 5 JP -> kokurikuler 1 + reguler 4 = 2 + 2
     Mapel 4 JP -> kokurikuler 1 + reguler 3 = 3
     Mapel 3 JP -> kokurikuler 1 + reguler 2 = 2
     Kokurikuler: 1 JP per mapel reguler, satu pertemuan.
     Pemecahan umum (fungsi pecah): 1 -> 1 | 2 -> 2 | 3 -> 3 | 4 -> 2+2 | 5 -> 2+3 | 6 -> 3+3
     (di atas 6, tidak diatur: blok 3 JP sampai sisa <= 6, mis. 7 -> 3+2+2)
   Tiap bagian adalah blok JP BERURUTAN dalam satu hari dan tidak melewati istirahat
   (ubah LINTAS_IST = true di fungsi otomatis() bila blok boleh melewati istirahat).
   Bagian dari mapel yang sama diusahakan jatuh di hari berbeda.

   URUTAN JAM DALAM SEHARI:
     mapel reguler -> kokurikuler -> literasi -> numerasi -> ekstrakurikuler
   Penyusun otomatis menempatkan mapel reguler di JP paling awal, lalu kokurikuler, literasi,
   numerasi di JP berikutnya; ekstrakurikuler tetap di JP yang dipilih (default: JP terakhir).

   HARI: kokurikuler, literasi, dan numerasi HANYA boleh Senin–Kamis (HARI_KHUSUS).
   Mapel reguler boleh di semua hari terpilih; hari Jumat sedikit diutamakan untuk reguler
   supaya slot Senin–Kamis tersisa untuk kokurikuler, literasi, dan numerasi.

   PERBAIKAN OTOMATIS (ejection): sesi reguler yang tidak mendapat slot mencoba menggeser SATU
   sesi reguler lain yang menghalangi ke slot lain. Bila yang digeser tidak punya tempat, dikembalikan.
   Percobaan acak dilakukan hingga 500 kali; berhenti begitu semua sesi mendapat tempat.

   MAPEL AGAMA: semua mapel yang namanya memuat "agama" (Pendidikan Agama Islam, Hindu, dst.)
   dijadwalkan di JAM YANG SAMA untuk satu kelas, memakai SATU kode mapel, dan di jadwal induk
   tampil seperti A/2/4 (A = agama, 2 dan 4 = kode guru). Kode mapel dan kode guru dibuat
   otomatis; tidak ada yang perlu diisi manual. JP agama juga dipecah dengan aturan di atas.

   Unduh PDF: tiap tab dicetak ke A4 landscape, SATU kertas per halaman. Isi diskalakan otomatis
   (zoom dihitung dari ukuran isi dan ukuran area cetak) sehingga tidak pernah pindah ke halaman lain.

   Tata letak Jadwal induk (3 kolom):
     kolom 1 = tabel hari (kiri)
     kolom 2 = tabel hari (kanan) -> Kode guru -> Catatan -> Tanda tangan
     kolom 3 = Keterangan (kode mapel)

   Ketergantungan (global, dimuat dari file lain):
     - jalankanBatch()  -> admin-akademik.js
     - DB, opts, fs, esc, toast, bukaModal, tutupModal, sid, urutKelas, HARI_SEK, AKTIF,
       KATEGORI_MAPEL (opsional) -> helper.js / util.js
     - CSS: .wkt-tbl dan .wkt-ist (akademik-jadwal.css). Gaya khusus hasil (.sj-*) disisipkan
       otomatis oleh file ini.
===================================================== */
const AdmSusunJadwal = {

  async susunJadwal() {

    /* =====================================================
       DATA DASAR
       ===================================================== */

    /* =====================================================
       CACHE & EFISIENSI FIRESTORE
       C hidup di objek AdmSusunJadwal, jadi tetap ada saat pengguna berpindah halaman
       dan kembali ke halaman ini (tanpa reload browser).
       ===================================================== */
    const TTL_MASTER = 10 * 60 * 1000,   /* mapel, penugasan, guru, users, tanda tangan */
      TTL_TAMPIL = 5 * 60 * 1000,        /* jadwal & draf untuk tampilan */
      TTL_AMAN = 60 * 1000,              /* sebelum menulis/menghapus: data tidak boleh lebih tua dari ini */
      C = (AdmSusunJadwal._c = AdmSusunJadwal._c || {}),
      uidSkr = () => {
        try {
          const cu = (typeof auth !== 'undefined' && auth && auth.currentUser) ||
            (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser);
          return cu ? cu.uid : '';
        } catch (e) { return ''; }
      };

    /* akun berganti -> cache lama tidak boleh terbaca akun baru */
    if (C.uid !== uidSkr()) {
      Object.keys(C).forEach(k => delete C[k]);
      C.uid = uidSkr();
    }

    /* data dasar lewat cache pusat Memo (TTL + satu kali baca untuk permintaan bersamaan + invalidasi otomatis saat menulis) */
    const ambil = (k, fn, ttl = TTL_MASTER) =>
        Memo.ambilTTL('sj:' + k, ttl, fn, false, { deps: k === 'ttd' ? ['sekolah', 'users'] : k === 'guru' ? ['users'] : [k] }),
      /* dua dokumen dianggap sama bila semua field (selain id & dibuat) sama */
      ABAI = new Set(['id', 'dibuat']),
      sama = (a, b) => {
        if (!a || !b) return false;
        const ka = Object.keys(a).filter(k => !ABAI.has(k)),
          kb = Object.keys(b).filter(k => !ABAI.has(k));
        return ka.length === kb.length && ka.every(k => k in b && JSON.stringify(a[k]) === JSON.stringify(b[k]));
      },
      tanpaId = ({ id, ...r }) => r;
    /* setelah jadwal berlaku berubah: cache jadwal dibuang. Jurnal yang harus diisi dihitung langsung dari Jadwal
       (assets/js/jurnal-jadwal.js), jadi admin dan guru otomatis melihat jadwal terbaru tanpa menulis dokumen tugas. */
    const selaraskanJurnal = () => { Memo.buang('jadwal'); };
    /* SEMUA data jadwal mengikuti Penugasan Terpadu: guru, kelas, dan mapel diambil dari
       penugasan. Hanya mapel berkategori di KAT_JADWAL yang dijadwalkan. */
    const KAT_JADWAL = ['Mata Pelajaran'],
      KAT_ADA = typeof KATEGORI_MAPEL !== 'undefined' ? KATEGORI_MAPEL : ['Mata Pelajaran'],
      kategoriDari = {},
      jpMapel = {};

    /* satu kali baca paralel (di-cache); users dipakai bersama oleh nama guru dan tanda tangan */
    const [mapelL, penugasanL, guruO, usersL] = await Promise.all([
      ambil('mapel', () => DB.list('mapel')),
      ambil('penugasan', () => DB.list('penugasan')),
      ambil('guru', () => opts('@guru')),
      ambil('users', () => DB.list('users'))
    ]);

    /* JP per minggu diambil dari data Mapel (nama field dicoba berurutan: jp, jpMinggu, jamPerMinggu, ...) */
    mapelL.filter(x => x.nama).forEach(x => {
      if (!kategoriDari[x.nama]) kategoriDari[x.nama] = KAT_ADA.includes(x.kategori) ? x.kategori : 'Mata Pelajaran';
      if (!jpMapel[x.nama]) {
        const n = [x.jp, x.jpMinggu, x.jamPerMinggu, x.jam_per_minggu, x.jamMinggu, x.jam, x.alokasi]
          .map(Number).find(q => q > 0);
        if (n) jpMapel[x.nama] = n;
      }
    });

    const PN = penugasanL.filter(x =>
        x.jenis != 'wali_siswa' && x.kelas && x.mapel && x.guruId &&
        pnBerlaku(x) &&
        KAT_JADWAL.includes(kategoriDari[x.mapel] || 'Mata Pelajaran')),
      GN = {};
    guruO.forEach(([u, n]) => GN[u] = n);
    usersL.forEach(g => { if (g.uid && g.nama) GN[g.uid] = g.nama; });
    PN.forEach(x => { if (!GN[x.guruId]) GN[x.guruId] = x.guru || x.guruId; });

    /* mapel agama (Islam, Hindu, dst.): satu slot per kelas, satu kode (A/2/4).
       Dokumen entri agama memakai id yang menyertakan nama mapel, supaya beberapa guru agama
       bisa berada di slot (hari+jam+kelas) yang sama tanpa saling menimpa. */
    const AGAMA = /agama/i,
      idJ = x => idEnt('j', x) + (AKTIF.sem == 'Genap' ? '_genap' : ''),   /* Genap tidak menimpa Ganjil */
      idEnt = (pre, x) => x.agama
        ? sid(pre, x.hari, x.jam, x.kelas + '-' + x.mapel)
        : sid(pre, x.hari, x.jam, x.kelas);

    /* =====================================================
       DATA TANDA TANGAN JADWAL INDUK
       - Kepala sekolah, kota, nama sekolah <- Pengaturan > Profil Sekolah  (sekolah/profil: kepala, nipKepala,
                                               desa/kecamatan/kabupaten, nama)
       - Ka. Kurikulum                      <- koleksi users (nama, nip): akun berjabatan "kurikulum"; bila tidak
                                               ada, admin yang sedang login; bila tidak ada, satu-satunya admin.
       Yang tidak ketemu dibiarkan kosong.
       ===================================================== */
    const ambilTTD = async () => {
      const T = { sekolah: '', kota: '', kepsek: '', nipKepsek: '', kur: '', nipKur: '' },
        norm = k => String(k).toLowerCase().replace(/[^a-z]/g, ''),
        tanya = async c => { try { return await DB.list(c); } catch (e) { return []; } },
        profil = [AKTIF],
        pairs = [];

      /* sumber utama: dokumen sekolah/profil (sama dengan halaman Profil Sekolah) */
      let P = {};
      try { P = (typeof getSingle === 'function' ? await getSingle('sekolah', 'profil') : null) || {}; } catch (e) { P = {}; }
      if (!Object.keys(P).length && typeof SEKOLAH !== 'undefined' && SEKOLAH) P = SEKOLAH;
      profil.push(P);

      const kumpul = (o, dalam) => Object.entries(o || {}).forEach(([k, v]) => {
        if (typeof v === 'string' || typeof v === 'number') pairs.push([norm(k), String(v).trim()]);
        else if (v && typeof v === 'object' && !Array.isArray(v) && dalam < 2) kumpul(v, dalam + 1);
      });
      profil.forEach(d => kumpul(d, 0));

      /* koleksi cadangan dipindai HANYA bila Profil Sekolah belum lengkap (hemat reads), maksimal sekali */
      let sudahPindai = false;
      const pindai = async () => {
        if (sudahPindai) return;
        sudahPindai = true;
        for (const c of ['pengaturan', 'profil', 'profil_sekolah', 'sekolah', 'settings', 'config'])
          (await tanya(c)).forEach(d => kumpul(d, 0));
      };
      if (!(P.nama && P.kepala && P.nipKepala && (P.desa || P.kecamatan || P.kabupaten))) await pindai();

      const cari = (ya, tidak) => {
        const q = pairs.find(([k, v]) => v && ya.test(k) && !(tidak && tidak.test(k)));
        return q ? q[1] : '';
      };
      T.sekolah = P.nama || cari(/^(namasekolah|sekolah|namainstansi)$/);
      T.kota = P.desa || P.kecamatan || P.kabupaten || cari(/^(kota|kabupaten|kotakabupaten|kotasekolah|tempat)$/);
      T.kepsek = P.kepala || cari(/(kepsek|kepalasekolah|kepala)/, /nip|ttd|foto|stempel|logo|jabatan|gelar|nik|alamat|telp|hp/);
      T.nipKepsek = P.nipKepala || cari(/nip.*(kepsek|kepala)|(kepsek|kepala).*nip/);

      const orang = [...usersL, ...(await tanya('admin'))],
        jab = d => norm([d.jabatan, d.tugas, d.role, d.peran, d.level, d.keterangan].filter(Boolean).join(' '));

      /* akun admin yang sedang login (yang menyusun jadwal) */
      let aku = null;
      try {
        const cu = (typeof auth !== 'undefined' && auth && auth.currentUser) || firebase.auth().currentUser;
        if (cu) {
          aku = orang.find(d => d.uid === cu.uid || d.id === cu.uid) || null;
          if (!aku) {
            const sn = await fs.collection('users').doc(cu.uid).get();
            if (sn.exists) aku = sn.data();
          }
        }
      } catch (e) { aku = null; }

      /* urutan: akun berjabatan kurikulum -> admin yang sedang login -> satu-satunya akun admin */
      let kur = orang.find(d => d.nama && /kurikulum/.test(jab(d)));
      if (!kur && aku && aku.nama) kur = aku;
      if (!kur) {
        const ad = orang.filter(d => d.nama && /admin/.test(jab(d)));
        if (ad.length === 1) kur = ad[0];
      }
      if (kur) {
        T.kur = kur.nama || '';
        T.nipKur = kur.nip || kur.NIP || kur.nuptk || '';
      } else {
        await pindai();
        T.kur = cari(/kurikulum/, /nip|ttd|jabatan|foto/);
        T.nipKur = cari(/nip.*kurikulum|kurikulum.*nip/);
      }
      return T;
    };
    const TTD = await ambil('ttd', ambilTTD).catch(() => ({ sekolah: '', kota: '', kepsek: '', nipKepsek: '', kur: '', nipKur: '' }));

    /* Jam pelajaran: "07.30-08.50" (mulai-selesai). Terima juga 7:30 - 8:50 */
    const jamNorm = s => {
      const m = String(s || '').trim().match(/^(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})$/);
      if (!m) return null;
      const [h1, m1, h2, m2] = [+m[1], +m[2], +m[3], +m[4]],
        p = n => String(n).padStart(2, '0');
      if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return null;
      if (h2 * 60 + m2 <= h1 * 60 + m1) return null;
      return `${p(h1)}.${p(m1)}-${p(h2)}.${p(m2)}`;
    };

    /* =====================================================
       GAYA TAMPILAN HASIL (disisipkan sekali)
       ===================================================== */
    const GAYA_SJ = `
        /* style.css membatasi main{max-width:1300px}; halaman ini dilebarkan penuh (hanya saat halaman ini tampil) */
        #main:has(.sj-wide){max-width:none}
        .sj-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
        .sj-sc{overflow-x:auto;border:1px solid rgba(128,128,128,.35);border-radius:8px;padding:6px}
        .sj-sc h4{margin:6px 4px}
        .sj-paper{background:#fff;color:#111;padding:14px 16px 20px;min-width:1400px;font:12px/1.25 Calibri,"Segoe UI",Arial,sans-serif}
        .sj-kop{border-bottom:3px double #2b2b2b;padding-bottom:6px;margin-bottom:8px;text-align:center}
        .sj-kop b{display:block;font-size:17px;line-height:1.3}
        .sj-mg{display:grid;grid-template-columns:1fr 1fr 250px;gap:10px;align-items:start}
        /* !important: style.css punya tr:last-child td{border-bottom:0} yang menghapus garis bawah */
        .sj-mt{border-collapse:collapse;width:100%;border:1px solid #2b2b2b}
        .sj-mt th,.sj-mt td{border:1px solid #2b2b2b!important;padding:2px 3px;font-size:12px;text-align:center;white-space:nowrap;color:#111;background:transparent;border-radius:0!important}
        .sj-mt th{background:#cfe0f1;font-weight:600}
        .sj-mt td.hr{font-weight:600}
        .sj-mt td.sp{font-size:12.5px}
        .sj-mt td.r{color:#9b2226}
        .sj-mt td.l{text-align:left;white-space:normal;padding-left:5px}
        .sj-mt tr.d1>td{border-top:2px solid #2b2b2b!important}
        .sj-mt.kg td{padding:1px 3px;font-size:11px}
        .sj-mt.kg td.l{white-space:nowrap}
        .sj-cat{margin-top:12px;font-size:12.5px;color:#111;line-height:1.5}
        .sj-ttd{display:grid;grid-template-columns:1fr 1fr;text-align:center;margin-top:12px;font-size:12.5px;color:#111}
        .sj-sps{height:46px}
        .sj-ist td{background:rgba(128,128,128,.14);font-style:italic}
        .sj-k{background:rgba(31,111,92,.22);font-weight:600}
        .sj-tbl{min-width:640px}
        .sj-tbl small{display:block;font-size:11px;opacity:.7}`;

    if (!document.getElementById('sj-style')) {
      const st = document.createElement('style');
      st.id = 'sj-style';
      st.textContent = GAYA_SJ;
      document.head.appendChild(st);
    }

    /* =====================================================
       UNDUH PDF KERTAS A4 (SATU KERTAS PER HALAMAN)
       Membuka dialog cetak dengan ukuran kertas A4 sudah terpasang; pilih "Simpan sebagai PDF".
       orientasi: 'landscape' atau 'portrait'.
       badan: HTML berisi satu atau lebih <div class="hal"> (satu .hal = satu kertas).
              Atribut data-w pada .hal = lebar rancangan isi (px); bila kosong dipakai lebar area cetak.
       Tiap .hal dikunci setinggi satu area cetak, lalu isinya diperkecil otomatis (zoom) sampai
       lebar DAN tinggi muat, sehingga tidak ada isi yang pindah ke halaman lain.
       ===================================================== */
    const cetakPDF = (judul, badan, orientasi) => {
      const land = orientasi === 'landscape',
        mar = land ? 6 : 12,
        PW = (land ? 297 : 210) - mar * 2,        /* lebar area cetak (mm) */
        PH = (land ? 210 : 297) - mar * 2 - 1,    /* tinggi area cetak (mm), -1 sebagai pengaman */
        ukuranA4 = land ? '297mm 210mm' : '210mm 297mm',   /* A4 dalam mm: lebih pasti daripada kata "A4" */
        css = `@page{size:${ukuranA4};margin:${mar}mm}
          *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
          html,body{margin:0;padding:0;background:#fff;color:#111;font:12px/1.35 Calibri,"Segoe UI",Arial,sans-serif}
          h3{margin:0 0 8px;font-size:15px}
          table.tbl{border-collapse:collapse;width:100%}
          .tbl th,.tbl td{border:1px solid #444;padding:4px 6px;text-align:center;font-size:11px;vertical-align:middle;color:#111}
          .tbl th{background:#dfe8f3;font-weight:700}
          .tbl small{display:block;font-size:10px;color:#555}
          .hint{color:#555;font-size:10px}.low{color:#b00020}
          .hal{width:${PW}mm;height:${PH}mm;overflow:hidden;margin:0 auto;page-break-after:always;break-after:page}
          .hal:last-child{page-break-after:auto;break-after:auto}
          .sj-paper{min-width:0;width:100%;padding:0}
          .sj-sc{border:0;padding:0}
          .sj-mt th,.sj-mt td{padding:1px 3px;font-size:11px;line-height:1.15}
          .sj-kop b{font-size:15px}
          .sj-kop{margin-bottom:6px}
          .sj-cat,.sj-ttd{font-size:11px;margin-top:8px}
          .sj-sps{height:32px}`,
        f = document.createElement('iframe');

      /* iframe berukuran A4 landscape sungguhan (96 dpi), disembunyikan di luar layar,
         supaya ukuran kertas dan pengukuran isi terbaca dengan benar */
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:1123px;height:794px;border:0';
      document.body.appendChild(f);

      /* beberapa browser membaca ukuran kertas dari dokumen utama, jadi dipasang juga di sini (sementara) */
      const sp = document.createElement('style');
      sp.id = 'sj-page';
      sp.textContent = `@page{size:${ukuranA4};margin:${mar}mm}`;
      document.head.appendChild(sp);

      const d = f.contentWindow.document;
      d.open();
      d.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>${GAYA_SJ}${css}</style></head><body>${badan}</body></html>`);
      d.close();

      setTimeout(() => {
        try {
          /* skala otomatis: tiap .hal (= 1 kertas) diperkecil sampai lebar DAN tinggi muat */
          d.querySelectorAll('.hal').forEach(h => {
            const W = h.clientWidth,
              H = h.clientHeight,
              dw = +h.dataset.w || W,
              fit = d.createElement('div');
            fit.style.width = dw + 'px';
            while (h.firstChild) fit.appendChild(h.firstChild);
            h.appendChild(fit);
            const s = Math.min(W / dw, H / (fit.offsetHeight || 1), 1) * 0.98;
            fit.style.zoom = s;
          });
          f.contentWindow.focus();
          f.contentWindow.print();
        } catch (e) { toast('Gagal membuka jendela cetak: ' + e.message, false); }
        setTimeout(() => { f.remove(); sp.remove(); }, 60000);
      }, 400);
      toast('Di jendela cetak, pilih "Simpan sebagai PDF" (kertas A4 sudah terpasang).');
    };

    /* =====================================================
       KERANGKA HALAMAN
       ===================================================== */
    const v = document.getElementById('main'),
      $ = id => document.getElementById(id);
    let rows = [];

    /* pembacaan terpusat: jadwal berlaku dan draf. maxUmur = umur cache tertinggi yang boleh dipakai (ms) */
    const muatRows = async maxUmur => {
        if (C.rows && Date.now() - C.rows.t < maxUmur) { rows = C.rows.v; return rows; }
        const v = await DB.list('jadwal');
        C.rows = { t: Date.now(), v };
        rows = v;
        return v;
      },
      muatDraf = async maxUmur => {
        if (C.draf && Date.now() - C.draf.t < maxUmur) return C.draf.v;
        const v = await DB.list('jadwal_draf');
        C.draf = { t: Date.now(), v };
        C.drafAda = { t: Date.now(), v: v.some(x => x.id === '_meta') };
        return v;
      },
      /* setelah menulis draf: cache lokal diperbarui dari data yang baru ditulis, tanpa baca ulang */
      setDraf = v => {
        C.draf = { t: Date.now(), v };
        C.drafAda = { t: Date.now(), v: v.some(x => x.id === '_meta') };
      },
      /* status draf: pakai cache; bila belum ada cukup baca SATU dokumen (_meta) */
      statusDraf = async () => {
        if (C.draf && Date.now() - C.draf.t < TTL_MASTER) return C.draf.v.some(x => x.id === '_meta');
        if (C.drafAda && Date.now() - C.drafAda.t < TTL_MASTER) return C.drafAda.v;
        const sn = await fs.collection('jadwal_draf').doc('_meta').get();
        C.drafAda = { t: Date.now(), v: sn.exists };
        return sn.exists;
      };

    await muatRows(TTL_TAMPIL);

    const api = {
      rows: () => rows,
      /* dipanggil sebelum operasi tulis/hapus: pastikan data jadwal tidak lebih tua dari 1 menit */
      segarkan: () => muatRows(TTL_AMAN),
      /* perbarui daftar jadwal lokal sesuai yang baru ditulis/dihapus (tanpa membaca ulang koleksi) */
      patch: (hapusIds, tulisDocs) => {
        const h = new Set(hapusIds),
          t = new Set(tulisDocs.map(d => d.id));
        rows = rows.filter(r => !h.has(r.id) && !t.has(r.id)).concat(tulisDocs);
        if (C.rows) C.rows.v = rows;
        return ringkas();
      }
    };

    v.innerHTML = `<div class="box sj-wide" style="max-width:none;width:100%"><h4>Susun Jadwal Pelajaran</h4>
      <div class="alat">
        <button class="btn" id="sa">Susun jadwal otomatis (draf)</button>
        <button class="btn2" id="sd">Draf jadwal</button>
        <button class="btn2 ghost" id="sb">Tambah jadwal per guru</button>
        <button class="btn2 ghost" id="sm">Muat ulang data</button>
      </div>
      <p class="hint"><b>Susun jadwal otomatis</b> membuka pengaturan di bawah ini, lalu membuat jadwal semua kelas dari Penugasan Terpadu dan menyimpannya sebagai <b>draf</b> (belum tampil di Jadwal Pelajaran). Buka <b>Draf jadwal</b> untuk memeriksa; jadwal baru berlaku setelah Anda klik <b>Terapkan jadwal</b> di tab <b>Jadwal induk</b>. Draf tetap tersimpan setelah diterapkan. <b>Tambah jadwal per guru</b>: pilih guru, lalu jam dan penugasannya saja.</p>
      <div id="sr"></div>
      <div id="zona"></div></div>`;

    const ringkas = async () => {
      const ada = await statusDraf();
      $('sr').innerHTML = `<p>Jadwal yang berlaku: <b>${rows.length}</b> jam pelajaran. Draf: <b>${ada ? 'ada (tersimpan)' : 'belum ada'}</b>.</p>`;
    };

    $('sa').onclick = () => otomatis(api);
    $('sd').onclick = () => lihatDraf(api);
    $('sb').onclick = () => bulk(api);
    /* kosongkan cache lalu muat ulang semua data dari Firestore */
    $('sm').onclick = () => {
      const u = C.uid;
      Object.keys(C).forEach(k => delete C[k]);
      C.uid = u;
      AdmSusunJadwal.susunJadwal();
    };
    ringkas();

    /* =====================================================
       TAMBAH JADWAL PER GURU (modal)
       ===================================================== */
    function bulk(api) {
      const guruAda = [...new Set(PN.map(x => x.guruId))]
        .sort((a, b) => String(GN[a]).localeCompare(String(GN[b]), 'id'));
      if (!guruAda.length) return toast('Belum ada Penugasan guru. Atur dulu di Penugasan Terpadu.', false);

      const tugas = g => PN.filter(x => x.guruId == g)
          .sort((a, b) => urutKelas(a.kelas, b.kelas) || String(a.mapel).localeCompare(String(b.mapel), 'id')),
        opsTugas = g => tugas(g)
          .map(x => `<option value="${esc(x.kelas + '|' + x.mapel)}">${esc(x.kelas)} — ${esc(x.mapel)}</option>`)
          .join('');

      const baris = g => `<div class="jrow">
        <span class="jamwrap"><input type="time" class="jm1" aria-label="Jam mulai"> – <input type="time" class="jm2" aria-label="Jam selesai"></span>
        <select class="tg"><option value="">— Kelas · Mapel —</option>${opsTugas(g)}</select>
        <button type="button" class="btn2 bahaya hps" aria-label="Hapus baris">&times;</button>
      </div>`;

      const m = bukaModal(`<div class="bt-head"><h3>Tambah jadwal per guru</h3><button class="btn2" id="jx">Tutup</button></div>
        <div class="alat">
          <label>Guru<select id="jg">${guruAda.map(g => `<option value="${esc(g)}">${esc(GN[g] || g)}</option>`).join('')}</select></label>
          <label>Hari<select id="jh">${HARI_SEK.map(h => `<option>${esc(h)}</option>`).join('')}</select></label>
          <button class="btn2" id="jb">+ Baris</button><button class="btn2" id="jb5">+ 5 baris</button>
        </div>
        <p class="hint" id="jinfo"></p>
        <div id="jr"></div>
        <p><small>Pilihan kelas dan mapel hanya yang ditugaskan ke guru tersebut di Penugasan Terpadu. Isi jam mulai dan selesai (mis. 07.30 – 08.50). Jadwal yang sama (hari+jam+kelas) akan diganti.</small></p>
        <div class="alat"><button class="btn" id="js">Simpan semua</button></div>`, 980);

      const jr = m.querySelector('#jr'),
        guruSkr = () => m.querySelector('#jg').value,
        infoGuru = () => {
          const n = tugas(guruSkr()).length;
          m.querySelector('#jinfo').textContent = `${GN[guruSkr()] || ''}: ${n} penugasan (kelas · mapel) dari Penugasan Terpadu.`;
        };

      jr.innerHTML = baris(guruSkr()).repeat(3);
      infoGuru();

      m.querySelector('#jx').onclick = tutupModal;
      m.querySelector('#jb').onclick = () => jr.insertAdjacentHTML('beforeend', baris(guruSkr()));
      m.querySelector('#jb5').onclick = () => jr.insertAdjacentHTML('beforeend', baris(guruSkr()).repeat(5));
      m.querySelector('#jg').onchange = () => {
        jr.querySelectorAll('.tg').forEach(sl => {
          const cur = sl.value;
          sl.innerHTML = `<option value="">— Kelas · Mapel —</option>${opsTugas(guruSkr())}`;
          if ([...sl.options].some(o => o.value === cur)) sl.value = cur;
        });
        infoGuru();
      };
      jr.addEventListener('click', e => {
        if (e.target.classList.contains('hps')) e.target.closest('.jrow').remove();
      });

      m.querySelector('#js').onclick = async () => {
        const g = guruSkr(),
          hari = m.querySelector('#jh').value,
          baru = [];

        for (const r of jr.querySelectorAll('.jrow')) {
          const a = r.querySelector('.jm1').value,
            z = r.querySelector('.jm2').value,
            tg = r.querySelector('.tg').value;

          if (!a && !z && !tg) continue;
          if (!a || !z || !tg) return toast('Lengkapi jam mulai, jam selesai, dan kelas · mapel pada setiap baris yang diisi.', false);
          const jam = jamNorm(`${a}-${z}`);
          if (!jam) return toast(`Jam selesai harus setelah jam mulai (${a} – ${z}).`, false);

          const i = tg.indexOf('|'),
            mp = tg.slice(i + 1);
          baru.push({
            hari, jam, kelas: tg.slice(0, i), mapel: mp, guruId: g, guru: GN[g] || '',
            ...(AGAMA.test(mp) ? { agama: true } : {})
          });
        }
        if (!baru.length) return toast('Belum ada baris yang diisi.', false);

        /* data jadwal dipastikan tidak lebih tua dari 1 menit sebelum menimpa/menghapus */
        try { await api.segarkan(); } catch (er) { return toast('Gagal memuat jadwal: ' + er.message, false); }
        const lama = api.rows(),
          /* mapel agama: guru ikut dalam kunci, supaya guru agama lain di slot yang sama tidak terhapus */
          kunci = x => [x.hari, x.jam, x.kelas, AGAMA.test(x.mapel) ? x.guruId : ''].join('|'),
          kb = new Set(baru.map(kunci));

        const jamKembar = baru.find((x, i) => baru.some((y, j) => j != i && y.jam == x.jam));
        if (jamKembar) return toast(`${GN[g] || 'Guru'} tidak bisa mengajar dua kelas pada jam ${jamKembar.jam}.`, false);

        const sisa = lama.filter(x => !kb.has(kunci(x))),
          bentrok = baru.filter(x => sisa.some(y => y.hari == x.hari && y.jam == x.jam && y.guruId == x.guruId && y.kelas != x.kelas));
        if (bentrok.length && !(await SAKTIUI.confirm(`${bentrok.length} entri membuat ${GN[g] || 'guru'} mengajar di dua kelas pada jam yang sama (mis. ${hari} jam ${bentrok[0].jam}). Tetap simpan?`))) return;

        /* id dokumen deterministik: dokumen yang sama cukup ditimpa (set), tidak dihapus lalu dibuat ulang;
           dokumen yang isinya identik dilewati */
        const idBaru = new Set(baru.map(x => idJ(x))),
          byId = new Map(lama.map(r => [r.id, r])),
          hapusRow = lama.filter(x => kb.has(kunci(x)) && !idBaru.has(x.id)),
          tulis = baru.map(x => ({ id: idJ(x), data: x })).filter(d => !sama(byId.get(d.id), d.data));
        if (!hapusRow.length && !tulis.length) {
          tutupModal();
          return toast('Jadwal sudah sama dengan yang tersimpan, tidak ada yang ditulis.');
        }

        try {
          const kini = Date.now(),
            isi = tulis.map(d => ({ id: d.id, ...d.data, ta: AKTIF.ta, sem: AKTIF.sem, dibuat: kini }));
          await jalankanBatch([
            ...hapusRow.map(x => b => b.delete(fs.collection('jadwal').doc(x.id))),
            ...isi.map(x => b => b.set(fs.collection('jadwal').doc(x.id), tanpaId(x)))
          ]);
          tutupModal();
          toast(`${baru.length} jadwal tersimpan` + (baru.length > tulis.length ? ` (${baru.length - tulis.length} tidak berubah, tidak ditulis ulang)` : ''));
          api.patch(hapusRow.map(x => x.id), isi); selaraskanJurnal();
        } catch (er) {
          toast('Gagal menyimpan: ' + er.message, false);
        }
      };
    }

    /* =====================================================
       HELPER: HITUNG SLOT JAM PELAJARAN PER HARI
       cfg = {
         dur: 40,                                   // menit per JP
         hari: [{hari, masuk:'07:00', pulang:'15:40', pn:'Upacara Bendera', pm:40, ekj:-1, ekDur:45}],
                                                   // ekj = ekskul di JP ke-n (0 = tidak ada, -1 = JP terakhir)
                                                   // ekDur = durasi JP ekskul (menit)
         ist:  [{p:3, l:30}, {p:6, l:45}],           // istirahat setelah JP ke-p, lama l menit
         istPerHari: {Senin: [{p:3, l:30}, ...]}     // (opsional) istirahat khusus hari tertentu
       }
       Hasil: { slots:[{hari, jam:'07.40-08.20', ke:1, blok:0}], per:{Senin:{jp, total, ekskulJ, ekskul, baris:[...]}}, err:'' }
       blok = jumlah istirahat yang sudah dilewati sebelum JP itu (dipakai agar blok JP berurutan
       tidak terpotong istirahat).
       JP yang dipilih untuk ekskul tidak dijadwalkan pelajaran. (eks:true lama dibaca sebagai JP terakhir)
       ===================================================== */
    const buatSlot = cfg => {
      const tm = s => { const q = String(s || '').split(':'); return (+q[0] || 0) * 60 + (+q[1] || 0); },
        p2 = n => String(n).padStart(2, '0'),
        fm = n => `${p2(Math.floor(n / 60))}.${p2(n % 60)}`,
        slots = [],
        per = {};

      for (const d of cfg.hari) {
        /* istirahat: pakai pengaturan khusus hari itu bila ada, kalau tidak pakai pengaturan umum */
        const ist = (cfg.istPerHari?.[d.hari] || cfg.ist || [])
          .slice()
          .sort((a, b) => a.p - b.p);

        for (let i = 1; i < ist.length; i++)
          if (ist[i].p === ist[i - 1].p) return { err: 'Dua istirahat tidak boleh setelah JP yang sama.' };

        const s = tm(d.masuk),
          e = tm(d.pulang),
          pm = Math.max(0, +d.pm || 0);
        if (!(e > s + pm)) return { err: `${d.hari}: jam pulang harus setelah jam masuk + kegiatan pagi.` };

        const ekj = d.ekj !== undefined ? +d.ekj : (d.eks ? -1 : 0),
          ekDur = Math.max(0, +d.ekDur || 0),
          baris = [],
          daftar = [];

        let t = s + pm,
          blok = 0,
          ekskulJ = 0;

        if (pm > 0) baris.push({ k: 'pagi', nama: d.pn, jam: `${fm(s)}-${fm(s + pm)}` });

        /* tambah satu JP ke daftar dan baris */
        const tambahJP = (j, awal, akhir) => {
          const jam = `${fm(awal)}-${fm(akhir)}`;
          daftar.push({ j, jam, blok });
          baris.push({ k: 'jp', j, jam });
        };

        for (let j = 1; j <= 30; j++) {

          /* ekskul di JP terakhir: sisakan waktu untuk durasi ekskul */
          if (ekj === -1 && t + cfg.dur + ekDur > e) {
            if (ekDur > 0 && t + ekDur <= e) {
              ekskulJ = j;
              tambahJP(j, t, t + ekDur);
              t += ekDur;
            }
            break;
          }

          const isEkskul = ekj === j,
            lama = isEkskul ? ekDur : cfg.dur;

          if (isEkskul && lama <= 0) break;
          if (t + lama > e) break;

          tambahJP(j, t, t + lama);
          t += lama;

          if (isEkskul) {
            ekskulJ = j;
            break;
          }

          const b = ist.find(x => x.p === j);
          if (b && b.l > 0) {
            baris.push({ k: 'ist', jam: `${fm(t)}-${fm(t + b.l)}` });
            t += b.l;
            blok++;
          }
        }

        const sedia = daftar.filter(x => x.j !== ekskulJ);
        sedia.forEach(x => slots.push({ hari: d.hari, jam: x.jam, ke: x.j, blok: x.blok }));

        per[d.hari] = {
          jp: sedia.length,
          total: daftar.length,
          ekskulJ,
          ekskul: ekskulJ > 0,
          baris
        };
      }
      return { slots, per, err: '' };
    };

    /* =====================================================
       TAMPILAN HASIL BERTAB (dipakai pratinjau DAN draf)
       wadah  : elemen tempat tabel digambar
       D      : { waktu:{dur,hari,ist,istPerHari,pelaksana}, kelas:[...], ents:[{hari,jam,kelas,mapel,guruId,guru}] }
       tombol : [{label, cls, fn, tab?}] tombol aksi di bawah tabel; bila `tab` diisi
                (mis. 'induk') tombol hanya muncul di tab itu. Tombol Unduh selalu ada
                untuk tiap tab.
       ===================================================== */
    function tampilHasil(wadah, D, tombol) {
      const W = buatSlot(D.waktu);
      if (W.err) { wadah.innerHTML = `<p class="low">${esc(W.err)}</p>`; return; }

      const hs = D.waktu.hari.map(d => d.hari),
        ents = D.ents,
        kelas = D.kelas,
        K = kelas.length,
        SPX = /literasi|numerasi/i,
        gNama = g => GN[g] || g,
        guruIds = [...new Set(ents.map(x => x.guruId).filter(Boolean))]
          .sort((a, b) => String(gNama(a)).localeCompare(String(gNama(b)), 'id')),
        /* satu slot (hari+jam+kelas) bisa berisi beberapa entri: mapel agama beda guru */
        peta = new Map(),
        getAll = (h, j, k) => peta.get([h, j, k].join('|')) || [],
        jamTampil = s => String(s).replace('-', ' - '),
        jamKe = (h, j) => {
          const b = W.per[h].baris.find(x => x.k === 'jp' && x.j === j);
          return b ? b.jam : '';
        },
        barisHari = h => {
          const b = W.per[h].baris.slice();
          while (b.length && b[b.length - 1].k === 'ist') b.pop();
          return b;
        },
        ref = hs.reduce((a, h) => barisHari(h).length > barisHari(a).length ? h : a, hs[0]);

      ents.forEach(x => {
        const q = [x.hari, x.jam, x.kelas].join('|');
        if (!peta.has(q)) peta.set(q, []);
        peta.get(q).push(x);
      });

      /* ----- kode mapel (huruf) dan kode guru (angka) untuk Jadwal induk ----- */
      const ORD = [/agama/, /pancasila|ppkn|pkn/, /indonesia/, /matemat/, /\bipa\b/, /\bips\b/, /inggris/, /seni/, /pjok|penjas|jasmani/, /informatika/],
        HURUF = 'ABCDEFGHIJMOPQRSTUVWXYZ',
        namaMapel = [...new Set(ents.filter(x => !x.kok).map(x => x.mapel))],
        reg = namaMapel.filter(n => !SPX.test(n)).map(n => {
          const s = n.toLowerCase();
          let r = 100;
          for (let k = 0; k < ORD.length; k++) if (ORD[k].test(s)) { r = k; break; }
          return { n, r };
        }).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n, 'id')),
        cm = {};

      /* semua mapel agama memakai SATU huruf; mapel lain mendapat huruf berikutnya */
      let idx = 0,
        hAg = null;
      reg.forEach(a => {
        if (AGAMA.test(a.n)) {
          if (hAg === null) { hAg = idx < HURUF.length ? HURUF[idx] : 'M' + idx; idx++; }
          cm[a.n] = hAg;
        } else {
          cm[a.n] = idx < HURUF.length ? HURUF[idx] : 'M' + idx;
          idx++;
        }
      });
      namaMapel.forEach(n => {
        if (/literasi/i.test(n)) cm[n] = 'L';
        else if (/numerasi/i.test(n)) cm[n] = 'N';
      });

      /* singkatan mapel: K.Ag, K.Panc, K.MTK, ... (untuk kokurikuler) */
      const shortOf = n => {
        const s = String(n).toLowerCase();
        if (/agama/.test(s)) return 'Ag';
        if (/pancasila|ppkn|pkn/.test(s)) return 'Panc';
        if (/matemat/.test(s)) return 'MTK';
        if (/indonesia/.test(s)) return 'Bindo';
        if (/inggris/.test(s)) return 'Bing';
        if (/\bipa\b/.test(s)) return 'IPA';
        if (/\bips\b/.test(s)) return 'IPS';
        if (/seni/.test(s)) return 'SB';
        if (/pjok|penjas|jasmani/.test(s)) return 'PJOK';
        if (/informatika/.test(s)) return 'Inf';
        return String(n).replace(/[^A-Za-z]/g, '').slice(0, 4);
      };
      const asalKok = e => e.mapelAsal || String(e.mapel).replace(/^Kokurikuler\s+/i, ''),
        kode = e => {
          if (!e) return '';
          if (SPX.test(e.mapel)) return cm[e.mapel] || '';
          const gi = guruIds.indexOf(e.guruId),
            g = '/' + (gi >= 0 ? gi + 1 : '?');
          return e.kok ? 'K.' + shortOf(asalKok(e)) + g : (cm[e.mapel] || '') + g;
        };

      /* satu sel jadwal: agama digabung jadi A/2/4 (huruf + kode semua guru agama di slot itu);
         selain agama memakai kode biasa */
      const kodeSel = list => {
          if (!list.length) return '';
          const a = list[0];
          if (!a.agama) return kode(a);
          const nm = [...new Set(list.map(e => guruIds.indexOf(e.guruId) + 1).filter(n => n > 0))]
            .sort((p, q) => p - q);
          return (a.kok ? 'K.Ag' : (cm[a.mapel] || '')) + nm.map(n => '/' + n).join('');
        },
        /* baris Keterangan untuk agama: A = Pendidikan Agama (Islam: guru 2, Hindu: guru 4) */
        ketAgama = () => {
          const L = namaMapel.filter(n => AGAMA.test(n));
          if (!L.length) return '';
          const isi = L.map(n => {
            const nm = [...new Set(ents.filter(e => e.mapel === n && !e.kok).map(e => guruIds.indexOf(e.guruId) + 1).filter(x => x > 0))]
              .sort((p, q) => p - q);
            return `${esc(n.replace(/^pendidikan\s+agama\s*/i, '') || n)}: guru ${nm.join(', ') || '-'}`;
          }).join('<br>');
          return `<tr><td>${esc(cm[L[0]])}</td><td class="l">Pendidikan Agama<br><small>${isi}</small></td></tr>`;
        };

      /* ----- tab: Jadwal induk ----- */
      const tabelHari = ds => {
        let h = `<table class="sj-mt"><thead><tr><th rowspan="2">HARI</th><th rowspan="2"></th><th rowspan="2">JAM</th><th colspan="${K}">KELAS</th></tr><tr>${kelas.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>`;
        ds.forEach(d => {
          const per = W.per[d],
            rs = barisHari(d);
          rs.forEach((r, i) => {
            h += `<tr${i === 0 ? ' class="d1"' : ''}>`;
            if (i === 0) h += `<td class="hr" rowspan="${rs.length}">${esc(d.toUpperCase())}</td>`;
            if (r.k === 'pagi') {
              h += `<td></td><td>${jamTampil(r.jam)}</td><td class="sp r" colspan="${K}">${esc(r.nama || 'Kegiatan pagi')}</td>`;
            } else if (r.k === 'ist') {
              h += `<td></td><td>${jamTampil(r.jam)}</td><td class="sp" colspan="${K}">IST</td>`;
            } else {
              h += `<td>${r.j}</td><td>${jamTampil(r.jam)}</td>`;
              if (r.j === per.ekskulJ) h += `<td class="sp" colspan="${K}">Ekstrakurikuler</td>`;
              else kelas.forEach(k => h += `<td>${esc(kodeSel(getAll(d, r.jam, k)))}</td>`);
            }
            h += '</tr>';
          });
        });
        return h + '</tbody></table>';
      };

      const bagianInduk = () => {
        const sep = Math.ceil(hs.length / 2),
          kiri = hs.slice(0, sep),
          kanan = hs.slice(sep),
          rowsKet =
            reg.filter(a => !AGAMA.test(a.n))
              .map(a => `<tr><td>${esc(cm[a.n])}</td><td class="l">${esc(a.n)}</td></tr>`).join('') +
            ketAgama() +
            reg.filter(a => ents.some(e => e.kok && asalKok(e) === a.n))
              .filter((a, i, arr) => arr.findIndex(b => shortOf(b.n) === shortOf(a.n)) === i)
              .map(a => `<tr><td>K.${esc(shortOf(a.n))}</td><td class="l">Ko Kurikuler ${esc(shortOf(a.n) === 'Ag' ? 'Pendidikan Agama' : a.n)}</td></tr>`).join('') +
            namaMapel.filter(n => /numerasi/i.test(n))
              .map(n => `<tr><td>N</td><td class="l">${esc(n)}</td></tr>`).join('') +
            namaMapel.filter(n => /literasi/i.test(n))
              .map(n => `<tr><td>L</td><td class="l">${esc(n)}</td></tr>`).join(''),
          kg = guruIds.map((g, i) => `<tr><td>${i + 1}</td><td class="l">${esc(gNama(g))}</td></tr>`).join('');

        return {
          kiri: tabelHari(kiri),
          kanan: kanan.length ? tabelHari(kanan) : '',
          kodeGuru: `<table class="sj-mt kg"><thead><tr><th colspan="2">KODE GURU</th></tr></thead><tbody>${kg}</tbody></table>`,
          ket: `<table class="sj-mt"><thead><tr><th colspan="2">KETERANGAN</th></tr></thead><tbody><tr><td colspan="2"><b>KODE MAPEL</b></td></tr>${rowsKet}</tbody></table>`
        };
      };

      /* catatan: siapa yang mengisi jam literasi & numerasi */
      const pel = D.waktu.pelaksana || {},
        catatan = ['Numerasi', 'Literasi'].filter(n => ents.some(e => e.mapel === n))
          .map(n => `${n} dilaksanakan oleh ${pel[n] || (ents.find(e => e.mapel === n) || {}).guru || 'GURU PIKET'}`),
        tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
        blokCatatan = catatan.length
          ? `<div class="sj-cat"><b>Catatan :</b>${catatan.map(c => `<div>- ${esc(c)}</div>`).join('')}</div>`
          : '',
        blokTTD = `<div class="sj-ttd">
          <div><div>&nbsp;</div><div>Kepala Sekolah,</div><div class="sj-sps"></div><div><b>${esc(TTD.kepsek)}</b></div><div>NIP. ${esc(TTD.nipKepsek)}</div></div>
          <div><div>${esc(TTD.kota)}${TTD.kota ? ', ' : ''}${esc(tgl)}</div><div>Ka. Kurikulum,</div><div class="sj-sps"></div><div><b>${esc(TTD.kur)}</b></div><div>NIP. ${esc(TTD.nipKur)}</div></div></div>`,
        namaSekolah = TTD.sekolah || AKTIF.sekolah || '';

      const kop = () => `<div class="sj-kop"><b>JADWAL PELAJARAN</b><b>TAHUN PELAJARAN ${esc(AKTIF.ta || '')}</b>${namaSekolah ? `<b>${esc(namaSekolah)}</b>` : ''}</div>`,
        /* kolom 1: tabel hari kiri | kolom 2: tabel hari kanan -> Kode guru -> Catatan -> TTD | kolom 3: Keterangan */
        induk = () => {
          const b = bagianInduk();
          return `<div class="sj-paper">${kop()}<div class="sj-mg">
            <div>${b.kiri}</div>
            <div>${b.kanan}<div style="margin-top:10px">${b.kodeGuru}</div>${blokCatatan}${blokTTD}</div>
            <div>${b.ket}</div>
          </div></div>`;
        };

      /* ----- tab: Per kelas / Per guru (baris = JP, kolom = hari) ----- */
      const tabelJam = isiSel => {
        const pg = h => (D.waktu.hari.find(x => x.hari === h) || {}).pn || '-';
        let h = `<table class="tbl sj-tbl"><thead><tr><th>Waktu</th><th>JP</th>${hs.map(d => `<th>${esc(d)}</th>`).join('')}</tr></thead><tbody>`;
        barisHari(ref).forEach(r => {
          if (r.k === 'ist') {
            h += `<tr class="sj-ist"><td>${jamTampil(r.jam)}</td><td colspan="${hs.length + 1}">Istirahat</td></tr>`;
            return;
          }
          if (r.k === 'pagi') {
            h += `<tr class="sj-ist"><td>${jamTampil(r.jam)}</td><td>Pagi</td>${hs.map(d => `<td>${W.per[d].baris.some(x => x.k === 'pagi') ? esc(pg(d)) : '-'}</td>`).join('')}</tr>`;
            return;
          }
          h += `<tr><td>${jamTampil(r.jam)}</td><td>${r.j}</td>`;
          hs.forEach(d => {
            const per = W.per[d];
            if (r.j > per.total) {
              h += '<td class="sj-k" style="background:none;font-weight:400;opacity:.6">pulang</td>';
              return;
            }
            if (r.j === per.ekskulJ) {
              h += '<td class="sj-k">Ekstrakurikuler</td>';
              return;
            }
            const jm = jamKe(d, r.j);
            h += `<td>${isiSel(d, jm) || ''}${jm !== r.jam ? `<small>${jamTampil(jm)}</small>` : ''}</td>`;
          });
          h += '</tr>';
        });
        return h + '</tbody></table>' +
          `<p class="hint">Kolom Waktu mengikuti hari ${esc(ref)}; bila jam hari lain berbeda, jamnya ditulis kecil di dalam kotak.</p>`;
      };

      const tabelKelas = k => tabelJam((d, jm) =>
          getAll(d, jm, k).map(e => `${esc(e.mapel)}<small>${esc(e.guru || gNama(e.guruId) || '')}</small>`).join('')),
        tabelGuru = g => tabelJam((d, jm) => {
          const es = ents.filter(x => x.guruId === g && x.hari === d && x.jam === jm);
          return es.map(e => `${esc(e.mapel)}<small>${esc(e.kelas)}</small>`).join('') +
            (es.length > 1 ? '<small class="low"><b>bentrok</b></small>' : '');
        }),
        tabelBeban = () => `<table class="tbl"><thead><tr><th>Guru</th>${hs.map(d => `<th>${esc(d)}</th>`).join('')}<th>Total JP</th></tr></thead><tbody>${
          guruIds.map(g => {
            const per = hs.map(d => ents.filter(x => x.guruId === g && x.hari === d).length),
              tot = per.reduce((a, b) => a + b, 0);
            return `<tr><td>${esc(gNama(g))}</td>${per.map(n => `<td>${n}</td>`).join('')}<td><b>${tot}</b></td></tr>`;
          }).join('')}</tbody></table>`;

      /* ----- unduh PDF A4: satu .hal = satu kertas, diskalakan otomatis oleh cetakPDF ----- */
      const TABS = [['induk', 'Jadwal induk'], ['kelas', 'Per kelas'], ['guru', 'Per guru'], ['beban', 'Beban guru']],
        LABEL_UNDUH = {
          induk: 'Unduh PDF jadwal induk',
          kelas: 'Unduh PDF semua kelas',
          guru: 'Unduh PDF semua guru',
          beban: 'Unduh PDF beban guru'
        },
        unduhTab = () => {
          if (tab === 'induk') cetakPDF('jadwal-induk', `<div class="hal" data-w="1250">${induk()}</div>`, 'landscape');
          else if (tab === 'kelas') cetakPDF('jadwal-per-kelas', kelas.map(k => `<div class="hal"><h3>Jadwal kelas ${esc(k)}</h3>${tabelKelas(k)}</div>`).join(''), 'landscape');
          else if (tab === 'guru') cetakPDF('jadwal-per-guru', guruIds.map(g => `<div class="hal"><h3>Jadwal ${esc(gNama(g))}</h3>${tabelGuru(g)}</div>`).join(''), 'landscape');
          else cetakPDF('beban-guru', `<div class="hal"><h3>Beban mengajar</h3>${tabelBeban()}</div>`, 'landscape');
        };

      let tab = 'induk',
        pick = 0;

      const isi = () => {
        if (tab === 'induk') return induk();
        if (tab === 'kelas') return kelas.length ? `<h4>Jadwal kelas ${esc(kelas[pick])}</h4>${tabelKelas(kelas[pick])}` : '<p class="hint">Belum ada kelas.</p>';
        if (tab === 'guru') return guruIds.length ? `<h4>Jadwal ${esc(gNama(guruIds[pick]))}</h4>${tabelGuru(guruIds[pick])}` : '<p class="hint">Belum ada guru.</p>';
        return `<h4>Beban mengajar</h4>${tabelBeban()}`;
      };

      const draw = () => {
        const daftar = tab === 'kelas' ? kelas.map(esc) : tab === 'guru' ? guruIds.map(g => esc(gNama(g))) : null;
        if (daftar && pick >= daftar.length) pick = 0;
        wadah.innerHTML = `<div class="sj-tabs">${TABS.map(([k, n]) => `<button type="button" class="${tab === k ? 'btn' : 'btn2'}" data-v="${k}">${n}</button>`).join('')}</div>
          ${daftar ? `<div class="alat"><label>Pilih ${tab === 'kelas' ? 'kelas' : 'guru'}<select id="sj-pk">${daftar.map((x, i) => `<option value="${i}"${i === pick ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>` : ''}
          <div class="sj-sc">${isi()}</div>
          <div class="alat" style="margin-top:10px">${
            tombol.map((t, i) => (!t.tab || t.tab === tab) ? `<button type="button" class="${t.cls || 'btn2'}" data-t="${i}">${esc(t.label)}</button>` : '').join('')
          }<button type="button" class="btn2" data-u="1">${LABEL_UNDUH[tab]}</button></div>`;
      };

      wadah.onclick = e => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        if (b.dataset.v) { tab = b.dataset.v; pick = 0; draw(); }
        else if (b.dataset.u) unduhTab();
        else if (b.dataset.t !== undefined) tombol[+b.dataset.t].fn();
      };
      wadah.onchange = e => {
        if (e.target.id === 'sj-pk') { pick = +e.target.value; draw(); }
      };

      draw();
    }

    /* =====================================================
       SUSUN JADWAL OTOMATIS (inline, tanpa modal)
       Bahan: Penugasan Terpadu (kelas + mapel + guru), jumlah JP per minggu, dan
       pengaturan waktu per hari. Aturan: kelas tidak bentrok, guru tidak bentrok,
       mapel yang sama disebar ke hari berbeda, beban guru per hari diratakan.
       PEMECAHAN JP (setelah 1 JP kokurikuler diambil): 6 -> 5 = 3+2 | 5 -> 4 = 2+2 | 4 -> 3 | 3 -> 2;
       tiap bagian = blok JP berurutan dalam satu hari.
       URUTAN JAM: mapel reguler di JP awal -> kokurikuler -> literasi -> numerasi -> ekstrakurikuler.
       HARI: kokurikuler, literasi, numerasi hanya Senin-Kamis.
       Mapel agama satu kelas digabung jadi satu sesi (satu slot) berisi semua guru agama.
       Dicoba hingga 500 kali (acak) dengan tahap perbaikan; hasil terbaik dipratinjau lalu disimpan sebagai draf.
       ===================================================== */
    function otomatis(api) {
      const beban = PN.filter(p => p.kelas && p.mapel && p.guruId)
          .sort((a, b) =>
            String(GN[a.guruId] || a.guruId).localeCompare(String(GN[b.guruId] || b.guruId), 'id')
            || String(a.mapel).localeCompare(String(b.mapel), 'id')
            || urutKelas(a.kelas, b.kelas)),
        jpDefault = p => jpMapel[p.mapel] || +p.jp || 2,
        nGuru = {};
      beban.forEach(p => nGuru[p.guruId] = (nGuru[p.guruId] || 0) + 1);
      if (!beban.length) return toast('Belum ada Penugasan guru. Atur dulu di Penugasan Terpadu.', false);

      /* ATURAN PEMECAHAN JP per mapel per kelas (tiap bagian = satu blok berurutan dalam satu hari)
         1 -> 1 | 2 -> 2 | 3 -> 3 | 4 -> 2+2 | 5 -> 2+3 | 6 -> 3+3
         di atas 6 (tidak diatur): ambil blok 3 sampai sisa <= 6, mis. 7 -> 3+2+2
         (dipanggil dengan jp - kokurikuler, mis. mapel 6 JP -> pecah(5) = 2+3) */
      const LINTAS_IST = true;   /* true = blok boleh melewati istirahat */
      const HARI_KHUSUS = ['Senin', 'Selasa', 'Rabu', 'Kamis'];   /* hari yang boleh untuk kokurikuler, literasi, numerasi */
      const pecah = n => {
        const r = [];
        while (n > 6) { r.push(3); n -= 3; }
        const T = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [2, 3], 6: [3, 3] };
        return r.concat(T[n] || []);
      };

      const DEF = {
          Senin: { m: '07:00', p: '15:40', n: 'Upacara Bendera', d: 40, e: true },
          Selasa: { m: '07:15', p: '15:40', n: 'Pembiasaan Pagi', d: 15, e: true },
          Rabu: { m: '07:15', p: '15:40', n: 'Pembiasaan Pagi', d: 15, e: true },
          Kamis: { m: '07:15', p: '15:40', n: 'Pembiasaan Pagi', d: 15, e: true },
          Jumat: { m: '07:15', p: '11:35', n: 'IMTAQ/Jum\u2019at Bersih/Senam', d: 30, e: false },
          Sabtu: { m: '07:15', p: '15:00', n: 'Pembiasaan Pagi', d: 15, e: false }
        },
        dh = h => DEF[h] || DEF.Sabtu,
        opsEks = e => `<option value="0"${e === 0 ? ' selected' : ''}>Tidak ada</option><option value="-1"${e === -1 ? ' selected' : ''}>JP terakhir</option>` +
          Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">JP ke-${i + 1}</option>`).join(''),
        aktifAwal = h => h !== 'Sabtu' && h !== 'Minggu',
        IST_AWAL = [{ p: 3, l: 30 }, { p: 6, l: 45 }, { p: 9, l: 30 }];

      let BR = IST_AWAL.map(x => ({ ...x }));

      /* form tampil langsung di halaman, di dalam #zona */
      const m = $('zona');
      m.innerHTML = `<hr>
        <div class="alat"><h4 style="margin:0">Susun jadwal otomatis (disimpan sebagai draf)</h4><button class="btn2" id="ox">Tutup</button></div>
        <h4>1. Waktu sekolah</h4>
        <div class="alat"><label>Durasi 1 JP (menit)<input type="number" id="odur" min="10" max="120" value="40" style="width:70px"></label></div>
        <p class="hint">Centang hari sekolah, lalu atur jam masuk, jam pulang, dan kegiatan pagi tiap hari. Jumlah JP per hari dihitung otomatis dari jam-jam ini.</p>
        <div style="overflow-x:auto"><table class="tbl wkt-tbl"><thead><tr><th>Pakai</th><th>Hari</th><th>Jam masuk</th><th>Jam pulang</th><th>Kegiatan pagi</th><th>Durasi (menit)</th><th>Ekskul di JP ke-</th><th>Durasi Ekskul (menit)</th></tr></thead><tbody>
          ${HARI_SEK.map(h => {
            const d = dh(h), on = aktifAwal(h);
            return `<tr class="wkt-baris${on ? '' : ' mati'}" data-h="${esc(h)}">
              <td class="ctr"><input type="checkbox" class="oh" value="${esc(h)}"${on ? ' checked' : ''} aria-label="Pakai hari ${esc(h)}"></td>
              <td><b>${esc(h)}</b></td>
              <td><input type="time" class="wm" value="${d.m}"${on ? '' : ' disabled'}></td>
              <td><input type="time" class="wp" value="${d.p}"${on ? '' : ' disabled'}></td>
              <td><input class="wkt-pn wn" value="${esc(d.n)}"${on ? '' : ' disabled'}></td>
              <td><input type="number" class="wd" min="0" max="45" value="${d.d}"${on ? '' : ' disabled'}></td>
              <td class="ctr"><select class="we"${on ? '' : ' disabled'} aria-label="Ekskul ${esc(h)}">${opsEks(d.e ? -1 : 0)}</select></td>
              <td class="ctr"><input type="number" class="weDur" min="0" max="300" step="5" value="45" style="width:75px"${on ? '' : ' disabled'}></td>
            </tr>`;
          }).join('')}
        </tbody></table></div>
        <h4>Istirahat</h4>
        <div class="alat"><label>Berapa kali istirahat sehari
          <select id="onb"><option>0</option><option>1</option><option selected>2</option><option>3</option></select></label></div>
        <div id="oist"></div>
        <div id="senin-ist" class="alat" style="margin-top:10px">
          <b>Khusus Hari Senin:</b>
          <label>Istirahat 1
            <input type="number" id="seninIst1" min="0" max="120" value="30" style="width:75px"> menit
          </label>
          <label>Istirahat 2
            <input type="number" id="seninIst2" min="0" max="120" value="30" style="width:75px"> menit
          </label>
        </div>
        <p class="hint">Durasi istirahat hari Senin mengikuti input khusus di atas. Hari lainnya mengikuti pengaturan istirahat umum.</p>
        <p class="hint" id="oinfo"></p>
        <h4>Kokurikuler, literasi, dan numerasi</h4>
        <div class="alat">
          <label>Kokurikuler: JP diambil dari tiap mapel<input type="number" id="okok" min="0" max="3" value="1" style="width:70px"></label>
          <label>Literasi (JP/minggu per kelas)<input type="number" id="olit" min="0" max="5" value="1" style="width:70px"></label>
          <label>Numerasi (JP/minggu per kelas)<input type="number" id="onum" min="0" max="5" value="1" style="width:70px"></label>
        </div>
        <div class="alat">
          <label>Pelaksana literasi<input id="olp" value="Ka. Perpustakaan" style="width:220px"></label>
          <label>Pelaksana numerasi<input id="onp" value="GURU PIKET" style="width:220px"></label>
        </div>
        <p class="hint"><b>Urutan jam dalam sehari</b>: mapel reguler di JP paling awal, disusul <b>kokurikuler</b>, <b>literasi</b>, <b>numerasi</b>, lalu <b>ekstrakurikuler</b> di JP paling akhir. <b>Pemecahan JP mapel per minggu</b> (setelah 1 JP diambil untuk kokurikuler): 6 JP &rarr; 5 = 3+2; 5 JP &rarr; 4 = 2+2; 4 JP &rarr; 3 (satu pertemuan); 3 JP &rarr; 2 (satu pertemuan); tiap bagian berurutan dalam satu hari. <b>Kokurikuler</b>: 1 JP dari tiap mapel (tidak menambah beban), satu pertemuan, dengan guru mapel yang sama, kodenya K.Ag, K.MTK, dst. <b>Literasi</b> (L) dan <b>Numerasi</b> (N): 1 JP per kelas per minggu, diisi oleh pelaksana yang ditulis di atas (bukan guru mapel); keterangannya tampil di Catatan jadwal induk. <b>Kokurikuler, literasi, dan numerasi hanya dijadwalkan Senin&ndash;Kamis.</b> <b>Ekstrakurikuler</b>: pilih JP ke berapa pada tabel waktu di atas; JP itu tidak dipakai pelajaran. <b>Mapel agama</b> (nama memuat &ldquo;agama&rdquo;): semua agama satu kelas otomatis di jam yang sama dan tampil satu kode, mis. A/2/4.</p>
        <h4>2. Beban mengajar (JP per minggu)</h4>
        <p class="hint">Guru, kelas, dan mapel mengikuti Penugasan Terpadu. JP per minggu diambil dari data Mapel dan masih bisa diubah di sini. Hilangkan centang untuk melewatkan baris dari penyusunan.</p>
        <div style="overflow-x:auto;max-height:360px"><table class="tbl"><thead><tr><th>Guru</th><th></th><th>Mapel</th><th>Kelas</th><th>JP/minggu</th></tr></thead><tbody>
          ${beban.map((p, i) => `<tr>${i === 0 || beban[i - 1].guruId !== p.guruId
            ? `<td rowspan="${nGuru[p.guruId]}" style="vertical-align:top"><b>${esc(GN[p.guruId] || p.guruId)}</b><br><small>Total <b class="gt" data-g="${esc(p.guruId)}">0</b> JP/minggu</small></td>` : ''}
            <td><input type="checkbox" class="bp" data-i="${i}" data-g="${esc(p.guruId)}" checked></td><td>${esc(p.mapel)}</td><td>${esc(p.kelas)}</td>
            <td><input type="number" class="jp" data-i="${i}" data-g="${esc(p.guruId)}" min="1" max="12" value="${jpDefault(p)}" style="width:60px"></td></tr>`).join('')}
        </tbody></table></div>
        <div class="alat"><button class="btn" id="og">Susun jadwal</button></div>
        <div id="oh-hasil"></div>`;

      m.querySelector('#ox').onclick = () => { m.innerHTML = ''; };

      /* ----- baca & gambar pengaturan ----- */
      const bacaBR = () => m.querySelectorAll('.wkt-ist').forEach(r => {
          const i = +r.dataset.i;
          BR[i] = {
            p: Math.max(1, +r.querySelector('.ip').value || 1),
            l: Math.max(0, +r.querySelector('.il').value || 0)
          };
        }),
        gambarBR = () => {
          const n = +m.querySelector('#onb').value;
          m.querySelector('#oist').innerHTML = Array.from({ length: n }, (_, i) => `<div class="alat wkt-ist" data-i="${i}">
            <b>Istirahat ke-${i + 1}</b>
            <label>setelah JP ke <input type="number" class="ip" min="1" max="15" value="${BR[i].p}"></label>
            <label>lama <input type="number" class="il" min="0" max="120" value="${BR[i].l}"> menit</label></div>`).join('');
        },
        bacaCfg = () => {
          bacaBR();
          const n = +m.querySelector('#onb').value;
          return {
            dur: +m.querySelector('#odur').value || 40,
            hari: [...m.querySelectorAll('.wkt-baris')].filter(r => r.querySelector('.oh').checked).map(r => ({
              hari: r.dataset.h,
              masuk: r.querySelector('.wm').value,
              pulang: r.querySelector('.wp').value,
              pn: r.querySelector('.wn').value.trim(),
              pm: +r.querySelector('.wd').value || 0,
              ekj: +r.querySelector('.we').value,
              ekDur: Math.max(0, +r.querySelector('.weDur').value || 0)
            })),
            ist: BR.slice(0, n).map(x => ({ p: x.p, l: x.l })),
            /* istirahat khusus hari Senin: istirahat 1 dan 2 memakai input khusus */
            istPerHari: {
              Senin: BR.slice(0, n).map((x, i) => ({
                p: x.p,
                l: i === 0
                  ? Math.max(0, +m.querySelector('#seninIst1').value || 0)
                  : i === 1
                    ? Math.max(0, +m.querySelector('#seninIst2').value || 0)
                    : x.l
              }))
            }
          };
        },
        infoJP = () => {
          const c = bacaCfg(),
            r = buatSlot(c),
            el = m.querySelector('#oinfo');
          el.textContent = r.err
            ? r.err
            : 'JP per hari: ' + c.hari.map(d => `${d.hari} ${r.per[d.hari].total}${r.per[d.hari].ekskulJ ? ` (ekskul di JP ke-${r.per[d.hari].ekskulJ})` : ''}`).join(', ') + `. Total slot pelajaran per kelas: ${r.slots.length}.`;
          el.className = r.err ? 'hint low' : 'hint';
        };

      const totalGuru = () => {
        const t = {};
        m.querySelectorAll('.bp').forEach(c => {
          if (c.checked) t[c.dataset.g] = (t[c.dataset.g] || 0) + (+m.querySelector(`.jp[data-i="${c.dataset.i}"]`).value || 0);
        });
        m.querySelectorAll('.gt').forEach(el => { el.textContent = t[el.dataset.g] || 0; });
      };

      gambarBR();
      infoJP();
      totalGuru();

      /* pakai properti on... (bukan addEventListener) supaya tidak menumpuk saat form dibuka berulang */
      m.querySelector('#onb').onchange = () => { bacaBR(); gambarBR(); infoJP(); };
      m.oninput = e => {
        if (e.target.closest('.wkt-tbl,#oist,#odur,#senin-ist')) infoJP();
        if (e.target.classList.contains('jp')) totalGuru();
      };
      m.onchange = e => {
        const cb = e.target.closest('.oh');
        if (cb) {
          const tr = cb.closest('tr');
          tr.classList.toggle('mati', !cb.checked);
          tr.querySelectorAll('input:not(.oh),select').forEach(x => x.disabled = !cb.checked);
        }
        if (e.target.closest('.wkt-tbl') || e.target.id === 'onb') infoJP();
        if (e.target.classList.contains('bp') || e.target.classList.contains('jp')) totalGuru();
      };

      /* ----- tombol "Susun jadwal" ----- */
      m.querySelector('#og').onclick = () => {
        const cfg = bacaCfg();
        if (!cfg.hari.length) return toast('Pilih minimal satu hari.', false);
        const w = buatSlot(cfg);
        if (w.err) return toast(w.err, false);
        const slots = w.slots;
        if (!slots.length) return toast('Tidak ada slot jam pelajaran. Periksa jam masuk dan jam pulang.', false);

        const pel = {
            Literasi: m.querySelector('#olp').value.trim() || 'Ka. Perpustakaan',
            Numerasi: m.querySelector('#onp').value.trim() || 'GURU PIKET'
          },
          /* istPerHari ikut disimpan, supaya draf memakai istirahat Senin yang sama */
          waktu = { dur: cfg.dur, hari: cfg.hari, ist: cfg.ist, istPerHari: cfg.istPerHari, pelaksana: pel };

        const kokJP = Math.max(0, +m.querySelector('#okok').value || 0),
          nLit = Math.max(0, +m.querySelector('#olit').value || 0),
          nNum = Math.max(0, +m.querySelector('#onum').value || 0),
          sesi = [],
          agRows = {},
          kelasAda = new Set();

        m.querySelectorAll('.bp:checked').forEach(c => {
          const p = beban[+c.dataset.i],
            jp = +m.querySelector(`.jp[data-i="${c.dataset.i}"]`).value || 0,
            kk = Math.max(0, Math.min(kokJP, jp - 1));   /* kokurikuler diambil dari JP mapel, sisakan min. 1 JP reguler */
          kelasAda.add(p.kelas);
          /* mapel agama dikumpulkan per kelas, digabung jadi satu sesi di bawah */
          if (AGAMA.test(p.mapel)) { (agRows[p.kelas] = agRows[p.kelas] || []).push({ p, jp }); return; }
          /* JP reguler dipecah menjadi blok berurutan sesuai aturan (mis. 6 JP -> 5 -> 3+2) */
          pecah(jp - kk).forEach(len => sesi.push({ ...p, len }));
          for (let k = 0; k < kk; k++) sesi.push({ ...p, kok: true });
        });

        /* agama: semua mapel agama satu kelas = satu sesi (satu slot), berisi semua guru agama;
           JP-nya dipecah dengan aturan yang sama */
        Object.entries(agRows).forEach(([k, L]) => {
          const jp = Math.max(...L.map(x => x.jp)),
            kk = Math.max(0, Math.min(kokJP, jp - 1)),
            grup = L.map(x => x.p);
          pecah(jp - kk).forEach(len => sesi.push({ kelas: k, mapel: 'Pendidikan Agama', agama: true, grup, guruId: grup[0].guruId, len }));
          for (let i = 0; i < kk; i++) sesi.push({ kelas: k, mapel: 'Pendidikan Agama', agama: true, kok: true, grup, guruId: grup[0].guruId });
        });

        if (!sesi.length) return toast('Belum ada beban mengajar yang dipilih.', false);

        /* literasi & numerasi: tiap kelas, diisi guru piket (tanpa guru mapel) */
        kelasAda.forEach(k => {
          for (let q = 0; q < nLit; q++) sesi.push({ kelas: k, mapel: 'Literasi', guruId: '', piket: true });
          for (let q = 0; q < nNum; q++) sesi.push({ kelas: k, mapel: 'Numerasi', guruId: '', piket: true });
        });

        /* cek kapasitas: total JP per kelas / per guru tidak boleh melebihi jumlah slot
           (satu sesi = len JP; sesi tanpa len = 1 JP) */
        const gids = p => p.agama
            ? [...new Set(p.grup.map(x => x.guruId))]
            : (p.guruId ? [p.guruId] : []),
          totK = {},
          totG = {};
        sesi.forEach(p => {
          const L = p.len || 1;
          totK[p.kelas] = (totK[p.kelas] || 0) + L;
          gids(p).forEach(g => totG[g] = (totG[g] || 0) + L);
        });

        const kLebih = Object.keys(totK).find(k => totK[k] > slots.length),
          gLebih = Object.keys(totG).find(g => totG[g] > slots.length);
        if (kLebih) {
          /* rincian JP per mapel supaya jelas mana yang bisa dikurangi */
          const rinci = {};
          sesi.filter(p => p.kelas === kLebih).forEach(p => { rinci[p.mapel] = (rinci[p.mapel] || 0) + (p.len || 1); });
          const teks = Object.entries(rinci).map(([n, j]) => `${n} ${j}`).join(', ');
          return toast(`Kelas ${kLebih} punya ${totK[kLebih]} JP (${teks}), tetapi slot hanya ${slots.length}. Tambah jam/hari atau kurangi JP.`, false);
        }
        if (gLebih) return toast(`${GN[gLebih] || gLebih} punya ${totG[gLebih]} JP, tetapi slot hanya ${slots.length}.`, false);

        /* kapasitas Senin-Kamis: kokurikuler, literasi, dan numerasi hanya boleh di hari-hari ini */
        const slotHK = slots.filter(s => HARI_KHUSUS.includes(s.hari)).length,
          nonReg = {};
        sesi.filter(p => p.kok || p.piket).forEach(p => { nonReg[p.kelas] = (nonReg[p.kelas] || 0) + 1; });
        if (!slotHK) return toast('Kokurikuler, literasi, dan numerasi hanya bisa Senin–Kamis. Centang minimal satu hari Senin–Kamis.', false);
        const kSempit = Object.keys(nonReg).find(k => nonReg[k] > slotHK);
        if (kSempit) return toast(`Kelas ${kSempit}: kokurikuler+literasi+numerasi = ${nonReg[kSempit]} JP, tetapi slot Senin–Kamis hanya ${slotHK}.`, false);

        /* bobot: guru dengan total JP terbanyak didahulukan */
        const bobot = p => Math.max(0, ...gids(p).map(g => totG[g] || 0)),
          /* urutan prioritas kegiatan: mapel (0) -> kokurikuler (1) -> literasi (2) -> numerasi (3) */
          rank = p => p.piket
            ? (p.mapel === 'Literasi' ? 2 : 3)
            : (p.kok ? 1 : 0),
          /* mapel reguler harus menempati JP paling awal.
             Angka positif: semakin akhir JP, semakin besar penalti. */
          POS = [5, 2, 1, 0.5];

        /* peta slot: hari|JP ke-n -> slot, untuk mencari blok JP berurutan */
        const slotMap = {},
          keHari = {};   /* hari -> daftar nomor JP (urut), untuk mode rapat */
        slots.forEach(s => {
          slotMap[s.hari + '|' + s.ke] = s;
          (keHari[s.hari] = keHari[s.hari] || []).push(s.ke);
        });
        Object.values(keHari).forEach(a => a.sort((x, y) => x - y));

        /* satu percobaan penjadwalan:
           1) sesi reguler (rank 0) diurutkan: blok terpanjang dulu, lalu guru ber-JP terbanyak (urutan awal diacak);
           2) sesi reguler yang gagal mencoba menggeser SATU sesi reguler lain yang menghalangi (perbaikan);
           3) kokurikuler -> literasi -> numerasi ditempatkan sesudahnya, hanya Senin-Kamis dan di bawah JP reguler hari itu.
           Tiap sesi (blok len JP) mengambil rantai slot berurutan yang bebas dengan skor terendah;
           skor memuat bobot posisi JP sehingga mapel condong ke JP awal. Bagian mapel yang sama
           dihindarkan jatuh di hari yang sama. */
        const coba = rapat => {
          const kBusy = new Map(),     /* kelas|hari|jam -> penempatan */
            gBusy = new Map(),         /* guru|hari|jam -> penempatan */
            hm = {},                   /* kelas|mapel|hari -> JP terpakai */
            gh = {},                   /* guru|hari -> JP terpakai */
            batasRank = {},            /* kelas|hari -> JP terakhir mapel reguler (indeks 0) */
            sambung = {},              /* mode rapat: kelas|hari -> JP terakhir reguler yang sudah dipasang */
            regHK = {},                /* mode rapat: kelas -> JP reguler yang sudah dipasang di Senin-Kamis */
            nextKe = (k, h) => {
              const b = sambung[k + '|' + h] || 0;
              return (keHari[h] || []).find(x => x > b);
            },
            pen = [],                  /* daftar penempatan {p, r} */
            gagal = [],
            kk = (t, p) => [t.hari, t.jam, p.kelas].join('|'),
            gk = (t, g) => [t.hari, t.jam, g].join('|'),
            /* rantai L slot berurutan mulai dari slot s (null bila tidak mungkin) */
            rantaiDari = (s, L) => {
              const r = [];
              for (let i = 0; i < L; i++) {
                const t = slotMap[s.hari + '|' + (s.ke + i)];
                if (!t || (!LINTAS_IST && t.blok !== s.blok)) return null;
                r.push(t);
              }
              return r;
            },
            /* penempatan lain yang sedang menempati kelas/guru pada rantai ini */
            ganggu = (p, r) => {
              const g = new Set();
              r.forEach(t => {
                const a = kBusy.get(kk(t, p));
                if (a) g.add(a);
                gids(p).forEach(id => { const b = gBusy.get(gk(t, id)); if (b) g.add(b); });
              });
              return g;
            },
            pasang = (p, r) => {
              const it = { p, r }, L = r.length, h = r[0].hari;
              pen.push(it);
              const k1 = [p.kelas, p.mapel, h].join('|');
              hm[k1] = (hm[k1] || 0) + L;
              gids(p).forEach(g => { const k2 = [g, h].join('|'); gh[k2] = (gh[k2] || 0) + L; });
              r.forEach(t => {
                kBusy.set(kk(t, p), it);
                gids(p).forEach(g => gBusy.set(gk(t, g), it));
              });
              return it;
            },
            lepas = it => {
              const { p, r } = it, L = r.length, h = r[0].hari;
              pen.splice(pen.indexOf(it), 1);
              hm[[p.kelas, p.mapel, h].join('|')] -= L;
              gids(p).forEach(g => { gh[[g, h].join('|')] -= L; });
              r.forEach(t => {
                kBusy.delete(kk(t, p));
                gids(p).forEach(g => gBusy.delete(gk(t, g)));
              });
            },
            /* skor rendah = lebih baik: sebar hari, ratakan beban guru, condong ke JP awal,
               dan reguler sedikit diutamakan di Jumat (Senin-Kamis disisakan untuk kokurikuler/literasi/numerasi) */
            skor = (p, r, wp) =>
              (hm[[p.kelas, p.mapel, r[0].hari].join('|')] || 0) * 10
              + gids(p).reduce((t, g) => t + (gh[[g, r[0].hari].join('|')] || 0), 0)
              + Math.random() * 3
              + (r[0].ke || 1) * wp
              - (rank(p) === 0 && r[0].hari === 'Jumat' ? 6 : 0);

          /* tempatkan satu sesi di slot terbaik yang bebas; false bila tidak ada */
          const taruh = (p, longgar) => {
            const L = p.len || 1,
              rP = rank(p),
              wp = POS[rP],
              khusus = p.kok || p.piket || /literasi|numerasi/i.test(p.mapel || '');
            let best = null,
              bs = Infinity;

            slots.forEach(s => {
              /* kokurikuler, literasi, dan numerasi hanya Senin-Kamis */
              if (khusus && !HARI_KHUSUS.includes(s.hari)) return;

              /* kegiatan tidak boleh mendahului kegiatan berprioritas lebih tinggi
                 pada kelas dan hari yang sama */
              /* kokurikuler, literasi, numerasi (urutan di antara mereka bebas) harus di bawah semua JP reguler hari itu */
              if (rP > 0 && !longgar) {
                const batas = batasRank[[p.kelas, s.hari].join('|')] || [];
                if ((batas[0] || 0) >= s.ke) return;
              }

              /* mode rapat: reguler selalu mulai tepat setelah reguler sebelumnya (tanpa celah dari JP 1),
                 dan Senin-Kamis disisakan cukup slot untuk kokurikuler+literasi+numerasi kelas itu,
                 sehingga Jumat terisi penuh oleh mapel reguler */
              if (rP === 0 && rapat) {
                if (s.ke !== nextKe(p.kelas, s.hari)) return;
                if (HARI_KHUSUS.includes(s.hari) && (regHK[p.kelas] || 0) + L > slotHK - (nonReg[p.kelas] || 0)) return;
              }

              const r = rantaiDari(s, L);
              if (!r || ganggu(p, r).size) return;

              const sc = skor(p, r, wp);
              if (sc < bs) { bs = sc; best = r; }
            });

            if (!best) return false;
            pasang(p, best);

            if (rP === 0 && rapat) {
              sambung[[p.kelas, best[0].hari].join('|')] = best[best.length - 1].ke;
              if (HARI_KHUSUS.includes(best[0].hari)) regHK[p.kelas] = (regHK[p.kelas] || 0) + L;
            }
            return true;
          };

          /* sesi reguler yang gagal: geser SATU sesi reguler lain yang menghalangi, lalu tempati slotnya.
             Bila sesi yang digeser tidak punya tempat baru, semuanya dikembalikan. */
          const perbaiki = p => {
            const L = p.len || 1,
              kand = [];

            slots.forEach(s => {
              const r = rantaiDari(s, L);
              if (!r) return;
              const g = ganggu(p, r);
              if (g.size === 1) {
                const q = [...g][0];
                if (rank(q.p) === 0) kand.push({ r, q });
              }
            });
            kand.sort(() => Math.random() - .5);

            for (const { r, q } of kand) {
              const qp = q.p, qr = q.r, Lq = qr.length;
              lepas(q);
              const ip = pasang(p, r);

              let best = null,
                bs = Infinity;
              slots.forEach(s => {
                const rq = rantaiDari(s, Lq);
                if (!rq || ganggu(qp, rq).size) return;
                const sc = skor(qp, rq, POS[0]);
                if (sc < bs) { bs = sc; best = rq; }
              });

              if (best) { pasang(qp, best); return true; }

              lepas(ip);          /* tidak ada tempat baru: kembalikan */
              pasang(qp, qr);
            }
            return false;
          };

          const urut = [...sesi].sort(() => Math.random() - .5)
              .sort((a, b) => rank(a) - rank(b) || (b.len || 1) - (a.len || 1) || bobot(b) - bobot(a)),
            reguler = urut.filter(p => rank(p) === 0),
            lainnya = urut.filter(p => rank(p) !== 0);

          /* tahap 1: mapel reguler, lalu perbaikan untuk yang gagal */
          reguler.forEach(p => { if (!taruh(p)) gagal.push(p); });
          for (let i = gagal.length - 1; i >= 0; i--) {
            if (!rapat && perbaiki(gagal[i])) gagal.splice(i, 1);
          }

          /* batas akhir JP reguler per kelas dan hari, dipakai kokurikuler/literasi/numerasi */
          pen.forEach(it => {
            const kb = [it.p.kelas, it.r[0].hari].join('|');
            batasRank[kb] = batasRank[kb] || [];
            batasRank[kb][0] = Math.max(batasRank[kb][0] || 0, it.r[it.r.length - 1].ke);
          });

          /* tahap 2: kokurikuler -> literasi -> numerasi */
          const sisaLain = [];
          lainnya.forEach(p => { if (!taruh(p)) sisaLain.push(p); });

          /* tahap 3 (cadangan): sesi yang tidak dapat tempat sesuai urutan boleh mengisi celah kosong
             di hari Senin-Kamis (mis. 1 JP kosong di antara dua blok reguler) dengan urutan dilonggarkan */
          let longgar = 0;
          sisaLain.forEach(p => { if (taruh(p, true)) longgar++; else gagal.push(p); });

          /* susun entri jadwal dari penempatan akhir.
             agama: satu entri per mapel agama (tiap guru), semuanya di slot yang sama */
          const ok = [];
          pen.forEach(({ p, r }) => r.forEach(t => (p.agama ? p.grup : [p]).forEach(q => ok.push({
            hari: t.hari,
            jam: t.jam,
            kelas: p.kelas,
            mapel: p.kok ? 'Kokurikuler ' + q.mapel : q.mapel,
            ...(p.kok ? { kok: true, mapelAsal: q.mapel } : {}),
            ...(p.agama ? { agama: true } : {}),
            guruId: q.guruId || '',
            guru: p.piket ? (pel[p.mapel] || 'Guru piket') : (GN[q.guruId] || '')
          }))));

          return { ok, gagal, longgar };
        };

        let terbaik = null;
        for (let i = 0; i < 500 && (!terbaik || terbaik.gagal.length || terbaik.longgar); i++) {
          const r = coba(i % 2 === 0);   /* selang-seling: mode rapat (pola jadwal manual) dan mode biasa */
          if (!terbaik || r.gagal.length < terbaik.gagal.length
            || (r.gagal.length === terbaik.gagal.length && r.longgar < terbaik.longgar)) terbaik = r;
        }

        const hasil = terbaik.ok,
          kelasList = [...new Set(sesi.map(p => p.kelas))].sort(urutKelas),
          /* daftar lengkap sesi yang gagal, mis. "Ilmu Pengetahuan Sosial IX B (2 JP); Kokurikuler Matematika VII A" */
          ketGagal = terbaik.gagal.map(g =>
            `${esc(g.kok ? 'Kokurikuler ' + g.mapel : g.mapel)} ${esc(g.kelas)}${(g.len || 1) > 1 ? ` (${g.len} JP berurutan)` : ' (1 JP)'}`).join('; ');

        const simpan = async () => {
          if (!hasil.length) return toast('Tidak ada jadwal untuk disimpan.', false);
          try {
            const lamaDraf = await muatDraf(TTL_AMAN);
            if (lamaDraf.length && !(await SAKTIUI.confirm('Sudah ada draf jadwal. Draf lama akan diganti dengan yang baru ini. Lanjutkan?'))) return;

            /* id dokumen draf deterministik: dokumen yang sama ditimpa, yang identik dilewati,
               hanya dokumen yang tidak ada lagi di draf baru yang dihapus */
            const docs = [
                /* _meta ikut menyimpan pengaturan waktu (kegiatan pagi, istirahat, ekskul) */
                { id: '_meta', data: { slots, kelas: kelasList, waktu } },
                ...hasil.map(x => ({ id: idEnt('d', x), data: x }))
              ],
              idBaru = new Set(docs.map(d => d.id)),
              byId = new Map(lamaDraf.map(r => [r.id, r])),
              hapusRow = lamaDraf.filter(x => !idBaru.has(x.id)),
              kini = Date.now(),
              isi = docs.filter(d => !sama(byId.get(d.id), d.data)).map(d => ({ id: d.id, ...d.data, ta: AKTIF.ta, sem: AKTIF.sem, dibuat: kini }));

            if (hapusRow.length || isi.length) {
              await jalankanBatch([
                ...hapusRow.map(x => b => b.delete(fs.collection('jadwal_draf').doc(x.id))),
                ...isi.map(x => b => b.set(fs.collection('jadwal_draf').doc(x.id), tanpaId(x)))
              ]);
            }

            /* cache lokal diperbarui dari yang baru ditulis, jadi lihatDraf tidak perlu membaca ulang */
            const tulisMap = new Map(isi.map(x => [x.id, x]));
            setDraf(docs.map(d => tulisMap.get(d.id) || byId.get(d.id)));

            const nTulis = isi.filter(x => x.id !== '_meta').length;
            toast(hasil.length + ' jam tersimpan sebagai draf' + (nTulis < hasil.length ? ` (${hasil.length - nTulis} tidak berubah, tidak ditulis ulang)` : ''));
            ringkas();
            lihatDraf(api);
          } catch (er) {
            toast('Gagal menyimpan draf: ' + er.message, false);
          }
        };

        m.querySelector('#oh-hasil').innerHTML = `<h4>3. Hasil susunan</h4>
          <p>${hasil.length} entri jadwal berhasil ditempatkan dari ${sesi.length} sesi/blok (mapel agama: satu blok, satu entri per guru).${terbaik.gagal.length
            ? ` <b class="low">${terbaik.gagal.length} sesi belum dapat tempat</b>: ${ketGagal}. Tambah jam/hari, kurangi JP, lalu susun ulang.`
            : ' Tidak ada bentrok kelas maupun guru.'}${terbaik.longgar ? ` ${terbaik.longgar} sesi mengisi celah kosong di luar urutan (kokurikuler/literasi/numerasi tidak di bawah JP reguler).` : ''}</p>
          <div id="oh-tab"></div>
          <p class="hint">Draf <b>belum mengubah</b> Jadwal Pelajaran. Setelah disimpan, buka <b>Draf jadwal</b> untuk memeriksa; jadwal baru berlaku setelah Anda klik <b>Terapkan jadwal</b> di tab Jadwal induk.</p>`;

        tampilHasil(m.querySelector('#oh-tab'), { waktu, kelas: kelasList, ents: hasil }, [
          { label: 'Simpan sebagai draf', cls: 'btn', fn: simpan },
          { label: 'Susun ulang (acak lagi)', cls: 'btn2', fn: () => m.querySelector('#og').click() }
        ]);
        m.querySelector('#oh-hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    }

    /* =====================================================
       DRAF JADWAL: tampil bertab, unduh, lalu TERAPKAN dari tab Jadwal induk
       Draf disimpan di koleksi 'jadwal_draf' (doc '_meta' = slot, kelas, pengaturan waktu).
       Jadwal Pelajaran baru berubah ketika tombol Terapkan jadwal ditekan.
       Setelah diterapkan, draf TIDAK dihapus dan tampilannya tetap terbuka;
       draf hanya hilang lewat tombol "Hapus draf" atau saat diganti draf baru.
       ===================================================== */
    async function lihatDraf(api, paksa) {
      const z = $('zona'),
        semua = await muatDraf(paksa ? 0 : TTL_TAMPIL),
        meta = semua.find(x => x.id === '_meta');
      if (!meta) { z.innerHTML = ''; return toast('Belum ada draf. Klik "Susun jadwal otomatis (draf)" dulu.', false); }
      if (!meta.waktu || !meta.waktu.hari) { z.innerHTML = ''; return toast('Draf ini tidak memuat pengaturan waktu. Susun jadwal otomatis lagi.', false); }

      const ents = semua.filter(x => x.kelas && x.mapel).map(({ id, ...r }) => r),
        kelasList = [...(meta.kelas || [])].sort(urutKelas),
        hs = meta.waktu.hari.map(d => d.hari);

      z.innerHTML = `<hr>
        <div class="alat"><h4 style="margin:0">Draf jadwal pelajaran</h4><button class="btn2" id="dtmu">Muat ulang draf</button><button class="btn2" id="dtup">Tutup</button></div>
        <p class="hint">Periksa tiap tab. Kalau sudah fiks, buka tab <b>Jadwal induk</b> lalu klik <b>Terapkan jadwal</b>. Draf <b>tetap tersimpan</b> setelah diterapkan; hapus lewat <b>Hapus draf</b> bila tidak diperlukan lagi.</p>
        <div id="dw"></div>`;
      $('dtup').onclick = () => { z.innerHTML = ''; };
      $('dtmu').onclick = () => lihatDraf(api, true);

      const bentrokan = () => {
        const c = {};
        ents.forEach(x => {
          if (!x.guruId) return;
          const q = [x.hari, x.jam, x.guruId].join('|');
          c[q] = (c[q] || 0) + 1;
        });
        return Object.values(c).filter(n => n > 1).length;
      };

      /* Gabungkan entri berurutan (kelas+mapel+guru+hari sama) jadi satu entri.
         Istirahat tidak memutus kelompok; rentang waktu per segmen ditulis terpisah dengan " / ".
         Contoh: 3 JP berurutan -> "07.40–09.40"
                 JP terpotong istirahat -> "09.00–09.40 / 10.10–11.30" */
      const gabungJam = () => {
        const info = {};
        (meta.slots || []).forEach(s => info[s.hari + '|' + s.jam] = s);

        const grup = {}, hasil = [];
        ents.forEach(x => {
          const s = info[x.hari + '|' + x.jam];
          if (!s) { hasil.push({ ...x, jamAsal: x.jam }); return; }   /* tanpa info slot: biarkan */
          const k = [x.hari, x.kelas, x.mapel, x.guruId || '', x.kok ? 1 : 0].join('|');
          (grup[k] = grup[k] || []).push({ x, s });
        });

        Object.values(grup).forEach(L => {
          L.sort((a, b) => a.s.ke - b.s.ke);
          let kel = [];
          const tutup = () => {
            if (!kel.length) return;
            const seg = [];
            kel.forEach(it => {
              const t = seg[seg.length - 1];
              if (t && t.blok === it.s.blok) t.akhir = it.x.jam.split('-')[1];
              else seg.push({ blok: it.s.blok, awal: it.x.jam.split('-')[0], akhir: it.x.jam.split('-')[1] });
            });
            hasil.push({
              ...kel[0].x,
              jam: seg.map(q => `${q.awal}–${q.akhir}`).join(' / '),
              jamAsal: kel[0].x.jam,        /* dipakai untuk id dokumen */
              jp: kel.length,
              jamList: kel.map(it => it.x.jam)
            });
          };
          L.forEach(it => {
            if (kel.length && it.s.ke === kel[kel.length - 1].s.ke + 1) kel.push(it);
            else { tutup(); kel = [it]; }
          });
          tutup();
        });
        return hasil;
      };

      const terapkan = async () => {
        if (!ents.length) return toast('Draf masih kosong.', false);
        const nb = bentrokan();
        if (nb && !(await SAKTIUI.confirm(`Masih ada ${nb} bentrok guru di draf. Tetap terapkan?`))) return;

        /* data jadwal berlaku dipastikan tidak lebih tua dari 1 menit sebelum menimpa/menghapus */
        try { await api.segarkan(); } catch (er) { return toast('Gagal memuat jadwal berlaku: ' + er.message, false); }

        const kset = new Set(kelasList),
          lama = api.rows().filter(x => kset.has(x.kelas) && hs.includes(x.hari)),
          gab = gabungJam(),
          docs = gab.map(x => {
            const { jamAsal, ...data } = x;
            return { id: idJ({ ...x, jam: jamAsal }), data };
          }),
          idBaru = new Set(docs.map(d => d.id)),
          byId = new Map(api.rows().map(r => [r.id, r])),
          /* id deterministik: dokumen yang sama ditimpa, yang identik dilewati, hanya yang tidak dipakai lagi dihapus */
          hapusRow = lama.filter(x => !idBaru.has(x.id)),
          tulis = docs.filter(d => !sama(byId.get(d.id), d.data));

        if (!hapusRow.length && !tulis.length) return toast('Jadwal Pelajaran sudah sama dengan draf, tidak ada yang ditulis.');
        if (!(await SAKTIUI.confirm(`Terapkan ${ents.length} JP (${gab.length} entri setelah digabung) ke Jadwal Pelajaran?\n${lama.length} jadwal lama (kelas & hari pada draf) akan diganti: ${tulis.length} ditulis, ${hapusRow.length} dihapus, sisanya tidak berubah. Draf tetap tersimpan.`,{judul:"Terapkan jadwal",ok:"Ya, terapkan"}))) return;

        try {
          /* hanya menulis ke koleksi 'jadwal'; koleksi 'jadwal_draf' tidak disentuh */
          const kini = Date.now(),
            isi = tulis.map(d => ({ id: d.id, ...d.data, ta: AKTIF.ta, sem: AKTIF.sem, dibuat: kini }));
          await jalankanBatch([
            ...hapusRow.map(x => b => b.delete(fs.collection('jadwal').doc(x.id))),
            ...isi.map(x => b => b.set(fs.collection('jadwal').doc(x.id), tanpaId(x)))
          ]);
          toast(`${gab.length} jadwal diterapkan (${ents.length} JP digabung per kode; ${isi.length} ditulis, ${hapusRow.length} dihapus; draf tetap tersimpan)`);
          api.patch(hapusRow.map(x => x.id), isi);
        } catch (er) {
          toast('Gagal menerapkan: ' + er.message, false);
        }
      };

      const hapus = async () => {
        if (!(await SAKTIUI.confirm('Hapus seluruh draf jadwal? Jadwal Pelajaran yang sudah berlaku tidak terpengaruh.',{judul:'Hapus draf',bahaya:true,ok:'Ya, hapus'}))) return;
        try {
          const lamaDraf = await muatDraf(TTL_AMAN);
          if (lamaDraf.length) await jalankanBatch(lamaDraf.map(x => b => b.delete(fs.collection('jadwal_draf').doc(x.id))));
          setDraf([]);
          z.innerHTML = '';
          toast('Draf dihapus');
          ringkas();
        } catch (er) {
          toast('Gagal menghapus: ' + er.message, false);
        }
      };

      tampilHasil($('dw'), { waktu: meta.waktu, kelas: kelasList, ents }, [
        { label: 'Terapkan jadwal', cls: 'btn', fn: terapkan, tab: 'induk' },
        { label: 'Hapus draf', cls: 'btn2 bahaya', fn: hapus }
      ]);
    }
  }
};