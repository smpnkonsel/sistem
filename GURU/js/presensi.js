/* =====================================================
   GURU > PRESENSI  (versi hemat kuota Firestore)
   Input Presensi, Rekap, Riwayat (+ Presensi Terlewat)

   Model data:
   - Jadwal    : satu "pertemuan" = satu pid (JP berurutan sudah
                 digabung oleh pertemuanHari)
   - Presensi  : SATU dokumen per tanggal + pertemuan
                 id  = idPresensi(tanggal, pid) = "tanggal_pid"
                 isi = { tanggal, pid, guruId, kelas, mapel,
                         kok?, mapelJadwal?,
                         pertemuan, mulai, selesai, nJP,
                         rows: [{k, nis, nama, status}] }
   - Ringkasan per siswa (dibaca ORANG TUA / wali siswa):
                 koleksi presensi_siswa, id = "nis_YYYY-MM"
                 isi = { nis, nama, kelas, bln, ta, sem,
                         data: { <kunci pertemuan>: {tanggal, pid, kelas,
                                 mapel, kok?, mapelJadwal?, pertemuan, status} } }
                 Ditulis bersama presensi (1 dokumen per siswa per bulan,
                 digabung dengan merge); orang tua cukup membaca 1 dokumen
                 per anak per bulan.
   - Data lama (satu dokumen per siswa) tetap dibaca dan
     ditampilkan; tidak dihapus / diubah.

   Pembagian halaman:
   - Input   : khusus mengisi presensi lewat KARTU JADWAL HARI INI
               (dua kolom: Mata Pelajaran Reguler | Kokurikuler).
               Status kartu:
                 Belum mulai              -> nonaktif, tidak bisa diklik
                 Pembelajaran berlangsung -> bisa diklik untuk presensi
                 Jam selesai / presensi lengkap -> kartu hilang
               Presensi yang terlewat diisi lewat Riwayat.
   - Riwayat : daftar presensi (tab Mapel Reguler | Kokurikuler)
               + PRESENSI TERLEWAT (juga bertab Reguler | Kokurikuler)
   - Rekap   : memakai GuruPresensi.ratakan(...). Presensi
               kokurikuler diberi nama mapel "Kokurikuler <mapel>"
               sehingga terpisah dari mapel reguler.

   Optimasi:
   - Cache pusat Memo (memori + sessionStorage, ber-TTL, invalidasi otomatis)
   - Tidak ada onSnapshot
   - siswaKelas() dibaca sekali per kelas
   - hariLibur() dibaca sekali per halaman
   - Presensi dibaca sekali per TTL, lalu di-patch lokal
     setelah simpan (tanpa baca ulang)
   - Simpan = 1 write per pertemuan + 1 write ringkasan per siswa
   - Simpan dilewati jika tidak ada perubahan
===================================================== */

/* Ambil jam mulai & selesai dari satu entri jadwal.
   Mendukung: mulai/selesai terpisah, "07.00-07.40", "07.40–09.40" (en dash),
   dan "09.00–09.40 / 10.10–10.50" (terpotong istirahat). */
const bacaJam = x => {
  if (x.mulai && x.selesai) return [x.mulai, x.selesai];
  const t = String(x.jam || '').match(/\d{1,2}\s*[.:]\s*\d{2}/g) || [];
  return [t[0], t[t.length - 1]];
};

/* Daftar pertemuan guru pada satu hari: satu entri per pid */
const pertemuanHari = (jadwal, hari, guruId) => {
  const m = new Map();
  jadwal.filter(x => x.hari === hari && x.guruId == guruId).forEach(x => {
    const pid = x.pid || x.id;                 // data lama: id dokumen
    const [mulai, selesai] = bacaJam(x);
    if (!m.has(pid)) m.set(pid, {
      pid, kelas: x.kelas, mapel: x.mapel,
      mulai, selesai,
      nJP: x.nJP || x.jp || 1, istirahat: x.istirahat || []
    });
  });
  return [...m.values()].sort((a, b) => String(a.mulai).localeCompare(String(b.mulai)));
};

/* Id dokumen presensi: satu per tanggal + pertemuan */
const idPresensi = (tanggal, pid) => `${tanggal}_${pid}`;


/* =====================================================
   KONSTANTA & CACHE TERPUSAT
===================================================== */

const GP_STATUS = ['Hadir', 'Sakit', 'Izin', 'Alpa'];

// Cache: pusat (Memo + DB.list, assets/js/cache.js). Presensi 5 menit, siswa/jadwal 10 menit; kedaluwarsa otomatis saat menulis.

const GP_muatPresensi = paksa => DB.list('presensi', { paksa });

const GP_siswaKelas = kl => siswaKelas(kl);

// hariLibur() membaca kalender lewat DB.list (cache pusat, 10 menit).
const GP_hariLibur = () => hariLibur();

const GP_kunciSiswa = s => String(s.nis || s.nama || '');

// Mapel kokurikuler dibuat Susun Jadwal dengan nama "Kokurikuler <mapel>".
// Penugasan guru hanya memuat mapel aslinya, jadi presensi disimpan dengan mapel asli
// (field `mapel`), sedangkan nama di jadwal disimpan di `mapelJadwal` + penanda `kok`.
const GP_KOK = /^Kokurikuler\s+/i;
const GP_adaKok = m => GP_KOK.test(String(m || ''));
const GP_mapelAsal = m => String(m || '').replace(GP_KOK, '');
const GP_jenis = m => GP_adaKok(m) ? 'Kokurikuler' : 'Reguler';

// Halaman pengisian jurnal kelas. SESUAIKAN nama file & parameter dengan halaman jurnal Anda.
const GP_URL_JURNAL = 'jurnal.html';

const GP_tautanJurnal = (tgl, kelas, mapel, pid, pertemuan) =>
  `${GP_URL_JURNAL}?tgl=${encodeURIComponent(tgl)}` +
  `&kelas=${encodeURIComponent(kelas)}` +
  `&mapel=${encodeURIComponent(mapel)}` +
  `&pid=${encodeURIComponent(pid)}` +
  `&p=${encodeURIComponent(pertemuan)}`;

// Jadwal milik guru ini (cache).
const GP_jadwalGuru = async () => (await DB.list('jadwal')).filter(j => j.guruId == ME.uid);


/* =====================================================
   HELPER TANGGAL & JAM
===================================================== */

const GP_ubahTanggal = (tgl, selisih) => {
  const d = new Date(tgl + 'T00:00:00');
  d.setDate(d.getDate() + selisih);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
};

const GP_hariTanggal = tgl => namaHariDari(tgl);

// "Hari kerja" = hari efektif menurut Kalender Pendidikan (cekHari): mengikuti 5/6 hari sekolah, libur, dan masa belajar.
const GP_hariKerja = tgl => cekHari(tgl).efektif;

// "07.00" / "7:00" -> menit sejak 00:00
const GP_keMenit = jam => {
  const m = String(jam || '').match(/(\d{1,2})\s*[.:]\s*(\d{2})/);
  return m ? (+m[1] * 60) + (+m[2]) : null;
};

const GP_formatJam = menit =>
  String(Math.floor(menit / 60)).padStart(2, '0') + '.' +
  String(menit % 60).padStart(2, '0');

const GP_menitSekarang = () => menitSekarang();   // WITA (util.js), bukan jam perangkat

// Sesuaikan jika nama field kode di database berbeda.
const GP_ambilKode = j =>
  j.kode || j.kodeJadwal || j.kode_jadwal || j.kodeJam ||
  j.kode_jam || j.kodeJP || j.kode_jp || '';

const GP_teksKode = p =>
  p.kode && p.kode.length ? p.kode.join(' + ') : 'Kode tidak tersedia';

// Pertemuan guru pada satu nama hari, lengkap dengan menit & kode.
// Satu entri per pid; kode dari semua JP dalam pid digabung.
const GP_pertemuanDenganKode = (JD, hari) => {

  const kodePid = new Map();

  JD.filter(x => x.hari === hari).forEach(x => {
    const pid = x.pid || x.id;
    const k = GP_ambilKode(x);
    if (!kodePid.has(pid)) kodePid.set(pid, []);
    if (k && !kodePid.get(pid).includes(k)) kodePid.get(pid).push(k);
  });

  return pertemuanHari(JD, hari, ME.uid)
    .map(p => {
      const a = GP_keMenit(p.mulai), b = GP_keMenit(p.selesai);
      if (a == null || b == null) return null;
      return { ...p, mnMulai: a, mnSelesai: b, kode: kodePid.get(p.pid) || [] };
    })
    .filter(Boolean)
    .sort((x, y) => x.mnMulai - y.mnMulai);
};


/* =====================================================
   INDEKS PRESENSI (di memori, tanpa baca Firestore)

   baru    : "tanggal_pid" -> dokumen presensi baru
   lama    : "tgl|kelas|mapel|pertemuan" -> Map(siswa -> status)
   lamaAny : "tgl|kelas|mapel" -> kunci lama pertama
===================================================== */

// Format presensi (lama/baru) dan peratakannya ada di assets/js/util.js (dipakai semua pembaca presensi).
const GP_barisBaru = presensiBaru;

const GP_bangunIndeks = list => {

  const baru = new Map();
  const lama = new Map();
  const lamaAny = new Map();

  list.forEach(p => {

    if (GP_barisBaru(p)) {
      baru.set(idPresensi(p.tanggal, p.pid), p);
      return;
    }

    if (!p.tanggal || !GP_STATUS.includes(p.status)) return;

    const k3 = `${p.tanggal}|${p.kelas}|${p.mapel}`;
    const k4 = `${k3}|${+p.pertemuan || 1}`;

    if (!lama.has(k4)) lama.set(k4, new Map());

    lama.get(k4).set(String(p.nis || p.nama || ''), p.status);

    if (!lamaAny.has(k3)) lamaAny.set(k3, k4);
  });

  return { baru, lama, lamaAny };
};

// Status tersimpan untuk satu pertemuan.
// Dokumen baru didahulukan; data lama dipakai sebagai cadangan.
const GP_statusTersimpan = (idx, tg, p, pt) => {

  const doc = idx.baru.get(idPresensi(tg, p.pid));

  if (doc) {
    return {
      doc,
      pertemuan: +doc.pertemuan || null,
      peta: new Map(
        doc.rows
          .filter(r => GP_STATUS.includes(r.status))
          .map(r => [String(r.k), r.status])
      )
    };
  }

  const k3 = `${tg}|${p.kelas}|${p.mapel}`;
  const k4 = `${k3}|${pt}`;
  const lk = idx.lama.has(k4) ? k4 : idx.lamaAny.get(k3);

  if (lk) {
    return {
      doc: null,
      pertemuan: +lk.split('|').pop() || null,
      peta: idx.lama.get(lk)
    };
  }

  return { doc: null, pertemuan: null, peta: new Map() };
};

const GP_ratakan = ratakanPresensi;


/* =====================================================
   RINGKASAN PRESENSI PER SISWA (dibaca orang tua / wali siswa)

   Koleksi presensi_siswa, id "nis_YYYY-MM". Satu dokumen per
   siswa per bulan; tiap pertemuan menjadi satu entri di map `data`
   (kunci = idPresensi dengan karakter non-alfanumerik jadi "_").
   Memakai set(..., {merge:true}) sehingga idempoten: menyimpan
   ulang pertemuan yang sama hanya menimpa entrinya sendiri.
   Mengembalikan jumlah dokumen siswa yang ditulis.
===================================================== */

const GP_kunciPertemuan = (tanggal, pid) =>
  idPresensi(tanggal, pid).replace(/[^A-Za-z0-9]+/g, '_');

const GP_simpanRingkasan = async ({ tg, sesi, kl, mp, pt, sis, statusSiswa, mapelAsli, kok }) => {

  const bln = tg.slice(0, 7);
  const kunciSesi = GP_kunciPertemuan(tg, sesi.pid);
  const b = fs.batch();
  let n = 0;

  sis.forEach((s, i) => {

    if (!s.nis) return;                       // tanpa NIS tidak bisa dibaca orang tua

    b.set(
      fs.collection('presensi_siswa').doc(`${s.nis}_${bln}`),
      {
        nis: String(s.nis),
        nama: s.nama,
        kelas: kl,
        bln,
        ta: TA(),
        sem: SEM(),
        data: {
          [kunciSesi]: {
            tanggal: tg,
            pid: String(sesi.pid),
            kelas: kl,
            mapel: mapelAsli,
            ...(kok ? { kok: true, mapelJadwal: mp } : {}),
            pertemuan: pt,
            status: statusSiswa[i]
          }
        }
      },
      { merge: true }
    );

    n++;
  });

  if (n) await b.commit();

  return n;
};


/* =====================================================
   PRESENSI TERLEWAT (dipakai halaman Riwayat)

   10 hari sekolah terakhir (Sabtu & Minggu tidak dihitung).
   Memakai cache presensi, cache siswa, dan cache libur;
   tidak ada pembacaan Firestore tambahan per jadwal.
   Mengembalikan { daftar, semua } ; `semua` = data presensi.
===================================================== */

const GP_hitungTerlewat = async paksa => {

  const [JD, semua, cekLibur] = await Promise.all([
    GP_jadwalGuru(),
    GP_muatPresensi(paksa),
    GP_hariLibur()
  ]);

  const idx = GP_bangunIndeks(semua);
  const hariIniStr = hariIni();

  const tanggal = [];
  let tg = hariIniStr;

  while (tanggal.length < 10) {
    if (GP_hariKerja(tg)) tanggal.push(tg);
    tg = GP_ubahTanggal(tg, -1);
  }

  const memo = new Map();

  const pertemuan = t => {
    const h = GP_hariTanggal(t);
    if (!memo.has(h)) memo.set(h, GP_pertemuanDenganKode(JD, h));
    return memo.get(h);
  };

  const kandidat = [];
  const now = GP_menitSekarang();

  for (const t of tanggal) {

    // Hari libur tidak dihitung terlewat.
    if (cekLibur(t)) continue;

    for (const p of pertemuan(t)) {
      // Hari ini: hanya yang jamnya sudah selesai.
      if (t === hariIniStr && p.mnSelesai > now) continue;
      kandidat.push({ tg: t, p });
    }
  }

  // Siswa dibaca sekali per kelas (bukan per jadwal).
  const sisMap = new Map();

  await Promise.all(
    [...new Set(kandidat.map(x => x.p.kelas))].map(async kl => {
      sisMap.set(kl, await GP_siswaKelas(kl));
    })
  );

  const daftar = [];

  for (const { tg: t, p } of kandidat) {

    const sis = sisMap.get(p.kelas) || [];
    if (!sis.length) continue;

    const { peta } = GP_statusTersimpan(idx, t, p, 1);
    const terisi = sis.filter(s => peta.has(GP_kunciSiswa(s))).length;

    if (terisi < sis.length) {
      daftar.push({
        tanggal: t,
        hari: GP_hariTanggal(t),
        ...p,
        jumlah: sis.length,
        terisi,
        kurang: sis.length - terisi
      });
    }
  }

  // Terbaru di atas.
  daftar.sort((a, b) =>
    b.tanggal.localeCompare(a.tanggal) || a.mnMulai - b.mnMulai
  );

  return { daftar, semua };
};


const GuruPresensi = {

  /* =================================================
     INPUT PRESENSI
     Hanya lewat kartu Jadwal Hari Ini (dua kolom).
     Presensi terlewat ada di Riwayat.
  ================================================= */

  async input() {

    if (dikunci('kunciPresensi')) {
      Q('main').innerHTML =
        '<h1>Input Presensi</h1>' + kunciInfo('presensi');
      return;
    }

    const qs = new URLSearchParams(location.search);

    // Jadwal milik guru ini: dibaca sekali per TTL.
    const JD = await GP_jadwalGuru();

    const tanggalSekarang = hariIni();

    /* ---------- tanggal & jam ---------- */

    const ubahTanggal = GP_ubahTanggal,
      hariTanggal = GP_hariTanggal,
      hariKerja = GP_hariKerja,
      formatJam = GP_formatJam,
      menitSekarang = GP_menitSekarang,
      teksKode = GP_teksKode;

    // 10 hari sekolah terakhir (Sabtu & Minggu tidak dihitung).
    const tanggalSekolahTerakhir = (mulai, jumlah) => {
      const hasil = [];
      let tgl = mulai;

      while (hasil.length < jumlah) {
        if (hariKerja(tgl)) hasil.push(tgl);
        tgl = ubahTanggal(tgl, -1);
      }

      return hasil;
    };

    const daftar10Hari = tanggalSekolahTerakhir(tanggalSekarang, 10);
    const batasTanggal = daftar10Hari[daftar10Hari.length - 1];

    // Hari sekolah berikutnya.
    const tanggalBerikutnya = (() => {
      let tgl = ubahTanggal(tanggalSekarang, 1);

      while (!hariKerja(tgl)) tgl = ubahTanggal(tgl, 1);

      return tgl;
    })();

    /* ---------- pertemuan per hari (dihitung sekali per nama hari) ---------- */

    const memoHari = new Map();

    const pertemuanTanggal = tgl => {

      const hari = hariTanggal(tgl);

      if (!memoHari.has(hari)) {
        memoHari.set(hari, GP_pertemuanDenganKode(JD, hari));
      }

      return memoHari.get(hari);
    };

    /* =================================================
       TAMPILAN AWAL (tanpa form manual)
    ================================================= */

    shell('Input Presensi', '');

    Q('main').querySelector('h1').insertAdjacentHTML(
      'afterend',
      `
        <style>#hasil:empty{display:none}</style>
        <div class=card id=jdw><small>Memuat jadwal...</small></div>
        <div class=card id=berikutnya></div>
      `
    );

    // Kotak bawaan "Pilih data lalu klik Tampilkan" dikosongkan.
    Q('hasil').innerHTML = '';

    /* =================================================
       KARTU JADWAL (dua kolom: Reguler | Kokurikuler)
    ================================================= */

    const lencana = bisa => `
      <span style="
        display:inline-block;
        padding:2px 8px;
        border-radius:999px;
        font-size:.75em;
        font-weight:600;
        background:${bisa ? 'rgba(22,163,74,.15)' : 'rgba(120,120,120,.18)'};
        color:${bisa ? '#15803d' : 'inherit'};
      ">● ${bisa ? 'Pembelajaran berlangsung' : 'Belum mulai'}</span>
    `;

    // st: 'belum' | 'berlangsung'
    const htmlKartuJadwal = (p, tgl, st) => {

      const bisa = st === 'berlangsung';

      return `
        <button
          type=button
          class=btn2
          ${bisa ? '' : 'disabled aria-disabled=true title="Belum waktunya presensi"'}
          data-pid="${esc(p.pid)}"
          data-tgl="${esc(tgl)}"
          data-k="${esc(p.kelas)}"
          data-m="${esc(p.mapel)}"
          style="
            display:flex;
            flex-direction:column;
            align-items:flex-start;
            gap:6px;
            padding:12px 16px;
            min-width:210px;
            text-align:left;
            ${bisa ? '' : 'opacity:.6;cursor:not-allowed;'}
          "
        >
          ${lencana(bisa)}

          <strong>
            ${formatJam(p.mnMulai)}–${formatJam(p.mnSelesai)}
          </strong>

          <span>${esc(p.kelas)}</span>

          <span>${esc(p.mapel)}</span>

          <small>${GP_jenis(p.mapel)} · ${p.nJP} JP · Kode: ${esc(teksKode(p))}</small>
        </button>
      `;
    };

    const htmlKelompok = (L, tgl, statusDari) => {

      const reg = L.filter(p => !GP_adaKok(p.mapel)),
        kok = L.filter(p => GP_adaKok(p.mapel)),
        kolom = (judul, a) => `
          <div>
            <p style="margin:10px 0 4px"><b>${judul}</b></p>
            ${
              a.length
                ? `<div class=alat>${a.map(p =>
                    htmlKartuJadwal(p, tgl, statusDari(p))
                  ).join('')}</div>`
                : '<small>Tidak ada jadwal.</small>'
            }
          </div>
        `;

      return `
        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(260px,1fr));
          gap:16px;
          align-items:start;
        ">
          ${kolom('Mata Pelajaran Reguler', reg)}
          ${kolom('Kokurikuler', kok)}
        </div>
      `;
    };

    // Apakah semua siswa pada pertemuan ini sudah terisi?
    const sudahLengkap = (idx, tgl, p, sisMap) => {
      const sis = sisMap.get(p.kelas) || [];
      if (!sis.length) return false;
      const { peta } = GP_statusTersimpan(idx, tgl, p, 1);
      return sis.every(s => peta.has(GP_kunciSiswa(s)));
    };

    const tampilJadwal = async () => {

      const L = pertemuanTanggal(tanggalSekarang);
      const now = menitSekarang();

      const [semua, cekLibur] = await Promise.all([
        GP_muatPresensi(),
        GP_hariLibur()
      ]);

      const libur = cekLibur(tanggalSekarang);

      // Jam selesai -> kartu hilang.
      const belumSelesai = L.filter(p => p.mnSelesai > now);

      const sisMap = new Map();

      await Promise.all(
        [...new Set(belumSelesai.map(p => p.kelas))].map(async kl => {
          sisMap.set(kl, await GP_siswaKelas(kl));
        })
      );

      const idx = GP_bangunIndeks(semua);

      // Sudah presensi lengkap -> kartu hilang.
      const tampil = belumSelesai.filter(p =>
        !sudahLengkap(idx, tanggalSekarang, p, sisMap)
      );

      let isi;

      if (libur) {
        isi = `<small>Hari ini libur (${esc(libur)}).</small>`;
      } else if (!L.length) {
        isi = '<small>Tidak ada jadwal mengajar hari ini.</small>';
      } else if (!tampil.length) {
        isi = `<small>Tidak ada jadwal yang perlu dipresensi saat ini.
                Presensi yang terlewat ada di menu Riwayat Presensi.</small>`;
      } else {
        isi = htmlKelompok(
          tampil,
          tanggalSekarang,
          p => (menitSekarang() < p.mnMulai ? 'belum' : 'berlangsung')
        );
      }

      Q('jdw').innerHTML = `
        <h3>Jadwal Hari Ini</h3>

        <p>
          <small>
            ${esc(tglID(tanggalSekarang, 1))}
          </small>
        </p>

        ${isi}
      `;
    };

    // Hari sekolah berikutnya: hanya tampil, belum bisa dipresensi.
    const tampilBerikutnya = () => {

      const L = pertemuanTanggal(tanggalBerikutnya);

      Q('berikutnya').innerHTML = `
        <h3>Jadwal Berikutnya</h3>

        <p>
          <small>
            ${esc(tglID(tanggalBerikutnya, 1))}
          </small>
        </p>

        ${
          L.length
            ? htmlKelompok(L, tanggalBerikutnya, () => 'belum')
            : '<small>Tidak ada jadwal mengajar pada hari sekolah berikutnya.</small>'
        }
      `;
    };

    /* =================================================
       EVENT KARTU (kartu nonaktif tidak bisa diklik)
    ================================================= */

    Q('jdw').onclick = e => {

      const b = e.target.closest('[data-pid]:not([disabled])');
      if (!b) return;

      mulai(b.dataset.tgl, b.dataset.k, b.dataset.m, b.dataset.pid, 1);
    };

    /* =================================================
       PRESENSI (modal, simpan otomatis, draf lokal)
    ================================================= */

    const mulai = async (tg, kl, mp, ps, ptAwal) => {

      let pt = +ptAwal || 1;

      const hasil = Q('hasil');

      hasil.innerHTML = '';

      if (tg < batasTanggal || tg > tanggalBerikutnya) {
        hasil.innerHTML = `
          <p class=bahaya>
            Presensi hanya dapat dibuka untuk jadwal
            dalam rentang 10 hari sekolah terakhir
            atau jadwal berikutnya.
          </p>
        `;
        return;
      }

      const h = hariTanggal(tg);

      const sesi = pertemuanTanggal(tg).find(p =>
        p.kelas === kl &&
        p.mapel === mp &&
        (!ps || String(p.pid) === String(ps))
      );

      if (!sesi) {
        hasil.innerHTML = `
          <p class=bahaya>
            Tidak ada jadwal ${esc(mp)} kelas ${esc(kl)}
            pada hari ${esc(h)}.
          </p>
        `;
        return;
      }

      // Hari libur (fungsi pemeriksa dibuat sekali per halaman).
      const lb = (await GP_hariLibur())(tg);

      if (lb) {
        hasil.innerHTML = `
          <p class=bahaya>
            Tanggal ${esc(tg)} adalah hari libur
            (${esc(lb)}).
          </p>
        `;
        return;
      }

      // Jadwal berikutnya hanya bisa dilihat, belum bisa diisi.
      if (tg > tanggalSekarang) {
        hasil.innerHTML = `
          <p>
            Presensi untuk jadwal berikutnya belum dapat
            diisi. Silakan lakukan presensi saat jam
            mengajar berlangsung.
          </p>
        `;
        return;
      }

      // Hari ini: hanya diblokir SEBELUM jam mulai.
      // Setelah jam mulai (termasuk setelah jam selesai) tetap bisa diisi
      // pada hari yang sama, agar sesuai dengan daftar Presensi Terlewat.
      if (tg === tanggalSekarang && menitSekarang() < sesi.mnMulai) {
        hasil.innerHTML = `
          <p class=bahaya>
            Presensi belum dapat diisi karena belum
            memasuki jam mengajar
            (mulai ${formatJam(sesi.mnMulai)}).
          </p>
        `;
        return;
      }

      // Siswa (cache per kelas) & presensi tersimpan (cache).
      const [sis, semua] = await Promise.all([
        GP_siswaKelas(kl),
        GP_muatPresensi()
      ]);

      if (!sis.length) {
        hasil.innerHTML = `
          <p>Belum ada siswa untuk kelas ini.</p>
        `;
        return;
      }

      const tersimpan = GP_statusTersimpan(
        GP_bangunIndeks(semua), tg, sesi, pt
      );

      // Jika sudah pernah disimpan, ikuti nomor pertemuan tersimpan.
      if (tersimpan.pertemuan) pt = tersimpan.pertemuan;

      const statusSiswa = sis.map(s =>
        tersimpan.peta.get(GP_kunciSiswa(s)) || ''
      );

      // Penanda isi yang sudah tersimpan di dokumen BARU.
      // Dipakai untuk melewati penulisan jika tidak ada perubahan.
      const tanda = () => JSON.stringify([pt, statusSiswa]);

      let tandaTersimpan = tersimpan.doc ? tanda() : null;

      /* ===============================================
         CARA PRESENSI: MODAL, SIMPAN OTOMATIS, DRAF LOKAL
      =============================================== */

      const kunci = GP_kunciSiswa;
      const kd = `gp:draf:${ME.uid}:${tg}:${sesi.pid}`;

      const bacaDraf = () => {
        try { return JSON.parse(localStorage.getItem(kd) || 'null'); }
        catch (e) { return null; }
      };

      const tulisDraf = () => {
        try {
          statusSiswa.some(Boolean)
            ? localStorage.setItem(kd, JSON.stringify({
                st: Object.fromEntries(
                  sis.map((s, i) => [kunci(s), statusSiswa[i]]).filter(x => x[1])
                ),
                w: Date.now()
              }))
            : localStorage.removeItem(kd);
        } catch (e) { /* penyimpanan penuh / tidak tersedia */ }
      };

      const hapusDraf = () => {
        try { localStorage.removeItem(kd); } catch (e) {}
      };

      // Draf lokal yang lebih baru menimpa data tersimpan.
      let dipulihkan = 0;
      const draf = bacaDraf();

      if (draf && draf.st) {
        sis.forEach((s, i) => {
          const v = draf.st[kunci(s)];
          if (GP_STATUS.includes(v) && v !== statusSiswa[i]) {
            statusSiswa[i] = v;
            dipulihkan++;
          }
        });
      }

      const L = { Hadir: 'H', Sakit: 'S', Izin: 'I', Alpa: 'A' };
      let sibuk = false;

      const segarkanJadwal = () => {
        tampilJadwal().catch(() => {});
      };

      /* ---------- pesan di bawah ---------- */

      const tampilHasil = (teks, tersimpanOk) => {
        hasil.innerHTML = `
          <p>${teks}</p>
          <div class=alat>
            ${
              tersimpanOk
                ? `<a class=btn id=gp-jurnal
                      href="${esc(GP_tautanJurnal(tg, kl, mp, sesi.pid, pt))}">
                     Lanjut isi Jurnal ${GP_adaKok(mp) ? 'Guru Mengajar' : 'Kelas'}
                   </a>`
                : ''
            }
            <button type=button class=btn2 id=gp-lagi>Buka daftar siswa</button>
          </div>
        `;
        Q('gp-lagi').onclick = bukaModal;
      };

      /* ---------- modal ---------- */

      function bukaModal() {

        const ov = document.createElement('div');
        ov.className = 'gp-modal';
        ov.style.cssText =
          'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:19000;' +
          'display:flex;align-items:flex-start;justify-content:center;' +
          'overflow:auto;padding:24px 12px;';

        ov.innerHTML = `
          <div style="background:Canvas;color:CanvasText;width:100%;
                      max-width:780px;padding:18px;border-radius:12px;">

            <div style="display:flex;align-items:center;gap:8px;">
              <h3 style="margin:0;flex:1">
                Presensi ${esc(mp)} · Kelas ${esc(kl)}
              </h3>
              <button type=button class=btn2 data-c>Tutup</button>
            </div>

            <p><small>
              ${GP_jenis(mp)} ·
              ${esc(tglID(tg, 1))} ·
              ${formatJam(sesi.mnMulai)}–${formatJam(sesi.mnSelesai)}
              (${sesi.nJP} JP) · Pertemuan ${pt} ·
              tersimpan otomatis saat semua siswa terisi ·
              isian sementara aman di perangkat ini
            </small></p>

            <div class=alat>
              <button type=button class=btn2 data-a>Semua Hadir</button>
              <button type=button class=btn data-s>Simpan</button>
            </div>

            <p><small id=gp-ps></small></p>
            <div id=gp-ls></div>
          </div>`;

        document.body.appendChild(ov);

        const box = ov.firstElementChild;

        const tutup = () => {
          ov.remove();
          const ok = statusSiswa.every(Boolean) && tandaTersimpan === tanda();
          tampilHasil(
            ok
              ? 'Presensi sudah tersimpan.'
              : 'Presensi belum tersimpan. Isian sementara aman di perangkat ini.',
            ok
          );
        };

        const pesan = (t, bahaya) => {
          const el = box.querySelector('#gp-ps');
          el.textContent = t;
          el.className = bahaya ? 'bahaya' : '';
        };

        const gambar = () => {

          const terbuka = box.querySelector('#gp-sudah');
          const buka = terbuka && terbuka.open;

          const sisa = [], selesai = [];

          sis.forEach((s, i) =>
            (statusSiswa[i] ? selesai : sisa).push({ s, i })
          );

          box.querySelector('#gp-ls').innerHTML = `
            <p><b>Sisa ${sisa.length}</b> dari ${sis.length} siswa</p>

            ${
              sisa.length
                ? tabel(
                    ['No', 'NIS', 'Nama Siswa', 'H', 'S', 'I', 'A'],
                    sisa.map(({ s, i }) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td>${esc(s.nis || '-')}</td>
                        <td>${esc(s.nama)}</td>
                        ${Object.keys(L).map(n => `
                          <td>
                            <input type=radio name="gp_${i}" value="${n}"
                                   aria-label="${n} – ${esc(s.nama)}"
                                   style="width:auto">
                          </td>`).join('')}
                      </tr>`)
                  )
                : '<p>Semua siswa sudah diisi.</p>'
            }

            ${
              selesai.length
                ? `<details id=gp-sudah ${buka ? 'open' : ''}
                            style="margin-top:14px">
                     <summary><b>Sudah diisi (${selesai.length})</b></summary>
                     ${tabel(
                       ['No', 'Nama Siswa', 'Status', ''],
                       selesai.map(({ s, i }) => `
                         <tr>
                           <td>${i + 1}</td>
                           <td>${esc(s.nama)}</td>
                           <td>${esc(statusSiswa[i])}</td>
                           <td>
                             <button type=button class=btn2 data-u="${i}">
                               Urungkan
                             </button>
                           </td>
                         </tr>`)
                     )}
                   </details>`
                : ''
            }
          `;
        };

        /* ---------- simpan: SATU dokumen per tanggal + pertemuan ---------- */

        const simpan = async manual => {

          if (sibuk) return;

          // Presensi tidak dapat diisi pada hari yang bukan hari efektif (libur, bukan hari sekolah, di luar masa belajar).
          const ck = cekHari(tg);
          if (!ck.efektif) {
            pesan('Presensi tidak dapat disimpan: ' + (ck.alasan || 'bukan hari efektif') + '.', true);
            return;
          }

          const sisa = statusSiswa.filter(s => !GP_STATUS.includes(s)).length;

          if (sisa) {
            if (manual) {
              pesan(
                `Masih sisa ${sisa} siswa. Isian tersimpan sebagai draf di ` +
                'perangkat ini dan bisa dilanjutkan kapan saja.'
              );
            }
            return;
          }

          // Tidak ada perubahan -> tidak perlu menulis.
          if (tandaTersimpan !== null && tandaTersimpan === tanda()) {
            hapusDraf();
            ov.remove();
            toast('Tidak ada perubahan untuk disimpan');
            tampilHasil('Presensi sudah tersimpan.', true);
            segarkanJadwal();
            return;
          }

          sibuk = true;
          pesan('Menyimpan ke server… (bila jaringan lambat, mohon tunggu; isian tetap aman)');

          const d = {
            tanggal: tg,
            pid: String(sesi.pid),
            guruId: ME.uid,
            kelas: kl,
            mapel: GP_mapelAsal(mp),
            ...(GP_adaKok(mp) ? { kok: true, mapelJadwal: mp } : {}),
            pertemuan: pt,
            mulai: formatJam(sesi.mnMulai),
            selesai: formatJam(sesi.mnSelesai),
            nJP: sesi.nJP,
            rows: sis.map((s, i) => ({
              k: kunci(s),
              nis: s.nis || '',
              nama: s.nama,
              status: statusSiswa[i]
            }))
          };

          try {

            await simpanBanyak('presensi', [{
              id: idPresensi(tg, sesi.pid),
              d
            }]);

            tandaTersimpan = tanda();

            // Ringkasan per siswa (dibaca orang tua / wali siswa).
            // Dipisah: kegagalan di sini tidak membatalkan presensi yang sudah tersimpan.
            try {
              await GP_simpanRingkasan({
                tg, sesi, kl, mp, pt, sis, statusSiswa,
                mapelAsli: d.mapel,
                kok: !!d.kok
              });
            } catch (e3) {
              console.warn('[presensi] ringkasan siswa gagal:', e3);
              toast(
                'Presensi tersimpan, tetapi salinan untuk orang tua gagal (' +
                (e3.code || e3.message) + ')',
                false
              );
            }

            // Patch cache lokal: tanpa membaca ulang Firestore.
            // Dipisah: kegagalan di sini tidak boleh dianggap gagal simpan.
            try {
              Memo.ubah('presensi', list => [
                ...list.filter(p =>
                  !(GP_barisBaru(p) &&
                    p.tanggal === tg &&
                    String(p.pid) === String(sesi.pid))
                ),
                { id: idPresensi(tg, sesi.pid), ...d }
              ]);
            } catch (e2) {
              console.warn('[presensi] patch cache gagal (data sudah tersimpan):', e2);
            }

            sibuk = false;
            hapusDraf();
            ov.remove();
            toast('Presensi berhasil disimpan');
            tampilHasil('Presensi berhasil disimpan.', true);

            // Kartu yang sudah lengkap hilang dari Jadwal Hari Ini.
            segarkanJadwal();

          } catch (e) {

            sibuk = false;
            tulisDraf();
            console.error('[presensi] gagal simpan:', e, { id: idPresensi(tg, sesi.pid), d });

            const detail = (e && (e.code || e.message)) ? ` [${e.code || e.message}]` : '';
            pesan(
              'Belum tersimpan ke server' + detail +
              ' (dikirim: ' + d.kelas + ' | ' + d.mapel + (d.kok ? ' | kokurikuler' : '') + '). Isian AMAN ' +
              'di perangkat ini. Klik "Simpan" untuk mencoba lagi.',
              true
            );
            toast('Gagal menyimpan' + detail, false);

          }
        };

        const lanjut = () => {
          tulisDraf();
          gambar();
          simpan(false);
        };

        // Klik status -> baris memudar, lalu hilang.
        box.onchange = ev => {

          const r = ev.target;
          if (r.type !== 'radio') return;

          const i = +r.name.slice(3);
          if (!GP_STATUS.includes(r.value) || !sis[i]) return;

          statusSiswa[i] = r.value;

          const tr = r.closest('tr');
          if (tr) {
            tr.style.transition = 'opacity .2s';
            tr.style.opacity = '0';
          }

          setTimeout(lanjut, 200);
        };

        box.onclick = ev => {

          const b = ev.target.closest('button');
          if (!b) return;

          if (b.dataset.u !== undefined) {
            statusSiswa[+b.dataset.u] = '';
            tulisDraf();
            gambar();
          }
          else if (b.hasAttribute('data-s')) simpan(true);
          else if (b.hasAttribute('data-a')) {
            sis.forEach((s, i) => {
              if (!statusSiswa[i]) statusSiswa[i] = 'Hadir';
            });
            lanjut();
          }
          else if (b.hasAttribute('data-c')) tutup();
        };

        gambar();

        if (dipulihkan) {
          pesan(`Draf sebelumnya dipulihkan (${dipulihkan} siswa sudah terisi).`);
        }
      }

      bukaModal();

    };

    /* =================================================
       JALANKAN
    ================================================= */

    tampilBerikutnya();
    await tampilJadwal();

    // Status kartu (belum mulai -> berlangsung -> hilang) diperbarui otomatis.
    const elJdw = Q('jdw');

    const timer = setInterval(() => {

      if (!document.body.contains(elJdw)) {
        clearInterval(timer);
        return;
      }

      if (document.querySelector('.gp-modal')) return;

      tampilJadwal().catch(() => {});

    }, 30000);

    // Dari tautan Riwayat / Presensi Terlewat: langsung buka daftar siswa.
    if (qs.get('kelas') && qs.get('mapel')) {
      mulai(
        qs.get('tgl') || tanggalSekarang,
        qs.get('kelas'),
        qs.get('mapel'),
        qs.get('pid') || '',
        qs.get('p') || 1
      );
    }

  },


  /* =================================================
     REKAP PRESENSI
     Rekap() sebaiknya memakai:
       GuruPresensi.ratakan(await GuruPresensi.muatPresensi())
     agar data format baru dan lama terbaca bersama.
     Presensi kokurikuler muncul sebagai "Kokurikuler <mapel>".
  ================================================= */

  rekap() {
    return Rekap();
  },


  /* =================================================
     RIWAYAT PRESENSI  (+ Presensi Terlewat)
     Riwayat dan Presensi Terlewat sama-sama dipisah tab:
     Mapel Reguler | Kokurikuler.
     Memakai cache; daftar dirender bertahap di memori.
  ================================================= */

  async riwayat() {

    shell('Riwayat Presensi', '');

    Q('main').querySelector('h1').insertAdjacentHTML(
      'afterend',
      '<div class=card id=terlewat><small>Memeriksa 10 hari sekolah terakhir...</small></div>'
    );

    const HALAMAN = 100;

    /* ---------- kartu Presensi Terlewat (tab Reguler | Kokurikuler) ---------- */

    let jenisTerlewat = 'reguler';
    let daftarTerlewat = [];

    const tampilTerlewat = daftar => {

      daftarTerlewat = daftar;

      const tombolMuat =
        '<button type=button class=btn2 id=gp-muat>Muat Ulang</button>';

      if (!daftar.length) {
        Q('terlewat').innerHTML = `
          <h3>Presensi Terlewat</h3>
          <p>
            Semua jadwal dalam 10 hari sekolah terakhir
            sudah memiliki presensi lengkap.
          </p>
          <p>${tombolMuat}</p>
        `;
        return;
      }

      const nReg = daftar.filter(j => !GP_adaKok(j.mapel)).length,
        nKok = daftar.length - nReg,
        tampil = daftar.filter(j =>
          (jenisTerlewat === 'kokurikuler') === GP_adaKok(j.mapel)
        );

      Q('terlewat').innerHTML = `
        <h3>Presensi Terlewat (${daftar.length})</h3>

        <p><small>
          Jadwal pada 10 hari sekolah terakhir yang presensinya
          belum lengkap. Klik "Isi presensi" untuk melengkapi.
        </small></p>

        <div class=tab>
          <button type=button data-jt=reguler
            class="${jenisTerlewat === 'reguler' ? 'on' : ''}">
            Mapel Reguler (${nReg})
          </button>
          <button type=button data-jt=kokurikuler
            class="${jenisTerlewat === 'kokurikuler' ? 'on' : ''}">
            Kokurikuler (${nKok})
          </button>
        </div>

        ${
          tampil.length
            ? tabel(
                ['Tanggal', 'Jam', 'Mapel', 'Kelas', 'Kode', 'Terisi', ''],
                tampil.map(j => {

                  const tautan =
                    `input.html?tgl=${j.tanggal}` +
                    `&kelas=${encodeURIComponent(j.kelas)}` +
                    `&mapel=${encodeURIComponent(j.mapel)}` +
                    `&p=1` +
                    `&pid=${encodeURIComponent(j.pid)}`;

                  return `
                    <tr>
                      <td>${esc(tglID(j.tanggal, 1))}</td>
                      <td>${GP_formatJam(j.mnMulai)}–${GP_formatJam(j.mnSelesai)}</td>
                      <td>${esc(j.mapel)}</td>
                      <td>${esc(j.kelas)}</td>
                      <td>${esc(GP_teksKode(j))}</td>
                      <td>${j.terisi}/${j.jumlah}</td>
                      <td>
                        <a class=btn2 href="${tautan}">Isi presensi</a>
                      </td>
                    </tr>
                  `;
                })
              )
            : '<p>Tidak ada presensi terlewat pada kelompok ini.</p>'
        }

        <p>${tombolMuat}</p>
      `;
    };

    /* ---------- tabel riwayat (tab Reguler | Kokurikuler) ---------- */

    let jenisRiwayat = 'reguler';

    const tampilRiwayat = semua => {

      const g = [];

      const baru = semua.filter(p =>
        GP_barisBaru(p) && p.guruId == ME.uid
      );

      // Hanya dokumen reguler yang menggantikan data format lama
      // (dokumen kokurikuler memakai mapel asli yang sama, jadi tidak boleh ikut menyembunyikan).
      const adaBaru = new Set(
        baru.filter(p => !p.kok).map(p =>
          `${p.tanggal}|${p.kelas}|${p.mapel}|${+p.pertemuan || 1}`
        )
      );

      // Format baru: satu dokumen = satu baris riwayat.
      baru.forEach(p => g.push({
        t: p.tanggal,
        kl: p.kelas,
        mp: p.mapelJadwal || p.mapel,
        kok: !!p.kok,
        pt: +p.pertemuan || 1,
        pid: p.pid,
        mulai: p.mulai || '',
        st: p.rows.map(r => r.status)
      }));

      // Format lama: kelompokkan per tanggal|kelas|mapel|pertemuan,
      // kecuali sudah digantikan dokumen format baru. Dianggap reguler.
      const lama = new Map();

      semua.filter(p => !GP_barisBaru(p) && p.tanggal).forEach(p => {

        const k = [p.tanggal, p.kelas, p.mapel, +p.pertemuan || 1].join('|');

        if (adaBaru.has(k)) return;

        if (!lama.has(k)) {
          lama.set(k, {
            t: p.tanggal,
            kl: p.kelas,
            mp: p.mapel,
            kok: false,
            pt: +p.pertemuan || 1,
            pid: '',
            mulai: '',
            st: []
          });
        }

        lama.get(k).st.push(p.status);
      });

      lama.forEach(v => g.push(v));

      g.sort((a, b) =>
        b.t.localeCompare(a.t) ||
        String(b.mulai).localeCompare(String(a.mulai)) ||
        String(a.kl).localeCompare(String(b.kl))
      );

      const nReg = g.filter(r => !r.kok).length,
        nKok = g.length - nReg;

      const render = n => {

        const L = g.filter(r => (jenisRiwayat === 'kokurikuler') === r.kok),
          tampil = L.slice(0, n);

        Q('hasil').innerHTML =
          `<h3>Riwayat</h3>
           <div class=tab>
             <button type=button data-j=reguler class="${jenisRiwayat === 'reguler' ? 'on' : ''}">Mapel Reguler (${nReg})</button>
             <button type=button data-j=kokurikuler class="${jenisRiwayat === 'kokurikuler' ? 'on' : ''}">Kokurikuler (${nKok})</button>
           </div>` +

          (tampil.length ? tabel(
            [
              'Tanggal',
              'Kelas',
              'Mapel',
              'Pertemuan',
              'Hadir',
              'Izin',
              'Sakit',
              'Alpa',
              ''
            ],

            tampil.map(r => {

              const c = s => r.st.filter(x => x === s).length;

              const tautan =
                `input.html?tgl=${r.t}` +
                `&kelas=${encodeURIComponent(r.kl)}` +
                `&mapel=${encodeURIComponent(r.mp)}` +
                `&p=${r.pt}` +
                (r.pid ? `&pid=${encodeURIComponent(r.pid)}` : '');

              return `
                <tr>
                  <td>${esc(tglID(r.t, 1))}</td>
                  <td>${esc(r.kl)}</td>
                  <td>${esc(r.mp)}</td>
                  <td>${esc(r.pt)}</td>
                  <td>${c('Hadir')}</td>
                  <td>${c('Izin')}</td>
                  <td>${c('Sakit')}</td>
                  <td>${c('Alpa')}</td>

                  <td>
                    <a class=btn2 href="${tautan}">
                      Lihat / Koreksi
                    </a>
                  </td>
                </tr>
              `;

            })

          ) : '<p>Belum ada riwayat pada kelompok ini.</p>') +

          (
            n < L.length
              ? `<p>
                   <button class=btn2 id=lagi>
                     Tampilkan lebih banyak (${L.length - n} lagi)
                   </button>
                 </p>`
              : ''
          );

        if (n < L.length) {
          Q('lagi').onclick = () => render(n + HALAMAN);
        }

      };

      // Pindah tab (onclick, bukan addEventListener, agar tidak menumpuk).
      Q('hasil').onclick = e => {
        const b = e.target.closest('[data-j]');
        if (b) {
          jenisRiwayat = b.dataset.j;
          render(HALAMAN);
        }
      };

      render(HALAMAN);
    };

    /* ---------- muat (memakai cache; paksa hanya atas permintaan) ---------- */

    const muat = async paksa => {

      try {

        const { daftar, semua } = await GP_hitungTerlewat(paksa);

        tampilTerlewat(daftar);
        tampilRiwayat(semua);

      } catch (e) {

        Q('terlewat').innerHTML = `
          <h3>Presensi Terlewat</h3>
          <p class=bahaya>${esc(e.message)}</p>
        `;

      }
    };

    // Tab Terlewat + satu-satunya jalur baca ulang atas permintaan.
    Q('terlewat').onclick = async e => {

      const t = e.target.closest('[data-jt]');

      if (t) {
        jenisTerlewat = t.dataset.jt;
        tampilTerlewat(daftarTerlewat);
        return;
      }

      if (e.target.closest('#gp-muat')) await muat(true);
    };

    await muat(false);

  }

};

// Dipakai Rekap() / halaman lain agar ikut cache & format baru.
GuruPresensi.muatPresensi = GP_muatPresensi;

// Presensi kokurikuler diberi nama mapel jadwal ("Kokurikuler <mapel>")
// supaya terpisah dari mapel reguler di rekap.
GuruPresensi.ratakan = list => GP_ratakan(list.map(p =>
  GP_barisBaru(p) && p.kok
    ? { ...p, mapel: p.mapelJadwal || ('Kokurikuler ' + p.mapel) }
    : p
));