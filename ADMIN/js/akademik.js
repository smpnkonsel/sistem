/* =====================================================
   ADMIN > AKADEMIK
   Halaman: Jadwal Pelajaran (tampilan saja), Susun Jadwal (draf otomatis lalu diterapkan),
            Kalender Akademik, Jadwal Piket Guru, Rapor (Penerbitan).
   Pemakaian di HTML: Boot(()=>{AdmAkademik.jadwal()})  |  AdmAkademik.susunJadwal()  |  AdmAkademik.kalender()
                      AdmAkademik.piket()  |  AdmAkademik.rapor()

   OPTIMASI FIRESTORE:
   - Semua pembacaan koleksi lewat cache pusat Memo (assets/js/cache.js: TTL + anti-baca-ganda + invalidasi otomatis saat menulis).
   - Setelah tambah/hapus, cache diperbarui lokal (tidak membaca ulang seluruh koleksi).
   - Filter/ganti tab hanya menggambar ulang dari data di memori.
   - Simpan piket hanya menulis selisih (tambah/hapus yang benar-benar berubah).
   CATATAN: halaman lain yang MENULIS ke koleksi 'jadwal' (mis. Susun Jadwal saat "Terapkan")
   sebaiknya memanggil Memo.buang('jadwal') setelah berhasil menyimpan.

   DIALOG KONFIRMASI: pakai  await dialogKonfirm(pesan, {judul, ok, batal, bahaya})  sebagai
   pengganti confirm() bawaan browser. Mengembalikan true (lanjut) atau false (batal).
===================================================== */


/* =====================================================
   DIALOG KONFIRMASI (pengganti confirm() bawaan browser)
   Tutup dengan Esc atau klik di luar kotak = batal. Fokus terkunci di dalam dialog.
   bahaya:true -> fokus awal di tombol Batal dan tombol utama berwarna merah.
===================================================== */
function dialogKonfirm(pesan, opsi={}){return window.SAKTIUI?window.SAKTIUI.confirm(pesan,opsi):Promise.resolve(false)}

/* =====================================================
   KALENDER AKADEMIK: data & fungsi bantu
   Data per agenda: tanggal (mulai), sampai (opsional), jenis, ket.
   Jenis berawalan "Libur" = bukan hari efektif; dibaca Presensi lewat U.liburSet.
   Tombol "Impor dari file PDF" membaca PDF Kalender Pendidikan Dinas (PDF teks, bukan scan)
   -> pratinjau -> simpan. Pratinjau juga mencocokkan Hari Belajar Efektif (HBE) per bulan
   dengan angka yang tertulis di PDF.
   Tombol "Impor Kalender Konsel 2024/2025" tetap ada (data tertanam KONSEL_2425).
===================================================== */
const JENIS = ['Hari efektif', 'Libur', 'Libur semester', 'Ujian', 'Kegiatan'];
/* Kategori libur (field opsional `tipe`; data lama tanpa tipe tetap berlaku). Tanggal TIDAK diisi otomatis: admin menginput sesuai SKB / kalender pendidikan daerah. */
const TIPE_LIBUR = [['nasional', 'Libur nasional (tanggal merah)'], ['cuti', 'Cuti bersama'], ['semester', 'Libur semester'], ['sekolah', 'Libur sekolah / daerah (rapat guru, cuaca, dll.)'], ['lainnya', 'Libur lainnya']];
const kNamaTipe = t => (TIPE_LIBUR.find(x => x[0] === t) || [])[1] || '';
/* Tanggal impor: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, "25 Desember 2026". Format 2 digit tahun / ambigu ditolak. '' = kosong, null = tidak valid. */
const kBulan = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
function kParseTgl(v) {
  v = String(v == null ? '' : v).trim();
  if (!v) return '';
  let y, m, d, a;
  if ((a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v))) { y = +a[1]; m = +a[2]; d = +a[3]; }
  else if ((a = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(v))) { d = +a[1]; m = +a[2]; y = +a[3]; }
  else if ((a = /^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/.exec(v)) && kBulan[a[2].toLowerCase()]) { d = +a[1]; m = kBulan[a[2].toLowerCase()]; y = +a[3]; }
  else return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/* Helper tanggal mandiri (diberi awalan k agar tidak bentrok dengan helper.js / util.js) */
const kTgl = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const kFmt = s => {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${+d} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m - 1]} ${y}`;
};
const kLibur = j => /^Libur/i.test(j || '');
const kLiburSet = rows => {
  const s = new Set();
  rows.forEach(r => {
    if (!r.tanggal || !kLibur(r.jenis)) return;
    for (let d = new Date(r.tanggal + 'T00:00:00'), z = new Date((r.sampai || r.tanggal) + 'T00:00:00'); d <= z; d.setDate(d.getDate() + 1)) s.add(kTgl(d));
  });
  return s;
};

const rentang = r => esc(
  r.sampai && r.sampai !== r.tanggal
    ? `${kFmt(r.tanggal)} – ${kFmt(r.sampai)}`
    : kFmt(r.tanggal)
);

/* Data dari PDF Kalender Pendidikan Kab. Konawe Selatan TP 2024/2025.
   Format: [mulai, sampai, jenis, ket] */
const KONSEL_2425 = [
  ['2024-07-01', '2024-07-08', 'Libur semester', 'PPDB Tahun Pelajaran 2024/2025'],
  ['2024-07-08', '2024-07-10', 'Kegiatan', 'Awal masuk sekolah / Asesmen awal / MPLS SMP'],
  ['2024-08-17', '', 'Libur', 'HUT Kemerdekaan RI'],
  ['2024-09-02', '2024-09-07', 'Kegiatan', 'Persiapan/Gladi bersih ANBK SMP'],
  ['2024-09-09', '2024-09-14', 'Ujian', 'Pelaksanaan ANBK SMP'],
  ['2024-09-16', '', 'Libur', 'Maulid Nabi Muhammad SAW'],
  ['2024-09-23', '2024-09-28', 'Ujian', 'Pelaksanaan PTS/STS Ganjil'],
  ['2024-12-09', '2024-12-14', 'Ujian', 'Pelaksanaan PAS/SAS Ganjil'],
  ['2024-12-16', '2024-12-20', 'Kegiatan', 'Pengolahan nilai & PORSENI/Ekskul'],
  ['2024-12-21', '', 'Kegiatan', 'Penyerahan Buku Laporan Pendidikan (Ganjil)'],
  ['2024-12-22', '2024-12-31', 'Libur semester', 'Libur Semester Ganjil'],
  ['2024-12-25', '2024-12-26', 'Libur', 'Hari Raya Natal & Cuti Bersama'],
  ['2025-01-01', '', 'Libur', 'Tahun Baru Masehi'],
  ['2025-01-27', '', 'Libur', "Isra Mi'raj Nabi Muhammad SAW"],
  ['2025-01-29', '', 'Libur', 'Tahun Baru Imlek'],
  ['2025-03-03', '2025-03-08', 'Kegiatan', 'Pelaksanaan Pesantren Ramadhan'],
  ['2025-03-10', '2025-03-15', 'Ujian', 'Pelaksanaan PTS/STS Genap'],
  ['2025-03-26', '2025-03-31', 'Libur', 'Perkiraan libur sekitar Idul Fitri'],
  ['2025-03-29', '', 'Libur', 'Hari libur 29 Maret (di PDF tertulis "Wafat Isa Almasih", mohon cek)'],
  ['2025-04-01', '', 'Libur', 'Hari Raya Idul Fitri'],
  ['2025-04-02', '2025-04-07', 'Libur', 'Perkiraan libur Idul Fitri'],
  ['2025-04-18', '', 'Libur', 'Wafat Isa Al-Masih'],
  ['2025-05-01', '', 'Libur', 'Hari Buruh Nasional'],
  ['2025-05-02', '', 'Libur', 'HUT Konsel / Hardiknas'],
  ['2025-05-13', '', 'Libur', 'Hari Raya Waisak'],
  ['2025-05-13', '2025-05-18', 'Ujian', 'Pelaksanaan US/USBN SMP (menunggu petunjuk Kemdikbudristek)'],
  ['2025-05-29', '', 'Libur', 'Kenaikan Isa Almasih'],
  ['2025-06-01', '', 'Libur', 'Hari Lahir Pancasila'],
  ['2025-06-02', '2025-06-09', 'Ujian', 'Pelaksanaan PAS/SAS Genap'],
  ['2025-06-07', '', 'Libur', 'Hari Raya Idul Adha'],
  ['2025-06-10', '2025-06-20', 'Kegiatan', 'Pengolahan nilai & PORSENI/Ekskul'],
  ['2025-06-21', '', 'Kegiatan', 'Penyerahan Buku Laporan Pendidikan (Genap)'],
  ['2025-06-23', '2025-06-30', 'Libur semester', 'Libur kenaikan kelas (keterangan di PDF kosong, mohon cek)']
];

/* Hari belajar efektif per bulan: Senin–Sabtu yang tidak termasuk tanggal libur.
   Rentang bulan mengikuti data kalender. */
function hbePerBulan(rows) {
  const libur = kLiburSet(rows),
    hasil = {},
    ts = rows.map(r => r.tanggal).filter(Boolean).sort();
  if (!ts.length) return hasil;

  const [y0, m0] = ts[0].split('-').map(Number),
    [y1, m1] = ts.at(-1).split('-').map(Number);

  for (let d = new Date(y0, m0 - 1, 1); d <= new Date(y1, m1, 0); d.setDate(d.getDate() + 1)) {
    const k = kTgl(d).slice(0, 7);
    hasil[k] = hasil[k] || 0;
    if (d.getDay() === 0 || libur.has(kTgl(d))) continue;
    hasil[k]++;
  }
  return hasil;
}

/* ═══ Pembaca PDF Kalender Pendidikan (satu objek PDFKAL, tidak menambah nama global lain) ═══
   baca(file)          -> daftar baris teks PDF (pdf.js dimuat dari cdnjs saat pertama dipakai)
   parse(baris)        -> {agenda:[{tanggal,sampai,jenis,ket,cat?}], hbe:{'2024-07':21,…}, y1, y2}
   banding(rows,y1,y2) -> HBE per bulan "gaya PDF Dinas" dari agenda yang dipilih            */
const PDFKAL = (() => {
  const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, sep: 9, okt: 10, nov: 11, des: 12 },
    RX_AGENDA = /(^|[^\d/])(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s+(Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|Mei|Juni?|Juli?|Agu(?:stus)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Nov(?:ember)?|Des(?:ember)?)\.?\s*:/gi,
    RX_HBE = /HBE\s*=\s*(\d+)\s*\/\s*ME\s*=\s*(\d+)\s*\(SMP\)/gi,
    p2 = n => String(n).padStart(2, '0'),
    iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
    obj = s => new Date(s + 'T00:00:00'),
    PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';

  const jenisDari = k =>
    /libur semester|PPDB/i.test(k) ? 'Libur semester' :
    /^(persiapan|gladi)/i.test(k) ? 'Kegiatan' :
    /pelaksanaan\s+(PTS|STS|PAS|SAS|ANBK|US)/i.test(k) ? 'Ujian' :
    /libur|hari raya|tahun baru|natal|wafat|maulid|isra|kenaikan|waisak|buruh|pancasila|kemerdekaan|cuti|imlek|hardiknas/i.test(k) ? 'Libur' :
    'Kegiatan';

  /* Baca PDF -> daftar baris teks (item sebaris dikelompokkan lewat koordinat y) */
  async function baca(file) {
    if (!window.pdfjsLib) {
      await new Promise((ok, gagal) => {
        const s = document.createElement('script');
        s.src = PDFJS + 'pdf.min.js';
        s.onload = ok;
        s.onerror = () => gagal(new Error('Gagal memuat pdf.js. Periksa koneksi internet.'));
        document.head.appendChild(s);
      });
      pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
    }

    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    } catch (er) {
      throw new Error('PDF tidak dapat dibuka (rusak atau diproteksi password).');
    }

    const baris = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const tc = await (await pdf.getPage(p)).getTextContent(),
        rows = [];

      tc.items.forEach(it => {
        if (!it.str.trim()) return;
        const y = it.transform[5],
          x = it.transform[4];
        let r = rows.find(r => Math.abs(r.y - y) < 2);
        if (!r) rows.push(r = { y, it: [] });
        r.it.push({ x, s: it.str });
      });

      rows.sort((a, b) => b.y - a.y).forEach(r =>
        baris.push(
          r.it.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim()
        )
      );
    }
    return baris;
  }

  /* Baris teks -> agenda + angka HBE per bulan */
  function parse(baris) {
    const th = baris.join('\n').match(/(\d{4})\s*\/\s*(\d{4})/);
    if (!th) throw new Error('Tahun pelajaran (mis. 2024/2025) tidak ditemukan. PDF mungkin hasil scan/foto atau bukan kalender pendidikan.');

    const y1 = +th[1],
      y2 = +th[2],
      agenda = [],
      lihat = new Set(),
      hb = [];

    baris.forEach(row => {
      for (const m of row.matchAll(RX_HBE)) hb.push(+m[1]);

      const ms = [...row.matchAll(RX_AGENDA)];
      ms.forEach((m, i) => {
        const bln = BLN[m[4].slice(0, 3).toLowerCase()],
          thn = bln >= 7 ? y1 : y2,
          akhir = i + 1 < ms.length ? ms[i + 1].index + ms[i + 1][1].length : undefined,
          ket = row.slice(m.index + m[0].length, akhir)
            .replace(/\s*\*\s*SEMESTER\s+(GANJIL|GENAP).*$/i, '')
            .trim();

        // agenda khusus SD/MI dilewati
        if (/\b(SD|MI|SDLB|PAUD)\b|Paket A/.test(ket) && !/SMP|MTs|Paket B/.test(ket)) return;

        const tg = n => `${thn}-${p2(bln)}-${p2(n)}`,
          a = +m[2],
          z = m[3] ? +m[3] : 0,
          r = {
            tanggal: tg(a),
            sampai: z > a ? tg(z) : '',
            jenis: ket ? jenisDari(ket) : 'Libur semester',
            ket: ket || '(keterangan di PDF kosong, mohon cek)'
          },
          kunci = r.tanggal + '|' + r.ket;

        if (!lihat.has(kunci)) {
          lihat.add(kunci);
          agenda.push(r);
        }
      });
    });

    /* Libur semester yang berakhir di hari yang sama dengan awal agenda lain
       (mis. PPDB 1–8 Juli & MPLS 8–10 Juli): akhir libur dimajukan 1 hari */
    agenda.forEach(r => {
      if (r.jenis === 'Libur semester' && r.sampai &&
          agenda.some(x => x !== r && !/^Libur/i.test(x.jenis) && x.tanggal === r.sampai)) {
        const d = obj(r.sampai);
        d.setDate(d.getDate() - 1);
        r.sampai = iso(d) > r.tanggal ? iso(d) : '';
        r.cat = 'Tanggal akhir dimajukan 1 hari karena bertumpuk dengan agenda berikutnya';
      }
    });

    agenda.sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    const hbe = {};
    if (hb.length === 12) {
      hb.forEach((n, i) => {
        const b = (6 + i) % 12 + 1;
        hbe[`${b >= 7 ? y1 : y2}-${p2(b)}`] = n;
      });
    }
    return { agenda, hbe, y1, y2 };
  }

  /* Cara PDF Dinas menghitung HBE: Senin–Sabtu, di luar Libur*, PAS/SAS, ANBK, US,
     pengolahan nilai/PORSENI, penyerahan buku laporan, dan Pesantren Ramadhan.
     MPLS, gladi bersih, dan PTS/STS tetap dihitung efektif. */
  const efektif = r =>
    /^Libur/i.test(r.jenis) ? false :
    r.jenis === 'Ujian' ? /PTS|STS/i.test(r.ket) :
    r.jenis === 'Kegiatan' ? /awal masuk|MPLS|persiapan|gladi/i.test(r.ket) :
    true;

  function banding(rows, y1, y2) {
    const non = new Set(),
      hasil = {};

    rows.forEach(r => {
      if (!r.tanggal || efektif(r)) return;
      for (let d = obj(r.tanggal), z = obj(r.sampai || r.tanggal); d <= z; d.setDate(d.getDate() + 1)) {
        non.add(iso(d));
      }
    });

    for (let d = new Date(y1, 6, 1); d <= new Date(y2, 5, 30); d.setDate(d.getDate() + 1)) {
      const k = iso(d).slice(0, 7),
        o = hasil[k] = hasil[k] || { n: 0, hari: [] };
      if (d.getDay() !== 0 && !non.has(iso(d))) {
        o.n++;
        o.hari.push(d.getDate());
      }
    }
    return hasil;
  }

  return { baca, parse, banding, NAMA };
})();

/* Label kelompok tabel (didukung crud di [C]):
   Juli–Des = Semester Ganjil TP th/th+1, Jan–Jun = Semester Genap TP th-1/th */
const semesterDari = r => {
  const th = +(r.tanggal || '').slice(0, 4),
    b = +(r.tanggal || '').slice(5, 7);
  return !th ? 'Tanpa tanggal'
    : b >= 7 ? `Semester Ganjil ${th}/${th + 1}`
    : `Semester Genap ${th - 1}/${th}`;
};

/* Simpan banyak agenda sekaligus (batch Firestore, maks 400 per batch).
   Setelah tiap batch berhasil, cache 'kalender' ditambah secara lokal (tanpa baca ulang). */
async function tambahBanyakAgenda(rows) {
  for (let i = 0; i < rows.length; i += 400) {
    const b = fs.batch(), baru = [];
    rows.slice(i, i + 400).forEach(r => {
      const ref = fs.collection('kalender').doc(), d = { ...r, dibuat: Date.now() };
      b.set(ref, d);
      baru.push({ id: ref.id, ...d });
    });
    await b.commit();
    const c = Memo.lihat('kalender');
    if (c) { c.push(...baru); Memo.sahkan('kalender'); }
  }
}

/* =====================================================
   HALAMAN ADMIN > AKADEMIK
===================================================== */
const AdmAkademik = {

  /* ---------- Jadwal Pelajaran: HANYA TAMPILAN ----------
     Menampilkan jadwal yang berlaku per hari: jam, kelas, mapel, guru.
     Tidak ada tombol tambah/susun/ekspor. Penyusunan ada di halaman Susun Jadwal.
     Data dibaca sekali (cache); ganti filter hanya menggambar ulang. */
  async jadwal(v = document.getElementById('main'), paksa = false) {
    const [rows, gr, kl] = await Promise.all([
        Memo.ambil('jadwal', paksa),
        Memo.ambil('opts:@guru', paksa, () => opts('@guru')),
        Memo.ambil('opts:@kelas', paksa, () => opts('@kelas'))
      ]),
      GN = {},
      kelas = kl.map(x => x[0]);
    gr.forEach(([u, n]) => GN[u] = n);

    v.innerHTML = `<style>
  .jgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;width:100%;align-items:start}
  .jgrid .box{
    max-width:none;margin:0;padding:12px;min-width:0;
    border:1px solid rgba(128,128,128,.35);   /* batas kartu, aman di mode terang & gelap */
    border-radius:12px;
  }
  .jgrid .box h4{margin:0 0 10px;padding-bottom:8px;border-bottom:2px solid rgba(128,128,128,.25)}
  .jgrid .tbl{width:100%;table-layout:auto}
  .jgrid .tbl th,.jgrid .tbl td{white-space:normal;word-break:break-word;vertical-align:top}
  .jgrid .tbl th:nth-child(2),.jgrid .tbl td:nth-child(2){white-space:nowrap;word-break:normal}
  @media (max-width:800px){.jgrid{grid-template-columns:minmax(0,1fr)}}
</style>
      <div class="box" style="max-width:none"><h4>Jadwal Pelajaran</h4>
        <div class="alat" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">
          <label>Hari <select id="fh"><option value="">Semua hari</option>${HARI_SEK.map(h => `<option>${esc(h)}</option>`).join('')}</select></label>
          <label>Kelas <select id="fk"><option value="">Semua kelas</option>${kelas.map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
          <button class="btn2 ghost" id="fr">Muat ulang</button>
        </div></div>
      <div id="jt" class="jgrid"></div>`;

    const tampil = () => {
      const fh = document.getElementById('fh').value,
        fk = document.getElementById('fk').value,
        hari = HARI_SEK.filter(h => !fh || h === fh)
          .map(h => ({
            h,
            r: rows.filter(x => x.hari === h && (!fk || x.kelas === fk))
              .sort((a, b) => String(a.jam).localeCompare(String(b.jam), 'id', { numeric: true }) || urutKelas(a.kelas, b.kelas))
          }))
          .filter(x => x.r.length);

      document.getElementById('jt').innerHTML = hari.length
        ? hari.map(({ h, r }) => `<div class="box"><h4>${esc(h)} <span class="hint">(${r.length} jam)</span></h4>
            <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Jam</th><th>Kelas</th><th>Mapel</th><th>Guru</th></tr></thead><tbody>
            ${r.map(x => `<tr><td>${esc(x.jam)}</td><td>${esc(x.kelas)}</td><td>${esc(x.mapel)}</td><td>${esc(x.guru || GN[x.guruId] || '')}</td></tr>`).join('')}
            </tbody></table></div></div>`).join('')
        : '<p class="hint" style="margin:10px 0;grid-column:1/-1">Belum ada jadwal pelajaran.</p>';
    };

    document.getElementById('fh').onchange = document.getElementById('fk').onchange = tampil;
    document.getElementById('fr').onclick = () => AdmAkademik.jadwal(v, true);
    tampil();
  },

  /* ---------- Kalender Akademik ---------- */
  async kalender(v = document.getElementById('main'), paksa = false) {
    const $ = id => document.getElementById(id);
    if (paksa) Memo.buang('kalender');

    v.innerHTML = `<style>
        .kal{max-width:100%}
        .kal .box{max-width:none;overflow:visible;box-sizing:border-box}
        .kal .kgrid,.kal .hasil{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;width:100%;align-items:start}
        .kal .hasil{margin-top:12px}
        .kal .kgrid .box{margin:0}

        /* kartu pembatas kiri-kanan */
        .kal .kgrid>.box,.kal .hasil>div{
          border:1.5px solid rgba(100,116,139,.45);
          border-radius:14px;
          box-shadow:0 1px 3px rgba(0,0,0,.08);
          min-width:0;box-sizing:border-box}
        .kal .hasil>div{padding:14px 16px;background:rgba(255,255,255,.25)}

        /* form tambah agenda */
        .kal .kform{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;align-items:end}
        .kal .kform label{display:flex;flex-direction:column;gap:4px;font-size:.9em}
        .kal .kform input,.kal .kform select{width:100%;box-sizing:border-box}
        .kal .kform .kket{grid-column:span 2}

        /* tabel: selalu muat lebar kartu, tanpa geser */
        .kal .tbl{width:100%;table-layout:auto}
        .kal .tbl td,.kal .tbl th{vertical-align:top;white-space:normal;word-break:break-word;overflow-wrap:anywhere}
        .kal .tbl td.tg{white-space:nowrap;overflow-wrap:normal;word-break:normal;width:1%}
        .kal .tbl select,.kal .tbl input:not([type=checkbox]){width:100%;min-width:0;max-width:100%;box-sizing:border-box}
        .kal .kgrid .tbl td:last-child,.kal .kgrid .tbl th:last-child{width:84px;text-align:center}
        .kal .tbtn{display:flex;flex-wrap:wrap;gap:8px}

        @media (max-width:1000px){.kal .kgrid,.kal .hasil{grid-template-columns:minmax(0,1fr)}.kal .kform .kket{grid-column:auto}}
      </style>
      <div class="kal">
        <div class="box"><div class="tbtn">
          <button class="btn2" id="kp">Impor dari file PDF</button>
          <input type="file" id="kf" accept="application/pdf" style="display:none">
          <button class="btn2 ghost" id="ki">Impor Kalender Konsel 2024/2025</button>
          <button class="btn2" id="kx">Impor Excel / CSV</button>
          <input type="file" id="kxf" accept=".csv,.xlsx,.xls" style="display:none">
          <button class="btn2 ghost" id="kxt">Unduh templat CSV</button>
          <button class="btn2 ghost" id="kd">Periksa data pada hari libur</button>
          <button class="btn2 ghost" id="kh">Hitung hari efektif</button>
          <button class="btn2 ghost" id="kmu">Muat ulang</button></div>
          <div id="kst" style="margin:12px 0"></div>
          <p class="hint">Jenis berawalan <b>Libur</b> dilewati otomatis di Presensi. <b>Impor dari file PDF</b> membaca Kalender Pendidikan Dinas (harus PDF teks, bukan hasil scan/foto), menampilkan pratinjau yang bisa diedit, lalu mencocokkan HBE per bulan dengan angka di PDF. Agenda yang sudah ada tidak ditimpa.</p>
          <div id="kr"></div></div>
        <div id="kt"></div>
      </div>`;

    const q = s => $('kr').querySelector(s),
      muat = () => tabelAgenda($('kt')),
      kunciAgenda = x => [x.tanggal + '|' + (x.sampai || '') + '|' + x.jenis, x.tanggal + '|' + (x.ket || '')];

    /* rentang tanggal tampil dua baris: "9 Des 2024 –" lalu "14 Des 2024" di bawahnya */
    const tgl = r => String(rentang(r)).replace(/\s+[–—-]\s+/, ' –<br>');

    $('kmu').onclick = () => AdmAkademik.kalender(v, true);

    /* ----- Status kalender + peringatan bila pengaturan semester belum lengkap ----- */
    const segarkanKalender = async () => { Memo.buang('kalender'); await Kalender.siap(true); statusPanel(); };
    function statusPanel() {
      const S = Kalender.data, kurang = Kalender.kekurangan(), ck = cekHari(hariIni());
      if (!S) { $('kst').innerHTML = ''; return; }
      $('kst').innerHTML = `<div class="box" style="border-left:4px solid ${kurang.length ? '#e0554f' : '#2f9e44'}">
        <b>Semester ${esc(S.sem)} ${esc(S.ta)}</b> &middot; belajar ${esc(Kalender.fmt(S.mulai) || '?')} s.d. ${esc(Kalender.fmt(S.selesai) || '?')} &middot; ${S.hari ? S.hari + ' hari sekolah' : 'hari sekolah belum diatur'} &middot; ${S.libur.length} agenda libur<br>
        <span class="hint">Hari ini (${esc(Kalender.fmt(hariIni()))}): ${ck.efektif ? '<b>hari efektif</b>' : '<b>bukan hari efektif</b> &mdash; ' + esc(ck.alasan)}</span>
        ${kurang.length ? `<ul style="margin:8px 0 6px 18px">${kurang.map(x => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn2" href="${ROOT}ADMIN/akademik/periode.html">Atur tanggal di Periode Akademik</a>` : ''}</div>`;
    }
    statusPanel();

    /* ----- Impor Excel / CSV (tanpa tanggal bawaan: hanya isi file Anda) ----- */
    $('kxt').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufefftanggal,sampai,jenis,tipe,keterangan\r\n'], { type: 'text/csv;charset=utf-8' }));
      a.download = 'templat-kalender-libur.csv'; a.click(); URL.revokeObjectURL(a.href);
      toast('Isi kolom: tanggal (YYYY-MM-DD atau DD/MM/YYYY), sampai (opsional), jenis (Libur / Libur semester / ...), tipe (nasional, cuti, semester, sekolah, lainnya), keterangan.');
    };
    $('kx').onclick = () => $('kxf').click();
    $('kxf').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = '';
      if (!f) return;
      try {
        toast('Membaca file…');
        const tabel = await ImpUmum.bacaTabel(f, 'Libur');
        if (tabel.length < 2) return toast('File kosong atau tidak ada baris data.', false);
        const norm = x => String(x || '').toLowerCase().replace(/[^a-z]/g, ''),
          ALIAS = { tanggal: ['tanggal', 'tgl', 'mulai', 'tanggalmulai'], sampai: ['sampai', 'sd', 'akhir', 'tanggalakhir', 'selesai', 'sampaidengan'], jenis: ['jenis'], tipe: ['tipe', 'kategori'], ket: ['keterangan', 'ket', 'uraian', 'kegiatan'] },
          peta = {};
        tabel[0].forEach((c, i) => { for (const [k, al] of Object.entries(ALIAS)) if (al.includes(norm(c)) && peta[k] === undefined) peta[k] = i; });
        if (peta.tanggal === undefined || peta.ket === undefined) return toast('Baris judul harus memuat kolom "tanggal" dan "keterangan".', false);
        const ada = await Memo.ambil('kalender'), kd = new Set();
        ada.forEach(x => kunciAgenda(x).forEach(k => kd.add(k)));
        const dalam = new Set(), hasil = tabel.slice(1).map((b, i) => {
          const g = k => (peta[k] === undefined ? '' : String(b[peta[k]] || '').trim()),
            r = { no: i + 2, tanggal: kParseTgl(g('tanggal')), sampai: kParseTgl(g('sampai')), ket: g('ket'), pesan: '' };
          const jr = g('jenis') || 'Libur';
          r.jenis = JENIS.find(j => j.toLowerCase() === jr.toLowerCase());
          const tp = norm(g('tipe'));
          r.tipe = !tp ? '' : /nasional|merah/.test(tp) ? 'nasional' : /cuti/.test(tp) ? 'cuti' : /semester/.test(tp) ? 'semester' : /sekolah|daerah|lokal/.test(tp) ? 'sekolah' : 'lainnya';
          if (!r.jenis) r.pesan = 'Jenis tidak dikenal (pakai: ' + JENIS.join(', ') + ')';
          else if (r.tanggal === null || r.tanggal === '') r.pesan = 'Tanggal kosong / format tidak dikenali';
          else if (r.sampai === null) r.pesan = 'Tanggal "sampai" tidak dikenali';
          else if (r.sampai && r.sampai < r.tanggal) r.pesan = '"Sampai" sebelum tanggal mulai';
          else if (!r.ket) r.pesan = 'Keterangan kosong';
          if (!r.pesan) {
            if (r.sampai === r.tanggal) r.sampai = '';
            if (kLibur(r.jenis) && !r.tipe) r.tipe = /semester/i.test(r.jenis) ? 'semester' : 'lainnya';
            const kk = kunciAgenda(r);
            if (kk.some(k => kd.has(k) || dalam.has(k))) r.pesan = 'Sudah ada (dilewati)', r.dobel = true;
            else kk.forEach(k => dalam.add(k));
          }
          return r;
        });
        const baik = hasil.filter(r => !r.pesan), salah = hasil.filter(r => r.pesan && !r.dobel), dobel = hasil.filter(r => r.dobel);
        $('kr').innerHTML = `<p style="margin-top:10px"><b>${baik.length} baris siap disimpan</b>${dobel.length ? `, ${dobel.length} sudah ada` : ''}${salah.length ? `, <span style="color:#dc2626">${salah.length} bermasalah</span>` : ''}. Periksa dulu; tidak ada tanggal yang ditambahkan otomatis.</p>
          <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Baris</th><th>Tanggal</th><th>Sampai</th><th>Jenis</th><th>Kategori</th><th>Keterangan</th><th>Status</th></tr></thead><tbody>
          ${hasil.map(r => `<tr><td>${r.no}</td><td>${esc(r.tanggal || '')}</td><td>${esc(r.sampai || '')}</td><td>${esc(r.jenis || '')}</td><td>${esc(kNamaTipe(r.tipe))}</td><td>${esc(r.ket)}</td><td style="color:${r.pesan ? (r.dobel ? '#888' : '#dc2626') : '#2f9e44'}">${esc(r.pesan || 'Siap')}</td></tr>`).join('')}</tbody></table></div>
          <p class="tbtn" style="margin-top:10px"><button class="btn" id="kxs" ${baik.length ? '' : 'disabled'}>Simpan ${baik.length} agenda</button><button class="btn2 ghost" id="kxb">Batal</button></p>`;
        $('kxb').onclick = () => { $('kr').innerHTML = ''; };
        $('kxs').onclick = async () => {
          $('kxs').disabled = true;
          try {
            await tambahBanyakAgenda(baik.map(r => ({ tanggal: r.tanggal, sampai: r.sampai || '', jenis: r.jenis, ...(r.tipe ? { tipe: r.tipe } : {}), ket: r.ket })));
            $('kr').innerHTML = ''; await segarkanKalender(); muat(); toast(baik.length + ' agenda tersimpan');
          } catch (er) { $('kxs').disabled = false; toast('Gagal menyimpan: ' + er.message, false); }
        };
      } catch (er) { toast('Gagal membaca file: ' + er.message, false); }
    };

    /* ----- Daftar data lama yang jatuh pada hari bukan-efektif (hanya ditampilkan, tidak diubah/dihapus) ----- */
    $('kd').onclick = async () => {
      $('kd').disabled = true; toast('Memeriksa jurnal dan presensi…');
      try {
        await Kalender.siap();
        const [jr, pr] = await Promise.all([DB.list('jurnal', { paksa: true }), DB.list('presensi', { paksa: true })]), rows = [], lihat = new Set();
        jr.forEach(j => { const c = cekHari(j.tanggal); if (j.tanggal && !c.efektif) rows.push([j.tanggal, 'Jurnal ' + (j.jenis || ''), j.guru || '', j.kelas || '', j.mapel || '', c.alasan]); });
        pr.forEach(p => { const c = cekHari(p.tanggal), k = [p.tanggal, p.kelas, p.mapel, p.guruId || p.guru].join('|'); if (p.tanggal && !c.efektif && !lihat.has(k)) { lihat.add(k); rows.push([p.tanggal, 'Presensi', p.guru || '', p.kelas || '', p.mapel || '', c.alasan]); } });
        rows.sort((a, b) => a[0].localeCompare(b[0]));
        $('kr').innerHTML = `<p style="margin-top:10px"><b>${rows.length} data</b> jurnal/presensi tercatat pada hari yang bukan hari efektif (periode ${esc(Periode.label(TA(), SEM()))}). Data ini <b>tidak diubah atau dihapus</b>; periksa apakah tanggalnya benar atau libur di kalender perlu dikoreksi.</p>
          ${rows.length ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Tanggal</th><th>Data</th><th>Guru</th><th>Kelas</th><th>Mapel</th><th>Keterangan hari</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td>${esc(i === 0 ? kFmt(c) : c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`;
      } catch (er) { toast('Gagal memeriksa: ' + er.message, false); }
      $('kd').disabled = false;
    };

    /* ----- Impor dari PDF ----- */
    $('kp').onclick = () => $('kf').click();
    $('kf').onchange = async ev => {
      const f = ev.target.files[0];
      ev.target.value = '';
      if (!f) return;
      try {
        toast('Membaca PDF…');
        const hasil = PDFKAL.parse(await PDFKAL.baca(f));
        if (!hasil.agenda.length) return toast('Tidak ada agenda terbaca. PDF mungkin hasil scan/foto.', false);
        const ada = await Memo.ambil('kalender');
        pratinjau(hasil, ada);
      } catch (er) {
        toast(er.message, false);
      }
    };

    function pratinjau(hasil, ada) {
      const { agenda: ag, hbe, y1, y2 } = hasil,
        kunciLama = new Set(ada.flatMap(kunciAgenda)),
        sudah = ag.map(r => kunciLama.has(r.tanggal + '|' + (r.sampai || '') + '|' + r.jenis) || kunciLama.has(r.tanggal + '|' + r.ket));

      const ganjil = i => ag[i].tanggal.slice(0, 4) === String(y1) && ag[i].tanggal.slice(5, 7) >= '07',
        barisAg = i => {
          const r = ag[i];
          return `<tr><td style="width:1%"><input type="checkbox" data-i="${i}"${sudah[i] ? '' : ' checked'}></td><td class="tg">${tgl(r)}</td>
            <td><select data-j="${i}" aria-label="Jenis agenda">${JENIS.map(j => `<option${j === r.jenis ? ' selected' : ''}>${esc(j)}</option>`).join('')}</select></td>
            <td><input data-k="${i}" value="${esc(r.ket)}">${sudah[i] ? '<div class="hint">Sudah ada di kalender, tidak dicentang.</div>' : ''}${r.cat ? `<div class="hint">${esc(r.cat)}</div>` : ''}</td></tr>`;
        },
        tabelAg = (judul, idx) => `<h4 style="margin:14px 0 4px">${judul} <span class="hint">(${idx.length} agenda)</span></h4>
          <table class="tbl"><tbody>${idx.map(barisAg).join('') || '<tr><td class="hint">Tidak ada agenda.</td></tr>'}</tbody></table>`,
        semua = ag.map((_, i) => i);

      $('kr').innerHTML = `<p style="margin-top:10px"><b>${ag.length} agenda terbaca</b> dari kalender TP ${y1}/${y2}. Periksa, ubah jenis/keterangan bila perlu, hapus centang yang tidak diperlukan.</p>`
        + tabelAg(`Semester Ganjil (Juli–Desember ${y1})`, semua.filter(ganjil))
        + tabelAg(`Semester Genap (Januari–Juni ${y2})`, semua.filter(i => !ganjil(i)))
        + `<div id="kb"></div><button class="btn2" id="ks" style="margin-top:8px">Simpan agenda terpilih</button>`;

      /* baca kembali isi pratinjau (termasuk perubahan pengguna) */
      const ambil = () => ag.map((r, i) => ({
        tanggal: r.tanggal,
        sampai: r.sampai,
        jenis: q(`[data-j="${i}"]`).value,
        ket: q(`[data-k="${i}"]`).value.trim(),
        pilih: q(`[data-i="${i}"]`).checked
      }));

      /* cocokkan HBE hitungan aplikasi dengan angka di PDF */
      function cocokkan() {
        const kb = q('#kb');
        if (Object.keys(hbe).length !== 12) {
          kb.innerHTML = '<p class="hint" style="margin-top:10px">Angka HBE per bulan tidak ditemukan di PDF, pencocokan dilewati.</p>';
          return;
        }

        const rows = ambil().filter(r => r.pilih),
          hit = PDFKAL.banding(rows, y1, y2),
          ks = Object.keys(hbe).sort();
        let cocok = 0;

        const status = (a, b) => a === b ? '✓ cocok' : `⚠ selisih ${b - a > 0 ? '+' : ''}${b - a}`,
          bagian = (judul, kunci) => {
            let sa = 0, sb = 0;
            const tr = kunci.map(k => {
              const [th, bl] = k.split('-'),
                a = hbe[k],
                b = hit[k] ? hit[k].n : 0;
              sa += a;
              sb += b;
              if (a === b) cocok++;
              return `<tr><td>${PDFKAL.NAMA[+bl - 1]} ${th}</td><td>${a}</td><td>${b}</td><td>${status(a, b)}</td></tr>` +
                (a === b ? '' : `<tr><td colspan="4" class="hint">Tanggal yang terhitung efektif: ${hit[k] && hit[k].hari.length ? hit[k].hari.join(', ') : 'tidak ada'}. Bandingkan dengan kotak putih (tanpa warna) pada bulan ini di PDF, lalu tambah/ubah agenda yang kurang.</td></tr>`);
            }).join('');
            return `<h4 style="margin:14px 0 4px">${judul}</h4><table class="tbl"><thead><tr><th>Bulan</th><th>HBE PDF</th><th>Hitungan aplikasi</th><th>Status</th></tr></thead><tbody>${tr}
              <tr><td><b>Jumlah</b></td><td><b>${sa}</b></td><td><b>${sb}</b></td><td>${status(sa, sb)}</td></tr></tbody></table>`;
          },
          gj = bagian(`HBE Semester Ganjil (Juli–Desember ${y1})`, ks.filter(k => +k.slice(5) >= 7)),
          gn = bagian(`HBE Semester Genap (Januari–Juni ${y2})`, ks.filter(k => +k.slice(5) < 7));

        kb.innerHTML = `<p style="margin-top:12px"><b>Pencocokan HBE dengan PDF:</b> ${cocok} dari 12 bulan cocok. Total HBE di PDF: ${ks.reduce((s, k) => s + hbe[k], 0)} hari.</p>` + gj + gn +
          `<p class="hint">Selisih tidak selalu berarti salah baca: kotak berwarna di PDF kadang tidak sama dengan tulisan keterangannya. Anda bisa menyimpan dulu lalu memperbaiki lewat tabel agenda di bawah.</p>`;
      }

      $('kr').oninput = $('kr').onchange = ev => {
        if (ev.target.closest('table') && ev.target.closest('#kb') == null) cocokkan();
      };
      cocokkan();

      q('#ks').onclick = async () => {
        try {
          const lama = await Memo.ambil('kalender'),
            kunci = new Set(lama.flatMap(kunciAgenda)),
            baru = ambil()
              .filter(r => r.pilih && r.ket && !kunci.has(r.tanggal + '|' + (r.sampai || '') + '|' + r.jenis) && !kunci.has(r.tanggal + '|' + r.ket))
              .map(({ tanggal, sampai, jenis, ket }) => ({ tanggal, sampai, jenis, ket }));

          if (!baru.length) return toast('Tidak ada agenda baru untuk disimpan');
          await tambahBanyakAgenda(baru);
          $('kr').innerHTML = '';
          toast(baru.length + ' agenda diimpor');
          muat();
        } catch (er) {
          Memo.buang('kalender');   // status penulisan tidak pasti: baca ulang saat dibutuhkan
          toast(er.message, false);
        }
      };
    }

    /* ----- Impor data tertanam Konsel 2024/2025 ----- */
    $('ki').onclick = async () => {
      try {
        const ada = await Memo.ambil('kalender'),
          kunci = new Set(ada.map(x => x.tanggal + '|' + (x.ket || ''))),
          baru = KONSEL_2425
            .filter(([t, , , k]) => !kunci.has(t + '|' + k))
            .map(([tanggal, sampai, jenis, ket]) => ({ tanggal, sampai, jenis, ket }));

        if (!baru.length) return toast('Semua agenda sudah ada');
        await tambahBanyakAgenda(baru);
        toast(baru.length + ' agenda diimpor');
        muat();
      } catch (er) {
        Memo.buang('kalender');
        toast(er.message, false);
      }
    };

    /* ----- Hitung hari efektif dari agenda yang tersimpan (dari cache, tanpa baca ulang) ----- */
    $('kh').onclick = async () => {
      const h = hbePerBulan(await Memo.ambil('kalender')),
        kunci = Object.keys(h).sort(),
        tot = kunci.reduce((s, k) => s + h[k], 0);

      if (!tot && !kunci.length) {
        $('kr').innerHTML = '<p class="hint" style="margin-top:10px">Belum ada agenda kalender.</p>';
        return;
      }

      const namaBulan = k => {
          const [th, bl] = k.split('-');
          return PDFKAL.NAMA[+bl - 1] + ' ' + th;
        },
        bagian = (judul, ks) => {
          const sub = ks.reduce((s, k) => s + h[k], 0);
          return `<div><h4 style="margin:0 0 4px">${judul}</h4><table class="tbl">
            <thead><tr><th>Bulan</th><th style="text-align:right">Hari efektif</th></tr></thead><tbody>
            ${ks.map(k => `<tr><td>${esc(namaBulan(k))}</td><td style="text-align:right">${h[k]}</td></tr>`).join('') || '<tr><td colspan="2" class="hint">Tidak ada data.</td></tr>'}
            <tr><td><b>Jumlah</b></td><td style="text-align:right"><b>${sub}</b></td></tr></tbody></table></div>`;
        };

      $('kr').innerHTML = `<p style="margin-top:12px"><b>Total hari efektif: ${tot} hari</b> <span class="hint">(Senin–Sabtu, di luar agenda berjenis Libur)</span></p>
        <div class="hasil">${bagian('Semester Ganjil', kunci.filter(k => +k.slice(5) >= 7))}${bagian('Semester Genap', kunci.filter(k => +k.slice(5) < 7))}</div>`;
    };

    /* ----- Tabel agenda per semester + tambah / hapus ----- */
    async function tabelAgenda(el) {
      const rows = [...await Memo.ambil('kalender')].sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || '')),
        grup = {};
      rows.forEach(r => (grup[semesterDari(r)] = grup[semesterDari(r)] || []).push(r));

      el.innerHTML = `<div class="box"><h4>Tambah agenda</h4>
        <div class="kform">
          <label>Mulai<input type="date" id="agm"></label>
          <label>Sampai <span class="hint">(kosongkan bila 1 hari)</span><input type="date" id="ags"></label>
          <label>Jenis<select id="agj">${JENIS.map(j => `<option>${esc(j)}</option>`).join('')}</select></label>
          <label id="agtw">Kategori libur<select id="agtp">${TIPE_LIBUR.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
          <label class="kket">Keterangan<input id="agk" placeholder="Contoh: Hari Raya Natal / Rapat guru"></label>
          <button class="btn" id="agt">Tambah</button><button class="btn2 ghost" id="agb" style="display:none">Batal ubah</button>
        </div></div>`
        + (rows.length
          ? `<div class="kgrid">${Object.keys(grup).sort().map(g => `<div class="box"><h4>${esc(g)} <span class="hint">(${grup[g].length} agenda)</span></h4>
              <table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th></th></tr></thead><tbody>
              ${grup[g].map(r => `<tr><td class="tg">${tgl(r)}</td><td${kLibur(r.jenis) ? ' class="low"' : ''}>${esc(r.jenis)}${r.tipe ? `<br><span class="hint">${esc(kNamaTipe(r.tipe))}</span>` : ''}</td><td>${esc(r.ket || '')}</td>
                <td style="white-space:nowrap"><button class="btn2" data-edit="${esc(r.id)}" aria-label="Ubah agenda">&#9998;</button> <button class="btn2 bahaya" data-hapus="${esc(r.id)}" aria-label="Hapus agenda">&times;</button></td></tr>`).join('')}
              </tbody></table></div>`).join('')}</div>`
          : '<p class="hint" style="margin:10px 0">Belum ada agenda kalender.</p>');

      let editId = '';
      const atur = () => { $('agtw').style.display = kLibur($('agj').value) ? '' : 'none'; if (/semester/i.test($('agj').value)) $('agtp').value = 'semester'; };
      $('agj').onchange = atur; atur();
      const reset = () => { editId = ''; $('agm').value = $('ags').value = $('agk').value = ''; $('agt').textContent = 'Tambah'; $('agb').style.display = 'none'; };
      $('agb').onclick = reset;
      $('agt').onclick = async () => {
        const tanggal = $('agm').value,
          sampai = $('ags').value,
          jenis = $('agj').value,
          ket = $('agk').value.trim(),
          tipe = kLibur(jenis) ? $('agtp').value : '';
        if (!tanggal || !ket) return toast('Isi tanggal mulai dan keterangan.', false);
        if (sampai && sampai < tanggal) return toast('Tanggal akhir tidak boleh sebelum tanggal mulai.', false);
        try {
          const d = { tanggal, sampai: sampai === tanggal ? '' : sampai, jenis, tipe, ket };
          if (editId) {
            await fs.collection('kalender').doc(editId).set({ ...d, diubah: Date.now() }, { merge: true });
            const c = Memo.lihat('kalender'), i = c ? c.findIndex(x => x.id === editId) : -1;
            if (i >= 0) { Object.assign(c[i], d); Memo.sahkan('kalender'); }
            toast('Agenda diperbarui');
          } else {
            const ref = fs.collection('kalender').doc(), dd = { ...d, dibuat: Date.now() };
            await ref.set(dd);
            const c = Memo.lihat('kalender');
            if (c) { c.push({ id: ref.id, ...dd }); Memo.sahkan('kalender'); }          // perbarui lokal, tanpa membaca ulang koleksi
            toast('Agenda tersimpan');
          }
          await segarkanKalender();
          tabelAgenda(el);
        } catch (er) {
          toast('Gagal menyimpan: ' + er.message, false);
        }
      };

      el.onclick = async ev => {
        const ed = ev.target.closest && ev.target.closest('[data-edit]');
        if (ed) {
          const r = rows.find(x => x.id === ed.dataset.edit); if (!r) return;
          editId = r.id; $('agm').value = r.tanggal || ''; $('ags').value = r.sampai || ''; $('agj').value = r.jenis; atur();
          if (r.tipe) $('agtp').value = r.tipe;
          $('agk').value = r.ket || ''; $('agt').textContent = 'Simpan perubahan'; $('agb').style.display = '';
          $('agm').scrollIntoView({ block: 'center' }); return;
        }
        const id = ev.target.dataset && ev.target.dataset.hapus;
        if (!id) return;

        const r = rows.find(x => x.id === id),
          ok = await dialogKonfirm(
            r ? `Hapus agenda "${r.ket || '(tanpa keterangan)'}" (${kFmt(r.tanggal)})?` : 'Hapus agenda ini?',
            { judul: 'Hapus agenda', ok: 'Hapus', bahaya: true }
          );
        if (!ok) return;

        try {
          await fs.collection('kalender').doc(id).delete();
          const c = Memo.lihat('kalender'),
            i = c ? c.findIndex(x => x.id === id) : -1;
          if (i >= 0) { c.splice(i, 1); Memo.sahkan('kalender'); }                   // perbarui lokal, tanpa membaca ulang koleksi
          toast('Agenda dihapus');
          await segarkanKalender();
          tabelAgenda(el);
        } catch (er) {
          toast('Gagal menghapus: ' + er.message, false);
        }
      };
    }

    muat();
  },


  /* ---------- Jadwal Piket Guru ----------
     Alur: (1) pilih hari piket (Senin–Jumat), (2) pilih guru yang ikut piket,
     (3) tentukan jumlah guru per hari, lalu klik "Buat pembagian piket".
     Pembagian dibuat merata; di antara guru dengan jumlah piket sama, dahulukan
     yang punya jadwal mengajar hari itu (pasti hadir) dengan jam paling ringan.
     Hasil bisa diubah manual per hari, disimpan ke koleksi 'piket', dicetak, dan diunduh sebagai Word.
     Simpan hanya menulis SELISIH: yang tidak berubah tidak ditulis ulang. */
  async piket(v = document.getElementById('main'), paksa = false) {
    const $ = id => document.getElementById(id),
      HP = HARI_SEK.filter(h => !/sabtu|minggu|ahad/i.test(h)),
      GN = {};

    if (paksa) ['penugasan', 'users', 'jadwal'].forEach(k => Memo.buang(k));

    /* 4 koleksi dibaca paralel lewat cache; 'piket' selalu segar saat halaman dibuka
       karena menjadi dasar perbandingan saat menyimpan */
    const [penSemua, users, jad, piketAda] = await Promise.all([
      Memo.ambil('penugasan'),
      Memo.ambil('users'),
      Memo.ambil('jadwal'),
      Memo.ambil('piket', true)
    ]);

    const pen = penSemua.filter(x => x.jenis != 'wali_siswa' && x.guruId && pnBerlaku(x)),
      jmlTugas = {};
    pen.forEach(x => jmlTugas[x.guruId] = (jmlTugas[x.guruId] || 0) + 1);

    /* daftar guru = akun guru aktif (sama dengan Penugasan Terpadu); guru yang sudah
       punya penugasan mengajar otomatis tercentang sebagai peserta piket */
    const gr = users
      .filter(g => g.uid && g.aktif !== false && (!g.role || g.role === 'guru' || jmlTugas[g.uid]))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'))
      .map(g => [g.uid, g.nama]);
    gr.forEach(([u, n]) => GN[u] = n);

    let draf = {};
    HP.forEach(h => draf[h] = []);
    piketAda.forEach(r => { if (draf[r.hari]) draf[r.hari].push(r.guruId); });

    /* jumlah jam mengajar per guru per hari, dihitung sekali */
    const jpMap = {};
    jad.forEach(x => { const k = x.guruId + '|' + x.hari; jpMap[k] = (jpMap[k] || 0) + 1; });
    const jpHari = (g, h) => jpMap[g + '|' + h] || 0;

    /* ===== Tampilan ===== */
    v.innerHTML = `<div class="box" style="max-width:none"><h4>Jadwal Piket Guru</h4>
      <p><b>1. Pilih hari piket</b> <span class="hint">(Senin–Jumat)</span></p>
      <div class="alat">${HP.map(h => `<label style="display:inline-flex;gap:6px;align-items:center;margin-right:16px"><input type="checkbox" class="ph" value="${esc(h)}" checked> ${esc(h)}</label>`).join('')}</div>
      <p><b>2. Pilih guru yang ikut piket</b></p>
      <details class="pil-banyak"><summary id="pgs">Guru yang ikut piket</summary><div class="dd">
        <label><input type="checkbox" id="pg-all"><b>Pilih semua</b></label>
        ${gr.map(([u, n]) => `<label><input type="checkbox" class="pg" value="${esc(u)}"${jmlTugas[u] ? ' checked' : ''}>${esc(n)} <small class="hint">(${jmlTugas[u] || 0} penugasan)</small></label>`).join('')}</div></details>
      <p class="hint">Daftar guru sama dengan Penugasan Terpadu. Guru yang sudah punya penugasan mengajar otomatis tercentang; hapus centang yang tidak piket (mis. kepala sekolah).</p>
      <p><b>3. Jumlah guru piket per hari</b></p>
      <div class="alat"><input type="number" id="pn" min="1" max="10" value="2" style="width:70px" aria-label="Jumlah guru piket per hari"> <span class="hint" id="pi"></span></div>
      <div class="alat">
        <button class="btn" id="pa">Buat pembagian piket</button>
        <button class="btn2" id="ps">Simpan</button>
        <button class="btn2" id="pw">Unduh Word</button>
        <button class="btn2 ghost" id="pc">Cetak</button>
        <button class="btn2 ghost" id="pmu">Muat ulang</button>
      </div>
      <p class="hint">Pembagian bisa diubah per hari di bawah (hapus atau tambah guru), lalu klik <b>Simpan</b>.</p></div>
      <div id="pt" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;width:100%"></div>`;

    /* ===== Fungsi bantu ===== */
    const peserta = () => [...v.querySelectorAll('.pg:checked')].map(c => c.value),
      harips = () => [...v.querySelectorAll('.ph:checked')].map(c => c.value),
      adaGuru = () => HP.some(h => draf[h].length);

    const ringkas = () => {
      const p = peserta().length, h = harips().length, n = Math.max(1, +$('pn').value || 1);
      $('pgs').textContent = `Guru yang ikut piket (${p} dipilih)`;
      $('pi').textContent = p && h
        ? `${h} hari × ${n} guru = ${h * n} giliran untuk ${p} guru, sekitar ${(h * n / p).toFixed(1)} kali piket per guru.`
        : 'Pilih hari dan guru terlebih dahulu.';
    };

    /* dropdown tambah manual hanya berisi guru yang belum masuk pembagian hari mana pun */
    const gambar = () => {
      const terpakai = new Set(HP.flatMap(h => draf[h])),
        sisa = gr.filter(([u]) => !terpakai.has(u));

      $('pt').innerHTML = HP.map(h => `<div class="box" style="max-width:none;margin:0"><h4>${esc(h)} <span class="hint">(${draf[h].length} guru)</span></h4>
        <div class="alat">${draf[h].map((g, i) => `<span style="display:inline-flex;gap:6px;align-items:center;padding:2px 8px;border-radius:12px;background:rgba(127,127,127,.15)">
          ${esc(GN[g] || g)}<button class="btn2 bahaya" data-h="${esc(h)}" data-d="${i}" aria-label="Hapus dari piket">&times;</button></span>`).join('') || '<span class="hint">Belum ada guru.</span>'}</div>
        <div class="alat"><select data-t="${esc(h)}" aria-label="Tambah guru piket hari ${esc(h)}"><option value="">${sisa.length ? '+ Tambah guru…' : 'Semua guru sudah terbagi'}</option>
          ${sisa.map(([u, n]) => `<option value="${esc(u)}">${esc(n)}</option>`).join('')}</select></div></div>`).join('');
    };

    /* Dokumen jadwal: tabel 2 kolom (Hari | Guru Piket), satu halaman A4.
       Dipakai bersama oleh Cetak dan Unduh Word. */
    const dokumen = untukWord => {
      const hs = HP.filter(h => draf[h].length),
        total = hs.reduce((s, h) => s + draf[h].length, 0),
        /* ukuran huruf mengecil bila gurunya banyak agar tetap satu halaman */
        ukuran = total <= 15 ? 12 : total <= 25 ? 11 : total <= 35 ? 10 : total <= 50 ? 9 : 8,
        ta = (typeof AKTIF !== 'undefined' && AKTIF.ta) ? 'Tahun Pelajaran ' + AKTIF.ta : '',
        sel = 'border:1px solid #000;padding:5pt 8pt;vertical-align:top;';

      const baris = hs.map(h => `<tr>
        <td width="120" style="${sel}text-align:center;font-weight:bold">${esc(h)}</td>
        <td style="${sel}">${draf[h].map((g, i) =>
          `<p style="margin:0 0 3pt 0;text-align:left;font-size:${ukuran}pt">${i + 1}. ${esc(GN[g] || g)}</p>`).join('')}</td></tr>`).join('');

      const gaya = `
        @page Section1{size:21.0cm 29.7cm;mso-page-orientation:portrait;margin:2cm 2cm 2cm 2cm}
        @page{size:A4 portrait;margin:2cm}
        div.Section1{page:Section1}
        body{font-family:Arial,sans-serif;font-size:${ukuran}pt}
        p{margin:0}
        h2{font-family:Arial,sans-serif;font-size:16pt;text-align:center;margin:0 0 4pt 0}
        h2,p,td{mso-no-proof:yes}
        .ta{text-align:center;margin:0 0 14pt 0}
        table{border-collapse:collapse;border:1px solid #000;width:100%;mso-table-lspace:0;mso-table-rspace:0}
        tr{page-break-inside:avoid}`;

      const badan = `<div class="Section1"><h2>JADWAL PIKET GURU</h2><p class="ta">${esc(ta)}</p>
        <table border="1" cellspacing="0" cellpadding="6" width="100%" style="border-collapse:collapse;border:1px solid #000">
          <tr>
            <td width="120" style="${sel}background:#e5e5e5;text-align:center;font-weight:bold">Hari</td>
            <td style="${sel}background:#e5e5e5;text-align:center;font-weight:bold">Guru Piket</td>
          </tr>${baris}
        </table></div>`;

      return untukWord
        ? `<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>Jadwal Piket Guru</title>
           <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
           <style>${gaya}</style></head><body>${badan}</body></html>`
        : `<html lang="id"><head><meta charset="utf-8"><title>Jadwal Piket Guru</title><style>${gaya}</style></head><body>${badan}
           <script>window.onload=()=>window.print()<\/script></body></html>`;
    };

    /* ===== Event handler ===== */
    v.querySelector('#pg-all').onchange = e => { v.querySelectorAll('.pg').forEach(c => c.checked = e.target.checked); ringkas(); };
    v.querySelector('.box').addEventListener('change', ringkas);
    v.querySelector('.box').addEventListener('input', ringkas);

    $('pmu').onclick = async () => {
      const ok = await dialogKonfirm('Muat ulang data dari server? Draf yang belum disimpan akan hilang.',
        { judul: 'Muat ulang data', ok: 'Muat ulang', bahaya: true });
      if (ok) AdmAkademik.piket(v, true);
    };

    $('pt').onclick = e => {
      const d = e.target.dataset;
      if (d && d.d !== undefined) { draf[d.h].splice(+d.d, 1); gambar(); }
    };
    $('pt').onchange = e => {
      const h = e.target.dataset && e.target.dataset.t;
      if (h && e.target.value) { draf[h].push(e.target.value); gambar(); }
    };

    $('pa').onclick = () => {
      const ps = peserta(), hs = harips(), n = Math.max(1, +$('pn').value || 1);
      if (!hs.length) return toast('Pilih minimal satu hari piket.', false);
      if (!ps.length) return toast('Pilih guru yang ikut piket.', false);
      if (n > ps.length) return toast(`Guru yang dipilih (${ps.length}) kurang dari ${n} per hari.`, false);

      const ada = jad.length > 0, hitung = {}, baru = {};
      ps.forEach(g => hitung[g] = 0);
      HP.forEach(h => baru[h] = []);

      hs.forEach(h => {
        ps.map(g => ({ g, jp: jpHari(g, h), r: Math.random() }))
          .sort((a, b) => hitung[a.g] - hitung[b.g]
            || (ada ? (!a.jp) - (!b.jp) : 0)
            || a.jp - b.jp
            || a.r - b.r)
          .slice(0, n)
          .forEach(x => { baru[h].push(x.g); hitung[x.g]++; });
      });

      draf = baru;
      gambar();
      toast('Pembagian piket dibuat, periksa lalu Simpan');
    };

    /* Simpan: bandingkan dengan data piket di cache, tulis hanya selisihnya */
    $('ps').onclick = async () => {
      const baru = HP.flatMap(h => draf[h].map(g => ({ hari: h, guruId: g, guru: GN[g] || '' })));
      if (!baru.length) return toast('Belum ada guru piket.', false);

      const kunci = x => x.hari + '|' + x.guruId,
        lama = Memo.lihat('piket') || await Memo.ambil('piket', true),
        target = new Set(baru.map(kunci)),
        punya = new Map(),
        hapus = [];

      lama.forEach(x => {
        const k = kunci(x);
        if (target.has(k) && !punya.has(k)) punya.set(k, x);   // sudah ada dan tetap dipakai: tidak ditulis ulang
        else hapus.push(x);                                     // tidak lagi dipakai (atau duplikat)
      });
      const tambah = baru.filter(x => !punya.has(kunci(x)));

      if (!hapus.length && !tambah.length) return toast('Tidak ada perubahan untuk disimpan');

      const ok = await dialogKonfirm(
        `Simpan perubahan jadwal piket?\nTambah ${tambah.length}, hapus ${hapus.length}, tetap ${punya.size}.`,
        { judul: 'Simpan jadwal piket', ok: 'Simpan' }
      );
      if (!ok) return;

      try {
        const dibuat = Date.now();
        await jalankanBatch([
          ...hapus.map(x => b => b.delete(fs.collection('piket').doc(x.id))),
          ...tambah.map(x => b => b.set(fs.collection('piket').doc(sid('p', x.hari, x.guruId)), { ...x, dibuat }))
        ]);
        /* perbarui cache lokal agar sama dengan isi server */
        Memo.isi('piket', [
          ...punya.values(),
          ...tambah.map(x => ({ id: sid('p', x.hari, x.guruId), ...x, dibuat }))
        ]);
        toast('Jadwal piket tersimpan');
      } catch (er) {
        Memo.buang('piket');   // status penulisan tidak pasti: baca ulang saat dibutuhkan
        toast('Gagal menyimpan: ' + er.message, false);
      }
    };

    $('pw').onclick = () => {
      if (!adaGuru()) return toast('Belum ada guru piket.', false);
      try {
        const blob = new Blob(['\ufeff', dokumen(true)], { type: 'application/vnd.ms-word;charset=utf-8' }),
          nama = 'Jadwal-Piket-Guru.doc';

        if (navigator.msSaveOrOpenBlob) {   // Edge/IE lama
          navigator.msSaveOrOpenBlob(blob, nama);
        } else {
          const url = URL.createObjectURL(blob), a = document.createElement('a');
          a.style.display = 'none';
          a.href = url;
          a.download = nama;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 3000);
        }
        toast('Jadwal piket diunduh');
      } catch (er) {
        toast('Gagal mengunduh: ' + er.message, false);
        console.error(er);
      }
    };

    $('pc').onclick = () => {
      if (!adaGuru()) return toast('Belum ada guru piket.', false);
      const w = window.open('', '_blank');
      if (!w) return toast('Pop-up diblokir. Izinkan pop-up untuk mencetak.', false);
      w.document.write(dokumen(false));
      w.document.close();
    };

    gambar();
    ringkas();
  },


  /* ---------- Rapor: penerbitan oleh admin ----------
     Data rapor dibaca SEGAR satu kali saat halaman dibuka (akurasi status sebelum terbit).
     Ganti filter kelas hanya menggambar ulang; setelah terbit/tarik, status diperbarui lokal. */
  async rapor() {
    const [K] = await KM();
    let R = [];

    shell('Penerbitan Rapor', `${sel('kl', 'Kelas', K, 1)}<button class=btn id=tb>Terbitkan yang sudah diperiksa</button><button class=btn2 id=tr>Tarik ke draf</button><button class=btn2 id=ct>Cetak</button><button class="btn2 ghost" id=mu>Muat ulang</button>`);
    Q('hasil').className = '';

    /* gambar tampilan dari data di memori (tanpa membaca Firestore) */
    const gambar = () => {
      const kl = Q('kl').value;

      /* ringkasan per kelas */
      const sm = {};
      R.forEach(r => {
        const o = sm[r.kelas] = sm[r.kelas] || { n: 0, draf: 0, diperiksa: 0, terbit: 0 };
        o.n++;
        o[r.status]++;
      });

      const tampil = R.filter(r => !kl || r.kelas == kl);

      Q('hasil').innerHTML = `<div class=card><h3>Ringkasan ${esc(TA())} ${esc(SEM())}</h3>${tabel(
        ['Kelas', 'Rapor', 'Draf', 'Diperiksa', 'Diterbitkan'],
        Object.keys(sm).sort(urutKelas).map(k => `<tr><td>${esc(k)}</td><td>${sm[k].n}</td><td>${sm[k].draf}</td><td>${sm[k].diperiksa}</td><td>${sm[k].terbit}</td></tr>`)
      )}</div>
      <div class=card>${tabel(
        ['Kelas', 'Nama', 'Wali kelas', 'Status'],
        tampil.map(r => `<tr><td>${esc(r.kelas)}</td><td>${esc(r.nama)}</td><td>${esc(r.wali)}</td><td${r.status == 'terbit' ? '' : ' class=low'}>${STATUS_R[r.status]}</td></tr>`)
      )}</div>`;
    };

    /* baca dari server/cache lalu gambar; paksa=true untuk memastikan data terbaru */
    const muat = async paksa => {
      R = [...await Memo.ambil('rapor', paksa)].sort((a, b) =>
        a.kelas > b.kelas ? 1 : a.kelas < b.kelas ? -1 : a.nama > b.nama ? 1 : -1
      );
      gambar();
    };

    /* ubah status rapor (dari -> ke), per 400 dokumen agar tidak melebihi batas batch.
       Status lokal diperbarui setelah tiap batch berhasil (tanpa membaca ulang koleksi). */
    const ubah = async (dari, ke, ekstra) => {
      const kl = Q('kl').value,
        t = R.filter(r => (!kl || r.kelas == kl) && r.status == dari);

      if (!t.length) return toast('Tidak ada rapor berstatus ' + STATUS_R[dari] + '.', false);

      const terbit = ke == 'terbit',
        ok = await dialogKonfirm(
          `${terbit ? 'Terbitkan' : 'Tarik ke draf'} ${t.length} rapor${kl ? ' kelas ' + kl : ''}?`,
          { judul: terbit ? 'Terbitkan rapor' : 'Tarik rapor ke draf', ok: terbit ? 'Terbitkan' : 'Tarik ke draf', bahaya: !terbit }
        );
      if (!ok) return;

      try {
        for (let i = 0; i < t.length; i += 400) {
          const bagian = t.slice(i, i + 400),
            b = fs.batch();
          bagian.forEach(r => b.update(fs.collection('rapor').doc(r.id), { status: ke, ...ekstra }));
          await b.commit();
          bagian.forEach(r => Object.assign(r, { status: ke, ...ekstra }));   // objek yang sama dengan cache
        }
        toast(t.length + ' rapor diperbarui');
      } catch (er) {
        toast('Gagal memperbarui: ' + er.message, false);
        Memo.buang('rapor');   // sebagian mungkin sudah tertulis: baca ulang lewat Muat ulang
      }
      gambar();
    };

    Q('tb').onclick = () => ubah('diperiksa', 'terbit', { diterbitkan: Date.now(), oleh: ME.nama });
    Q('tr').onclick = () => ubah('terbit', 'draf', { diterbitkan: null });
    Q('ct').onclick = () => {
      const kl = Q('kl').value;
      cetakRapor(R.filter(r => !kl || r.kelas == kl));
    };
    Q('mu').onclick = () => muat(true);
    Q('kl').onchange = gambar;      // filter: tanpa baca Firestore
    muat(true);                     // buka halaman: data segar satu kali
  }
};