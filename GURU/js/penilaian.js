/* =====================================================
   GURU > PENILAIAN  (cara kerja mengikuti versi ADM)

   Jenis nilai : Formatif (LM + TG), Sumatif (UH), STS, SAS, Praktik
   Nilai akhir : akhir(rows, cfg)  -> formatif x bobot + sumatif
                 (+praktik) x bobot + ujian (STS & SAS) x bobot.
                 KKTP dan bobot diatur per mapel + tingkat
                 (Pembelajaran > Mata Pelajaran).

   REMEDIAL: nilai remedial (koleksi 'remedial', status Selesai)
   menggantikan UH BAB yang sama bila lebih tinggi, dibatasi
   paling tinggi KKTP. Nilai asli di koleksi 'nilai' TIDAK diubah;
   penggantian hanya terjadi di memori. Halaman Nilai Akhir dan
   Analisis Ketuntasan punya filter Tampilan: "Nilai asli" atau
   "Nilai setelah remedial" (hanya sel yang diremedial berubah,
   tidak ada kolom tambahan).

   Model data (TIDAK berubah, data lama tetap terbaca):
     koleksi 'nilai' : { kelas, mapel, jenis, tp, nis, nama, nilai }
     id              : sid('n', TA(), SEM(), kelas, mapel, jenis,
                           tp, nis || nama)
   Penamaan kolom baru (disimpan di field `tp`):
     Formatif : "LM 1 - TG 1", "LM 1 - TG 2", "LM 2 - TG 1", ...
     Sumatif  : "UH 1", "UH 2", ...
     STS, SAS : tp kosong
     Praktik  : "Praktik 1", ... (jika Praktik termasuk PER_BAB;
                jika tidak, satu kolom "Praktik" tanpa tp)
   Nilai lama dengan tp lain (mis. "Bab 3") tetap tampil di
   kolom "DATA LAMA" dan masih bisa diedit.

   Halaman:
   - Input    : kolom dinamis (+/- LM, TG, UH, Praktik), draf
                di memori, SIMPAN MANUAL (satu kali tulis untuk
                semua perubahan), peringatan jika meninggalkan
                halaman sebelum disimpan
   - Rekap    : kolom mengikuti Input + statistik kolom (nilai asli)
   - Nilai Akhir : kolom mengikuti Input + Nilai Akhir, Predikat,
                Keterangan; filter Tampilan (asli / setelah remedial)
   - Ketuntasan : per kelas, per penilaian, siswa belum tuntas;
                filter Tampilan (asli / setelah remedial)
   - Rekap & Nilai Akhir: laporan PDF / Excel / Word, kop
     Profil Sekolah, kertas LEGAL (8,5 x 14 inci) LANSKAP

   Hemat kuota Firestore:
   - Cache (memori + sessionStorage, ber-TTL) untuk nilai,
     siswa per kelas, dan remedial (DB.list)
   - Remedial hanya dibaca bila tampilan "setelah remedial" dipakai
   - Ganti filter Tampilan di Nilai Akhir = hitung ulang di memori
   - Simpan = SATU batch (simpanBanyak) hanya untuk sel yang
     berubah; cache di-patch lokal tanpa baca ulang
===================================================== */

const kolomNilai = n =>
  n.jenis + '|' + (PER_BAB.includes(n.jenis) ? (n.tp || '') : '');

const urutKolom = (a, b) => {
  const [ja, ta] = a.split('|'), [jb, tb] = b.split('|');
  return urutJenis(ja) - urutJenis(jb) ||
    ta.localeCompare(tb, 'id', { numeric: true });
};

const labelKolom = k => {
  const [j, t] = k.split('|');
  return j + (t ? ' ' + t : '');
};


/* =====================================================
   CACHE: memakai cache pusat Memo (assets/js/cache.js) lewat DB.list
===================================================== */

const GN_nilai = paksa => DB.list('nilai', { paksa });

const GN_siswaKelas = kl => siswaKelas(kl);

// Remedial: satu list (ber-cache). Bila tidak bisa dibaca, anggap kosong
// agar halaman nilai tetap jalan.
const GN_remedial = async () => {
  try { return await DB.list('remedial'); }
  catch (e) { return []; }
};


/* =====================================================
   FUNGSI BANTU
===================================================== */

// Kertas Legal lanskap: 14 x 8,5 inci = 355,6 x 215,9 mm.
const GN_KERTAS = { lebarMm: 355.6, tinggiMm: 215.9, lebarPx: 1344, tinggiPx: 816 };

const gesc = x => esc(x == null ? '' : String(x));

const GN_angka = x => {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};

const GN_fmt = x => {
  if (x == null || x === '') return '';
  if (typeof x === 'number' && Number.isFinite(x)) {
    return Number.isInteger(x) ? String(x) : x.toFixed(1);
  }
  return String(x);
};

const GN_bulat1 = x => x == null ? '' : Math.round(x * 10) / 10;

// Kunci siswa = sama dengan yang dipakai pada id dokumen nilai.
const GN_kunciSiswa = s => String(s.nis || s.nama || '');

const GN_amanURL = x => {
  const s = String(x || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/i.test(s)) return s;
  return '';
};

const GN_unduh = (nama, isi, tipe) => {
  const blob = new Blob([isi], { type: tipe });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

const GN_tanggal = () => {
  try {
    return new Date().toLocaleDateString('id-ID', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
  } catch (e) { return ''; }
};

// Praktik per-ke (Praktik 1, 2, ...) hanya jika termasuk PER_BAB.
const GN_praktikPerKe = () => PER_BAB.includes('Praktik');

/* ---------- remedial -> nilai akhir (tanpa mengubah data asli) ---------- */

const GN_nomorBab = v => {
  const m = String(v || '').match(/\d+/);
  return m ? +m[0] : null;
};

/* rows : nilai satu siswa (koleksi 'nilai', sudah difilter kelas+mapel)
   rem  : seluruh dokumen remedial
   Mengembalikan { rows (salinan bila ada penggantian), info [teks] }.
   Aturan: hanya status Selesai; menggantikan UH BAB yang sama bila lebih
   tinggi; nilai remedial dibatasi paling tinggi KKTP. */
const GN_terapkanRemedial = (rows, s, rem, kktp, mp) => {

  const mine = (rem || []).filter(r =>
    r.status === 'Selesai' && r.mapel === mp && String(r.siswaId) === String(s.id)
  );

  if (!mine.length) return { rows, info: [] };

  let out = rows;
  const info = [];

  mine.forEach(r => {

    const b = GN_nomorBab(r.bab), v = GN_angka(r.nilai);
    if (b == null || v == null) return;

    const pakai = Math.min(v, kktp);
    const i = out.findIndex(n => n.jenis === 'Sumatif' && (n.tp || '') === 'UH ' + b);
    if (i < 0) return;

    const asli = GN_angka(out[i].nilai);

    if (asli != null && pakai > asli) {
      if (out === rows) out = rows.slice();
      out[i] = { ...out[i], nilai: pakai };
      info.push(`BAB ${b}: ${GN_bulat1(asli)}→${GN_bulat1(pakai)}`);
    }
  });

  return { rows: out, info };
};

/* ---------- konfigurasi kolom (dipakai Input, Rekap, Nilai Akhir) ---------- */

// lm:[2,3,1] = LM 1 punya 2 TG, LM 2 punya 3 TG, LM 3 punya 1 TG.
const GN_normKonfig = k => {

  const x = { sumatif: 3, praktik: 1, ...(k || {}) };

  const lm = Array.isArray(x.lm) && x.lm.length ? x.lm : [2, 2, 2];

  x.lm = lm.slice(0, 20).map(n => Math.max(1, Math.min(10, parseInt(n, 10) || 1)));
  x.formatif = x.lm.reduce((a, b) => a + b, 0);
  x.sumatif = Math.max(1, Math.min(20, parseInt(x.sumatif, 10) || 3));
  x.praktik = Math.max(1, Math.min(20, parseInt(x.praktik, 10) || 1));

  return x;
};

// Disimpan di perangkat ini (localStorage), per mapel + tingkat. Ini preferensi tampilan kolom (bukan sumber data:
// kolom yang berisi nilai selalu dibentuk ulang dari Firestore). Kunci memakai mapelId (tetap walau mapel diganti nama);
// kunci lama berbasis nama tetap dibaca sebagai cadangan agar pengaturan yang sudah ada tidak hilang.
const GN_kunciKonfig = (mp, kl) =>
  `gn:kolom:${(ME && ME.uid) || 'x'}:${encodeURIComponent((typeof Rel !== 'undefined' && Rel.mapelId(mp)) || mp)}:${encodeURIComponent(tingkat(kl))}`;
const GN_kunciKonfigLama = (mp, kl) =>
  `gn:kolom:${(ME && ME.uid) || 'x'}:${encodeURIComponent(mp)}:${encodeURIComponent(tingkat(kl))}`;

const GN_bacaKonfig = (mp, kl) => {
  try {
    const mentah = localStorage.getItem(GN_kunciKonfig(mp, kl)) || localStorage.getItem(GN_kunciKonfigLama(mp, kl));
    return GN_normKonfig(JSON.parse(mentah || 'null'));
  } catch (e) {
    return GN_normKonfig(null);
  }
};

const GN_simpanKonfig = (mp, kl, k) => {
  try { localStorage.setItem(GN_kunciKonfig(mp, kl), JSON.stringify(k)); }
  catch (e) { /* penyimpanan penuh / tidak tersedia */ }
};

// Perluas konfigurasi mengikuti data yang sudah ada, sehingga
// kolom berisi nilai selalu tampil (juga di perangkat lain).
const GN_sesuaikanDenganData = (k0, recs) => {

  const k = { ...k0, lm: [...k0.lm] };
  let m;

  recs.forEach(n => {

    const tp = String(n.tp || '');

    if (n.jenis === 'Formatif' && (m = tp.match(/^LM (\d+) - TG (\d+)$/))) {
      const l = +m[1], t = +m[2];
      if (l >= 1 && l <= 20 && t >= 1 && t <= 10) {
        while (k.lm.length < l) k.lm.push(1);
        k.lm[l - 1] = Math.max(k.lm[l - 1], t);
      }
    }
    else if (n.jenis === 'Sumatif' && (m = tp.match(/^UH (\d+)$/))) {
      k.sumatif = Math.max(k.sumatif, Math.min(20, +m[1]));
    }
    else if (n.jenis === 'Praktik' && GN_praktikPerKe() && (m = tp.match(/^Praktik (\d+)$/))) {
      k.praktik = Math.max(k.praktik, Math.min(20, +m[1]));
    }
  });

  return GN_normKonfig(k);
};

// Daftar kolom: Formatif -> Sumatif -> Ujian -> Praktik -> Data lama.
const GN_bangunKolom = (k, praktikAktif, recs) => {

  const cols = [];

  k.lm.forEach((jumlahTg, i) => {
    const lm = i + 1;
    for (let tg = 1; tg <= jumlahTg; tg++) {
      cols.push({
        id: `f${lm}_${tg}`, jenis: 'Formatif', tp: `LM ${lm} - TG ${tg}`,
        grup: 'formatif', lm, label: `TG ${tg}`, judul: `LM ${lm} - TG ${tg}`
      });
    }
  });

  for (let i = 1; i <= k.sumatif; i++) {
    cols.push({
      id: 's' + i, jenis: 'Sumatif', tp: 'UH ' + i,
      grup: 'sumatif', label: 'UH ' + i, judul: 'UH ' + i
    });
  }

  cols.push(
    { id: 'sts', jenis: 'STS', tp: '', grup: 'ujian', label: 'STS', judul: 'STS' },
    { id: 'sas', jenis: 'SAS', tp: '', grup: 'ujian', label: 'SAS', judul: 'SAS' }
  );

  if (praktikAktif) {
    if (GN_praktikPerKe()) {
      for (let i = 1; i <= k.praktik; i++) {
        cols.push({
          id: 'p' + i, jenis: 'Praktik', tp: 'Praktik ' + i,
          grup: 'praktik', label: 'Praktik ' + i, judul: 'Praktik ' + i
        });
      }
    } else {
      cols.push({
        id: 'p1', jenis: 'Praktik', tp: '',
        grup: 'praktik', label: 'Praktik', judul: 'Praktik'
      });
    }
  }

  // Nilai lama yang tidak cocok dengan kolom baku.
  const ada = new Set(cols.map(x => x.jenis + '|' + x.tp));

  [...new Set(recs.map(n => n.jenis + '|' + (n.tp || '')))]
    .filter(x => !ada.has(x))
    .sort(urutKolom)
    .forEach((x, i) => {
      const [j, t] = x.split('|');
      cols.push({
        id: 'x' + i, jenis: j, tp: t, grup: 'lama',
        label: labelKolom(x), judul: labelKolom(x)
      });
    });

  return cols;
};

const GN_indeks = recs => {
  const m = new Map();
  recs.forEach(n => m.set(`${n.jenis}|${n.tp || ''}|${GN_kunciSiswa(n)}`, n));
  return m;
};

const GN_nilaiDari = (idx, c, s) => {
  const n = idx.get(`${c.jenis}|${c.tp}|${GN_kunciSiswa(s)}`);
  return n ? GN_angka(n.nilai) : null;
};

// Praktik aktif jika diatur pada mapel atau sudah ada nilainya.
const GN_praktikAktif = (c, recs) =>
  !!(c && (c.praktek || c.praktik)) || recs.some(n => n.jenis === 'Praktik');


/* =====================================================
   KOP & LAPORAN (LEGAL LANSKAP)
   Nama field profil sekolah / guru: sesuaikan bila berbeda.
===================================================== */

async function GN_dataKop() {

  // Kop diambil dari Admin > Pengaturan > Profil Sekolah (SEKOLAH, sudah dimuat saat halaman dibuka: 0 read tambahan).
  const p = SEKOLAH || {};
  const dinas = String(p.kopDinas || '').split('\n').map(x => x.trim()).filter(Boolean);

  let tahun = '', semester = '';

  try { tahun = TA(); } catch (e) {}
  try { semester = SEM(); } catch (e) {}

  return {
    pemda: dinas[0] || '',
    dinas: dinas.slice(1).join(' '),
    alamat: p.alamat || '',
    sekolah: p.nama || '',
    npsn: p.npsn || '',
    jenjang: '',
    provinsi: p.provinsi || '',
    kab: p.kabupaten || '',
    kecamatan: p.kecamatan || '',
    kepsek: p.kepala || '',
    nipKepsek: p.nipKepala || '',
    logoKiri: GN_amanURL(fotoUrl(p.kopLogoDinas)),
    logoKanan: GN_amanURL(fotoUrl(p.kopLogoSekolah || p.logo)),
    tahun,
    semester
  };
}

/* Parameter:
   judul, mapel, kelas, header, rows (nilai polos), foot, kktp,
   ringkasan, jenis ('pdf'|'excel'|'word'), preview, win

   Tata letak memakai <table> (bukan grid/flex) dan ukuran pt,
   agar tampil benar di Word, Excel, dan WPS. */
async function GN_dokumenLaporan({
  judul, mapel, kelas, header, rows, foot = [], kktp = null, ringkasan = '',
  jenis, preview = false, win = null
}) {

  const p = await GN_dataKop();

  const guruNama = (ME && (ME.nama || ME.name || ME.namaGuru)) || '';
  const guruNip = (ME && (ME.nip || ME.NIP || ME.nipGuru)) || '-';

  const jumlahKolom = header.length;

  // Ukuran huruf (pt) menyesuaikan jumlah kolom.
  const fs = jumlahKolom > 28 ? 6.5 : jumlahKolom > 22 ? 7.5 : jumlahKolom > 16 ? 8.5 : 10;

  // Logo: atribut width/height eksplisit agar terbaca Word/WPS/Excel.
  const logoL = p.logoKiri
    ? `<img src="${gesc(p.logoKiri)}" width="72" height="72" alt="">` : '';
  const logoR = p.logoKanan
    ? `<img src="${gesc(p.logoKanan)}" width="72" height="72" alt="">` : '';

  const kolom = header.map(x => `<th>${gesc(x)}</th>`).join('');

  const sel = (x, idx) => {
    const teks = GN_fmt(x);
    let st = '';
    if (typeof x === 'number' && kktp != null && idx >= 2 && x < kktp) st = ' style="color:#b00020;font-weight:bold"';
    else if (teks === 'Tuntas') st = ' style="color:#146c2e;font-weight:bold"';
    else if (teks === 'Belum tuntas') st = ' style="color:#b00020;font-weight:bold"';
    else if (idx === 1) st = ' style="text-align:left"';
    return `<td${st}>${gesc(teks)}</td>`;
  };

  const isi = rows.map(r =>
    '<tr>' + r.map((x, i) => sel(x, i)).join('') + '</tr>'
  ).join('');

  const kaki = foot.map(r => {
    const [label, ...sisa] = r;
    return `<tr style="background:#eef2f7;font-weight:bold">` +
      `<td colspan="2" style="text-align:right">${gesc(label)}</td>` +
      sisa.map(x => `<td>${gesc(GN_fmt(x) || '–')}</td>`).join('') + '</tr>';
  }).join('');

  const infoSel = [
    `<b>Kelas</b>: ${gesc(kelas)}`,
    `<b>Tahun Pelajaran</b>: ${gesc(p.tahun)}`,
    `<b>Semester</b>: ${gesc(p.semester)}`,
    kktp != null ? `<b>KKTP</b>: ${gesc(kktp)}` : '',
    `<b>Jumlah Siswa</b>: ${rows.length}`,
    ringkasan ? gesc(ringkasan) : '',
    `<b>Tanggal Cetak</b>: ${GN_tanggal()}`
  ].filter(Boolean).map(x => `<td style="border:none;padding:3pt 8pt">${x}</td>`).join('');

  const lokasiTtd = gesc(p.kecamatan || p.kab || '') +
    (p.kecamatan || p.kab ? ', ' : '') + GN_tanggal();

  const kopExcel = jenis === 'excel' ? `
<!--[if gte mso 9]><xml>
<x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>Nilai</x:Name>
<x:WorksheetOptions><x:Print><x:ValidPrinterInfo/><x:PaperSizeIndex>5</x:PaperSizeIndex></x:Print></x:WorksheetOptions>
</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
</xml><![endif]-->` : '';

  const html = `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:w="urn:schemas-microsoft-com:office:word"
  xmlns:x="urn:schemas-microsoft-com:office:excel">
<head>
<meta charset="UTF-8">
<title>${gesc(judul)}</title>
${kopExcel}
<style>
@page{size:${GN_KERTAS.lebarMm}mm ${GN_KERTAS.tinggiMm}mm;margin:10mm 12mm;
  mso-page-orientation:landscape}
@page WordSection1{size:14in 8.5in;mso-page-orientation:landscape;
  margin:0.4in 0.5in 0.4in 0.5in}
div.WordSection1{page:WordSection1}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;margin:0;
  font-size:${fs}pt}
${preview ? 'body{padding:10mm 12mm;background:#fff}' : ''}
table{border-collapse:collapse}
p{margin:0}
.data{width:100%;margin-top:6pt}
.data th,.data td{border:.5pt solid #444;padding:3pt 2pt;text-align:center;
  vertical-align:middle;font-size:${fs}pt}
.data th{background:#dfe7f1;font-weight:bold}
thead{display:table-header-group}
tr{page-break-inside:avoid}
@media print{body{margin:0}}
</style>
</head>
<body>
<div class="WordSection1">

<table width="100%" style="width:100%;border-bottom:3pt double #1a1a1a">
  <tr>
    <td width="90" align="center" style="width:90px;border:none;text-align:center">${logoL}</td>
    <td align="center" style="border:none;text-align:center">
      ${p.pemda ? `<p style="font-size:12pt;font-weight:bold;text-transform:uppercase">${gesc(p.pemda)}</p>` : ''}
      ${p.dinas ? `<p style="font-size:12pt;font-weight:bold;text-transform:uppercase">${gesc(p.dinas)}</p>` : ''}
      <p style="font-size:16pt;font-weight:bold;text-transform:uppercase">${gesc(p.sekolah || 'Nama Sekolah')}</p>
      <p style="font-size:9pt;font-weight:bold">${p.alamat
        ? gesc(p.alamat)
        : gesc([p.jenjang, p.npsn ? 'NPSN ' + p.npsn : '', p.kab, p.provinsi].filter(Boolean).join(' · '))}</p>
    </td>
    <td width="90" align="center" style="width:90px;border:none;text-align:center">${logoR}</td>
  </tr>
</table>

<p align="center" style="text-align:center;margin-top:10pt;font-size:13pt;
  font-weight:bold;text-transform:uppercase">${gesc(judul)}</p>
<p align="center" style="text-align:center;font-size:10.5pt;font-weight:bold;
  margin-bottom:6pt">${gesc(mapel || '')}</p>

<table width="100%" style="width:100%;background:#f3f6fa;border:.5pt solid #d5dde8;
  margin-bottom:4pt;font-size:9.5pt">
  <tr>${infoSel}</tr>
</table>

<table class="data" width="100%" border="1" cellspacing="0" cellpadding="3">
<colgroup>
  <col width="30"><col width="170">
</colgroup>
<thead><tr>${kolom}</tr></thead>
<tbody>${isi}${kaki}</tbody>
</table>

<br>
<table width="100%" style="width:100%;font-size:10pt">
  <tr>
    <td width="50%" align="center" style="width:50%;border:none;text-align:center">
      <p>Mengetahui,</p>
      <p>Kepala Sekolah</p>
      <p>&nbsp;</p><p>&nbsp;</p><p>&nbsp;</p>
      <p style="font-weight:bold;text-decoration:underline">${gesc(p.kepsek || '')}</p>
      <p>NIP. ${gesc(p.nipKepsek || '-')}</p>
    </td>
    <td width="50%" align="center" style="width:50%;border:none;text-align:center">
      <p>${lokasiTtd}</p>
      <p>Guru Mata Pelajaran</p>
      <p>&nbsp;</p><p>&nbsp;</p><p>&nbsp;</p>
      <p style="font-weight:bold;text-decoration:underline">${gesc(guruNama)}</p>
      <p>NIP. ${gesc(guruNip)}</p>
    </td>
  </tr>
</table>

</div>
</body>
</html>`;

  if (preview) return html;

  const namaFile = 'laporan-nilai-' +
    String(kelas || 'kelas').replace(/\s+/g, '-').toLowerCase() +
    (/Nilai Asli/i.test(judul) ? '-asli' : /Setelah Remedial/i.test(judul) ? '-setelah-remedial' : '');

  if (jenis === 'pdf') {

    const w = win || window.open('', '_blank');

    if (!w) {
      toast('Izinkan pop-up browser untuk mencetak PDF.', false);
      return;
    }

    w.document.open();
    w.document.write(html);
    w.document.close();

    setTimeout(() => { w.focus(); w.print(); }, 700);

  } else if (jenis === 'excel') {
    GN_unduh(namaFile + '.xls', html, 'application/vnd.ms-excel;charset=utf-8');
  } else if (jenis === 'word') {
    GN_unduh(namaFile + '.doc', html, 'application/msword;charset=utf-8');
  }
}


/* =====================================================
   REKAP & NILAI AKHIR (satu fungsi, mode 'rekap' / 'akhir')
   Mode 'akhir' punya filter Tampilan:
     asli = nilai asli, nilai akhir tanpa remedial
     rem  = hanya sel UH yang diremedial berubah (Selesai,
            maks. KKTP); nilai akhir dihitung dari nilai tersebut
   Kolom tabel sama di kedua tampilan (tanpa kolom Remedial).
===================================================== */

async function GN_halaman(mode) {

  const [K, M] = await KM(), mi = await infoMapel();

  const judul = mode === 'rekap' ? 'REKAP NILAI' : 'DAFTAR NILAI AKHIR';

  let tm = 'rem';   // filter Tampilan (hanya dipakai mode 'akhir')

  const judulLaporan = () =>
    mode === 'rekap' ? 'Rekap Nilai'
      : tm === 'rem' ? 'Daftar Nilai Akhir (Setelah Remedial)'
      : 'Daftar Nilai Akhir (Nilai Asli)';

  shell(
    mode === 'rekap' ? 'Rekap Nilai' : 'Nilai Akhir',
    `
      ${sel('kl', 'Kelas', K)}
      ${sel('mp', 'Mapel', M)}
      ${mode === 'akhir' ? `
        <label>Tampilan
          <select id=tm>
            <option value="asli">Nilai asli</option>
            <option value="rem" selected>Nilai setelah remedial</option>
          </select>
        </label>` : ''}
      <button class=btn2 id=pdf>PDF / Cetak</button>
      <button class=btn2 id=xls>Excel</button>
      <button class=btn2 id=doc>Word</button>
      <button class=btn2 id=csv>CSV</button>
    `
  );

  Q('hasil').insertAdjacentHTML('afterend', `
    <div class=card id=pratinjauBox>
      <h3>Pratinjau Hasil Laporan</h3>
      <p><small>
        Kertas Legal (8,5 × 14 inci) · orientasi lanskap. Tampilan diperkecil
        agar muat di layar. Nama sekolah, kepala sekolah, dan logo diatur di
        Pengaturan › Profil Sekolah.
      </small></p>
      <div id=pratinjau style="width:100%;overflow:auto;background:#d9e0ea;
        border-radius:10px;padding:14px">
        <div style="padding:25px;text-align:center">Memuat pratinjau laporan...</div>
      </div>
    </div>
  `);

  let kl = '', mp = '', c = { kktp: 75 }, sis = [], recs = [], idx = new Map(), cols = [], rem = [];
  let tabelData = null;

  // Satu sumber data untuk layar, laporan, dan CSV.
  const hitung = () => {

    const k = GN_angka(c.kktp) ?? 75;
    const pakaiRem = mode === 'akhir' && tm === 'rem';
    const header = ['No', 'Nama Siswa', ...cols.map(x => x.judul)];

    if (mode === 'rekap') header.push('Rata-rata');
    else header.push('Nilai Akhir', 'Predikat', 'Keterangan');

    let ringkasan = '';

    const rows = sis.map((s, i) => {

      if (mode === 'rekap') {
        const v = cols.map(x => GN_nilaiDari(idx, x, s));
        const a = v.filter(x => x != null);
        return [i + 1, s.nama, ...v.map(GN_bulat1), a.length ? GN_bulat1(avg(a)) : ''];
      }

      const asli = recs.filter(n => GN_kunciSiswa(n) === GN_kunciSiswa(s));

      // Nilai asli tidak diubah: remedial hanya dipakai di memori.
      // Hanya sel UH yang diremedial yang nilainya berganti.
      const t = pakaiRem
        ? GN_terapkanRemedial(asli, s, rem, k, mp)
        : { rows: asli, info: [] };

      const idxS = t.rows === asli ? idx : GN_indeks(t.rows);
      const v = cols.map(x => GN_nilaiDari(idxS, x, s));

      const f = akhir(t.rows, c);

      return [
        i + 1, s.nama, ...v.map(GN_bulat1),
        f == null ? '' : GN_bulat1(f),
        f == null ? '-' : pred(f, k),
        f == null ? 'Belum ada nilai' : f >= k ? 'Tuntas' : 'Belum tuntas'
      ];
    });

    let foot = [];

    if (mode === 'rekap') {

      // Statistik per kolom, termasuk kolom rata-rata di ujung kanan.
      const kolomData = cols.map((x, ci) =>
        rows.map(r => r[2 + ci]).filter(z => z !== '' && z != null)
      );
      kolomData.push(rows.map(r => r[2 + cols.length]).filter(z => z !== '' && z != null));

      foot = [
        ['Nilai tertinggi', a => Math.max(...a)],
        ['Nilai terendah', a => Math.min(...a)],
        ['Rata-rata kelas', a => avg(a)]
      ].map(([label, fn]) => [
        label, ...kolomData.map(a => a.length ? GN_bulat1(fn(a)) : '')
      ]);

    } else {

      const ada = rows.filter(r => r[2 + cols.length] !== '');
      const tuntas = ada.filter(r => r[2 + cols.length] >= k).length;

      ringkasan =
        (pakaiRem ? 'Tampilan: setelah remedial' : 'Tampilan: nilai asli') +
        ` · Tuntas: ${tuntas} · Belum tuntas: ${ada.length - tuntas}`;
    }

    return { header, rows, foot, ringkasan, kktp: k };
  };

  const gambarLayar = () => {

    const x = tabelData;
    const k = x.kktp;

    const sel_ = (v, j) => {
      if (v === '' || v == null) return '<td>–</td>';
      if (typeof v === 'number') {
        return `<td${j >= 2 && v < k ? ' class=low' : ''}>${esc(GN_fmt(v))}</td>`;
      }
      return `<td${v === 'Belum tuntas' ? ' class=low' : ''}>${esc(v)}</td>`;
    };

    const baris = x.rows.map(r =>
      `<tr>${r.map((v, j) => j === 1 ? `<td>${esc(v)}</td>` : sel_(v, j)).join('')}</tr>`
    );

    const kaki = x.foot.map(r =>
      `<tr style="font-weight:700"><td colspan=2>${esc(r[0])}</td>${
        r.slice(1).map(v => `<td>${v === '' ? '–' : esc(GN_fmt(v))}</td>`).join('')
      }</tr>`
    );

    const catatan = mode !== 'akhir' ? '' :
      `Bobot: formatif ${c.bf}%, sumatif ${c.bs}% (praktik dihitung bersama sumatif), ujian ${c.bu}% (rata-rata STS dan SAS). ` +
      (tm === 'rem'
        ? 'Tampilan setelah remedial: hanya UH yang diremedial (status Selesai, paling tinggi KKTP) yang nilainya berubah. Nilai asli di database tidak diubah. '
        : 'Tampilan nilai asli: remedial tidak diperhitungkan. ') +
      esc(x.ringkasan);

    Q('hasil').innerHTML = `
      <div class=alat>
        <div>
          <h3 style="margin:0">${judul}</h3>
          <small>${esc(mp)} · Kelas ${esc(kl)} · ${sis.length} siswa · KKTP ${esc(k)}</small>
        </div>
      </div>

      ${tabel(x.header, [...baris, ...kaki])}

      <p><small>
        Kolom penilaian mengikuti pengaturan pada halaman Input Nilai.
        ${catatan}
      </small></p>
    `;
  };

  const gambarPratinjau = async () => {

    const x = tabelData;

    const html = await GN_dokumenLaporan({
      judul: judulLaporan(), mapel: mp, kelas: kl,
      header: x.header, rows: x.rows, foot: x.foot,
      kktp: x.kktp, ringkasan: x.ringkasan, preview: true
    });

    const area = Q('pratinjau');
    if (!area) return;

    area.innerHTML = '';

    const lebarTersedia = Math.max(area.clientWidth - 28, 280);
    const skala = Math.min(1, lebarTersedia / GN_KERTAS.lebarPx);

    const kertas = document.createElement('div');
    kertas.style.cssText =
      'position:relative;margin:0 auto;background:#fff;' +
      'box-shadow:0 4px 18px #0003;overflow:hidden;' +
      `width:${GN_KERTAS.lebarPx * skala}px;height:${GN_KERTAS.tinggiPx * skala}px`;

    const frame = document.createElement('iframe');
    frame.title = 'Pratinjau laporan nilai (Legal lanskap)';
    frame.style.cssText =
      'position:absolute;top:0;left:0;border:0;background:#fff;' +
      `width:${GN_KERTAS.lebarPx}px;height:${GN_KERTAS.tinggiPx}px;` +
      `transform-origin:0 0;transform:scale(${skala})`;

    frame.onload = () => {
      try {
        const h = Math.max(
          GN_KERTAS.tinggiPx,
          frame.contentDocument.documentElement.scrollHeight
        );
        frame.style.height = h + 'px';
        kertas.style.height = (h * skala) + 'px';
      } catch (e) { /* iframe lintas-origin */ }
    };

    frame.srcdoc = html;
    kertas.appendChild(frame);
    area.appendChild(kertas);
  };

  // Hitung ulang + gambar ulang dari data di memori (tanpa baca Firestore).
  const segarkan = async () => {
    tabelData = hitung();
    gambarLayar();
    await gambarPratinjau();
  };

  const muat = async () => {

    kl = Q('kl').value;
    mp = Q('mp').value;

    if (!kl || !mp) return;

    try {

      c = cfg(mi, mp, kl);

      // Remedial hanya dibutuhkan di Nilai Akhir (cache, tanpa baca ulang).
      const [sa, na, rm] = await Promise.all([
        GN_siswaKelas(kl), GN_nilai(), mode === 'akhir' ? GN_remedial() : Promise.resolve([])
      ]);

      sis = sa;
      rem = rm;
      recs = na.filter(n => n.kelas == kl && n.mapel == mp);
      idx = GN_indeks(recs);

      const konfig = GN_sesuaikanDenganData(GN_bacaKonfig(mp, kl), recs);

      cols = GN_bangunKolom(konfig, GN_praktikAktif(c, recs), recs);

      await segarkan();

    } catch (e) {
      toast('Gagal memuat data nilai: ' + e.message, false);
    }
  };

  const ekspor = async jenis => {

    if (!tabelData) return;

    // Jendela cetak dibuka lebih dulu (saat klik) agar tidak diblokir browser.
    let w = null;

    if (jenis === 'pdf') {
      w = window.open('', '_blank');
      if (!w) {
        toast('Izinkan pop-up browser untuk mencetak PDF.', false);
        return;
      }
      w.document.write('<p style="font-family:Arial;padding:20px">Menyiapkan laporan...</p>');
    }

    try {
      const x = tabelData;
      await GN_dokumenLaporan({
        judul: judulLaporan(), mapel: mp, kelas: kl,
        header: x.header, rows: x.rows, foot: x.foot,
        kktp: x.kktp, ringkasan: x.ringkasan, jenis, win: w
      });
    } catch (e) {
      if (w) w.close();
      toast('Gagal membuat laporan: ' + e.message, false);
    }
  };

  Q('kl').onchange = muat;
  Q('mp').onchange = muat;

  if (mode === 'akhir') {
    Q('tm').onchange = async () => {
      tm = Q('tm').value === 'asli' ? 'asli' : 'rem';
      if (!cols.length) return;
      try { await segarkan(); }
      catch (e) { toast('Gagal mengganti tampilan: ' + e.message, false); }
    };
  }

  Q('pdf').onclick = () => ekspor('pdf');
  Q('xls').onclick = () => ekspor('excel');
  Q('doc').onclick = () => ekspor('word');

  Q('csv').onclick = () => {
    if (!tabelData) return;
    const x = tabelData;
    exportCSV(
      mode === 'rekap' ? 'rekap-nilai'
        : tm === 'rem' ? 'nilai-akhir-setelah-remedial' : 'nilai-akhir-asli',
      x.header,
      [...x.rows, ...x.foot.map(r => ['', ...r])]
    );
  };

  await muat();
}


const GuruPenilaian = {

  /* =================================================
     INPUT NILAI
     Kolom dinamis (LM -> TG, UH, STS, SAS, Praktik),
     draf di memori, simpan manual.
  ================================================= */

  async input() {

    if (dikunci('kunciNilai')) {
      Q('main').innerHTML = '<h1>Input Nilai</h1>' + kunciInfo('nilai');
      return;
    }

    const [K] = await KM(), mi = await infoMapel();

    shell('Input Nilai', `
      ${sel('kl', 'Kelas', K)}
      <label>Mapel<select id=mp></select></label>
      <button class=btn id=sv>Simpan Nilai</button>
    `);

    /* ---------- state ---------- */

    let kl = '', mp = '', klAwal = '', mpAwal = '';
    let c = { kktp: 75 }, sis = [], recs = [], idx = new Map();
    let konfig = GN_normKonfig(null), cols = [], praktikAktif = false;
    let lmPilih = 0, loading = false, aktif = true;

    // Draf: "idKolom#indexSiswa" -> teks nilai yang diketik.
    // Bertahan saat kolom ditambah/dikurangi (tabel digambar ulang).
    const draft = new Map();

    const tersimpanTeks = (col, s) => {
      const n = idx.get(`${col.jenis}|${col.tp}|${GN_kunciSiswa(s)}`);
      return n && n.nilai != null ? String(n.nilai) : '';
    };

    const warna = v =>
      v !== '' && v != null && +v < GN_angka(c.kktp)
        ? 'var(--nm-warn,#b00020)' : '';

    /* ---------- tombol simpan ---------- */

    const perbaruiTombol = () => {
      const b = Q('sv');
      if (!b) return;
      b.textContent = draft.size ? `Simpan Nilai (${draft.size})` : 'Simpan Nilai';
      b.disabled = loading;
    };

    /* ---------- konfirmasi meninggalkan halaman ---------- */

    const modalKonfirmasi = () => new Promise(resolve => {

      if (!draft.size) { resolve(true); return; }

      const lama = document.querySelector('#konfirmasiNilai');
      if (lama) lama.remove();

      const el = document.createElement('div');
      el.id = 'konfirmasiNilai';
      el.style.cssText =
        'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.58);' +
        'display:flex;align-items:center;justify-content:center;padding:18px';

      el.innerHTML = `
        <div style="background:Canvas;color:CanvasText;width:min(420px,100%);
          padding:22px;border-radius:16px;box-shadow:0 15px 50px #0004">
          <div style="font-size:24px;margin-bottom:10px">⚠️</div>
          <h3 style="margin:0 0 9px">Perubahan belum disimpan!</h3>
          <p style="font-size:14px;line-height:1.6">
            Ada ${draft.size} perubahan nilai yang belum disimpan.
            Jika meninggalkan halaman sekarang, perubahan tersebut akan hilang.
          </p>
          <div style="display:flex;gap:9px;justify-content:flex-end;
            flex-wrap:wrap;margin-top:20px">
            <button type=button class=btn2 data-pilih=batal>Kembali mengisi</button>
            <button type=button class=btn2 data-pilih=buang>Tinggalkan</button>
          </div>
        </div>`;

      document.body.appendChild(el);

      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-pilih]');
        if (!b) return;
        el.remove();
        resolve(b.dataset.pilih === 'buang');
      });
    });

    /* ---------- gambar tabel ---------- */

    const gambar = () => {

      cols = GN_bangunKolom(konfig, praktikAktif, recs);

      if (lmPilih >= konfig.lm.length) lmPilih = konfig.lm.length - 1;
      if (lmPilih < 0) lmPilih = 0;

      const grup = [
        ['FORMATIF', 'formatif'], ['SUMATIF', 'sumatif'], ['UJIAN', 'ujian'],
        ['PRAKTIK', 'praktik'], ['DATA LAMA', 'lama']
      ]
        .map(([n, g]) => ({ n, g, j: cols.filter(x => x.grup === g).length }))
        .filter(x => x.j);

      const th = 'style="text-align:center;min-width:105px"';

      // Header 3 tingkat: grup -> LM -> TG
      let head = `<tr>
        <th rowspan=3 style="min-width:48px">No</th>
        <th rowspan=3 style="min-width:190px">Nama Siswa</th>
        ${grup.map(g => `<th colspan=${g.j} style="text-align:center">${g.n}</th>`).join('')}
      </tr><tr>`;

      konfig.lm.forEach((n, i) => {
        head += `<th colspan=${n} style="text-align:center">LM ${i + 1}</th>`;
      });

      cols.filter(x => x.grup !== 'formatif').forEach(x => {
        head += `<th rowspan=2 ${th}>${gesc(x.label)}</th>`;
      });

      head += '</tr><tr>';

      cols.filter(x => x.grup === 'formatif').forEach(x => {
        head += `<th ${th}>${gesc(x.label)}</th>`;
      });

      head += '</tr>';

      const body = sis.map((s, i) => {

        let html = `<tr><td>${i + 1}</td><td>${gesc(s.nama)}</td>`;

        cols.forEach(x => {

          const key = `${x.id}#${i}`;
          const val = draft.has(key) ? draft.get(key) : tersimpanTeks(x, s);

          html += `<td>
            <input type=number min=0 max=100 step=any
              class=nl
              data-c="${gesc(x.id)}" data-i="${i}"
              value="${gesc(val)}"
              aria-label="${gesc(s.nama)} ${gesc(x.judul)}"
              style="width:78px;min-width:65px;text-align:center;
                ${warna(val) ? 'color:' + warna(val) + ';font-weight:700' : ''}">
          </td>`;
        });

        return html + '</tr>';
      }).join('');

      const opsiLM = konfig.lm.map((n, i) =>
        `<option value="${i}" ${i === lmPilih ? 'selected' : ''}>LM ${i + 1} (${n} TG)</option>`
      ).join('');

      const kotak = 'display:flex;align-items:center;gap:7px;flex-wrap:wrap';

      Q('hasil').innerHTML = `
        <div style="display:flex;gap:12px;align-items:flex-start;
          justify-content:space-between;flex-wrap:wrap;margin-bottom:12px">

          <div>
            <b>Daftar Nilai Siswa</b>
            <div><small>
              ${esc(mp)} · ${sis.length} siswa · ${konfig.lm.length} LM ·
              ${cols.length} kolom penilaian · KKTP ${esc(c.kktp)}
            </small></div>
          </div>

          <div style="display:flex;gap:10px 18px;flex-wrap:wrap">
            <div style="${kotak}">
              <b>FORMATIF</b>
              <button type=button class=btn2 data-aksi="lm+">+ LM</button>
              <button type=button class=btn2 data-aksi="lm-">− LM</button>
              <select id=pilihLM aria-label="Pilih LM untuk menambah TG">${opsiLM}</select>
              <button type=button class=btn2 data-aksi="tg+">+ TG</button>
              <button type=button class=btn2 data-aksi="tg-">− TG</button>
            </div>

            <div style="${kotak}">
              <b>SUMATIF</b>
              <button type=button class=btn2 data-aksi="uh+">+ UH</button>
              <button type=button class=btn2 data-aksi="uh-">− UH</button>
            </div>

            ${praktikAktif && GN_praktikPerKe() ? `
              <div style="${kotak}">
                <b>PRAKTIK</b>
                <button type=button class=btn2 data-aksi="pr+">+ Praktik</button>
                <button type=button class=btn2 data-aksi="pr-">− Praktik</button>
              </div>` : ''}
          </div>
        </div>

        <div style="overflow:auto;width:100%;border-radius:10px">
          <table class=tstick style="width:100%;border-collapse:collapse;white-space:nowrap">
            <thead>${head}</thead>
            <tbody>${body || `<tr><td colspan=${cols.length + 2}
              style="text-align:center;padding:22px">
              Belum ada siswa di kelas ini.</td></tr>`}</tbody>
          </table>
        </div>

        <p><small>
          LM = Lingkup Materi (bab), TG = Tugas dalam LM tersebut. Pilih LM pada
          dropdown, lalu tekan + TG untuk menambah tugas pada LM itu. Nilai belum
          disimpan ditandai pada tombol Simpan Nilai. Nilai di bawah KKTP berwarna
          merah. Kolom yang sudah berisi nilai tidak bisa dikurangi.
        </small></p>
      `;

      Q('hasil').querySelectorAll('th,td').forEach(el => {
        el.style.border = '1px solid var(--line,#c8ccd2)';
        el.style.padding = el.tagName === 'TH' ? '11px 9px' : '7px';
        if (el.tagName === 'TH') el.style.background = 'var(--soft,#eef1f5)';
      });
    };

    /* ---------- muat data (cache; tanpa baca ulang) ---------- */

    const isiMapel = pilih => {

      const l = mapelDariKelas(Q('kl').value);

      Q('mp').innerHTML = l.map(m =>
        `<option value="${esc(m)}">${esc(m)}</option>`
      ).join('');

      if (pilih && l.includes(pilih)) Q('mp').value = pilih;
    };

    const muat = async () => {

      if (loading) return;

      loading = true;
      perbaruiTombol();

      try {

        kl = Q('kl').value;
        mp = Q('mp').value;

        if (!kl || !mp) {
          Q('hasil').innerHTML = '<p>Pilih kelas dan mapel.</p>';
          return;
        }

        klAwal = kl;
        mpAwal = mp;

        c = cfg(mi, mp, kl);

        const [sa, na] = await Promise.all([GN_siswaKelas(kl), GN_nilai()]);

        sis = sa;
        recs = na.filter(n => n.kelas == kl && n.mapel == mp);
        idx = GN_indeks(recs);

        konfig = GN_sesuaikanDenganData(GN_bacaKonfig(mp, kl), recs);
        praktikAktif = GN_praktikAktif(c, recs);

        draft.clear();
        lmPilih = 0;

        gambar();

      } catch (e) {
        toast('Gagal memuat nilai: ' + e.message, false);
      } finally {
        loading = false;
        perbaruiTombol();
      }
    };

    /* ---------- tambah / kurangi kolom ---------- */

    const adaData = (jenis, tp) =>
      recs.some(n => n.jenis === jenis && (n.tp || '') === tp);

    const buangDraft = prefiks => {
      [...draft.keys()].forEach(k => { if (k.startsWith(prefiks)) draft.delete(k); });
    };

    const tolak = teks =>
      toast(teks + ' sudah berisi nilai, sehingga tidak bisa dikurangi.', false);

    const ubahJumlah = aksi => {

      if (aksi === 'lm+') {
        if (konfig.lm.length >= 20) return;
        konfig.lm.push(1);
        lmPilih = konfig.lm.length - 1;
      }
      else if (aksi === 'lm-') {

        if (konfig.lm.length <= 1) return;

        const no = konfig.lm.length;

        for (let t = 1; t <= konfig.lm[no - 1]; t++) {
          if (adaData('Formatif', `LM ${no} - TG ${t}`)) { tolak('LM ' + no); return; }
        }

        for (let t = 1; t <= konfig.lm[no - 1]; t++) buangDraft(`f${no}_${t}#`);

        konfig.lm.pop();
      }
      else if (aksi === 'tg+') {
        if (konfig.lm[lmPilih] >= 10) return;
        konfig.lm[lmPilih]++;
      }
      else if (aksi === 'tg-') {

        const n = konfig.lm[lmPilih], lm = lmPilih + 1;

        if (n <= 1) return;

        if (adaData('Formatif', `LM ${lm} - TG ${n}`)) { tolak(`LM ${lm} - TG ${n}`); return; }

        buangDraft(`f${lm}_${n}#`);
        konfig.lm[lmPilih]--;
      }
      else if (aksi === 'uh+') {
        if (konfig.sumatif >= 20) return;
        konfig.sumatif++;
      }
      else if (aksi === 'uh-') {

        const n = konfig.sumatif;

        if (n <= 1) return;

        if (adaData('Sumatif', 'UH ' + n)) { tolak('UH ' + n); return; }

        buangDraft(`s${n}#`);
        konfig.sumatif--;
      }
      else if (aksi === 'pr+') {
        if (konfig.praktik >= 20) return;
        konfig.praktik++;
      }
      else if (aksi === 'pr-') {

        const n = konfig.praktik;

        if (n <= 1) return;

        if (adaData('Praktik', 'Praktik ' + n)) { tolak('Praktik ' + n); return; }

        buangDraft(`p${n}#`);
        konfig.praktik--;
      }
      else return;

      konfig = GN_normKonfig(konfig);
      GN_simpanKonfig(mp, kl, konfig);

      gambar();
      perbaruiTombol();
    };

    /* ---------- event (properti on*: tidak menumpuk) ---------- */

    Q('hasil').oninput = ev => {

      const i = ev.target;
      if (!i.matches || !i.matches('input.nl')) return;

      const col = cols.find(x => x.id === i.dataset.c);
      const s = sis[+i.dataset.i];
      if (!col || !s) return;

      const key = `${col.id}#${i.dataset.i}`;
      const v = i.value;

      i.setCustomValidity(
        v !== '' && (+v < 0 || +v > 100) ? 'Nilai harus antara 0 sampai 100' : ''
      );

      i.style.color = warna(v);
      i.style.fontWeight = warna(v) ? '700' : '';

      if (v === tersimpanTeks(col, s)) draft.delete(key);
      else draft.set(key, v);

      perbaruiTombol();
    };

    Q('hasil').onclick = ev => {
      const b = ev.target.closest('button[data-aksi]');
      if (b) ubahJumlah(b.dataset.aksi);
    };

    Q('hasil').onchange = ev => {
      if (ev.target.id === 'pilihLM') lmPilih = parseInt(ev.target.value, 10) || 0;
    };

    Q('kl').onchange = async () => {

      if (draft.size && !(await modalKonfirmasi())) {
        Q('kl').value = klAwal;
        return;
      }

      isiMapel();
      await muat();
    };

    Q('mp').onchange = async () => {

      if (draft.size && !(await modalKonfirmasi())) {
        Q('mp').value = mpAwal;
        return;
      }

      await muat();
    };

    /* ---------- simpan manual: SATU batch untuk sel yang berubah ---------- */

    Q('sv').onclick = async () => {

      if (loading) return;

      if (!draft.size) {
        toast('Belum ada perubahan nilai', false);
        return;
      }

      const items = [], tersimpanKey = [], dikosongkan = [];

      for (const [key, val] of draft) {

        const [cid, i] = key.split('#');
        const col = cols.find(x => x.id === cid);
        const s = sis[+i];

        if (!col || !s) continue;

        const lama = idx.get(`${col.jenis}|${col.tp}|${GN_kunciSiswa(s)}`);

        // Mengosongkan nilai tidak menghapus data: kembalikan ke nilai tersimpan.
        if (val === '') {
          if (lama) dikosongkan.push(key);
          else draft.delete(key);
          continue;
        }

        const n = Number(val);

        if (!Number.isFinite(n) || n < 0 || n > 100) {
          toast('Nilai harus antara 0 sampai 100', false);
          const el = Q('hasil').querySelector(`input.nl[data-c="${cid}"][data-i="${i}"]`);
          if (el) el.focus();
          return;
        }

        items.push({
          id: lama
            ? lama.id
            : sid('n', TA(), SEM(), kl, mp, col.jenis, col.tp, s.nis || s.nama),
          d: {
            kelas: kl, mapel: mp, jenis: col.jenis, tp: col.tp,
            nis: s.nis || '', nama: s.nama, nilai: n
          }
        });

        tersimpanKey.push(key);
      }

      if (!items.length) {
        dikosongkan.forEach(k => draft.delete(k));
        gambar();
        perbaruiTombol();
        toast(
          dikosongkan.length
            ? 'Mengosongkan nilai tidak menghapus data yang sudah tersimpan'
            : 'Belum ada perubahan nilai',
          false
        );
        return;
      }

      loading = true;
      perbaruiTombol();

      try {

        await simpanBanyak('nilai', items);

        // Patch cache & data lokal: tanpa membaca ulang Firestore.
        const baru = items.map(x => ({ id: x.id, ...x.d }));
        const idBaru = new Set(baru.map(x => x.id));

        Memo.ubah('nilai', list => [
          ...list.filter(n => !idBaru.has(n.id)), ...baru
        ]);

        recs = [...recs.filter(n => !idBaru.has(n.id)), ...baru];
        idx = GN_indeks(recs);

        tersimpanKey.forEach(k => draft.delete(k));
        dikosongkan.forEach(k => draft.delete(k));

        gambar();

        toast(
          `Nilai berhasil disimpan (${items.length} perubahan)` +
          (dikosongkan.length ? '. Sel yang dikosongkan tidak menghapus data.' : '')
        );

      } catch (e) {

        toast('Gagal menyimpan: ' + e.message + '. Perubahan masih ada, coba lagi.', false);

      } finally {
        loading = false;
        perbaruiTombol();
      }
    };

    /* ---------- peringatan sebelum meninggalkan halaman ---------- */

    const sebelumTutup = ev => {
      if (!aktif || !draft.size) return;
      ev.preventDefault();
      ev.returnValue = '';
    };

    // Klik tautan internal saat ada perubahan belum disimpan.
    const jagaTautan = ev => {

      if (!aktif || !draft.size) return;

      const a = ev.target.closest && ev.target.closest('a[href]');
      if (!a) return;

      const h = a.getAttribute('href') || '';

      if (h.startsWith('#') || h.startsWith('javascript:') || a.target === '_blank') return;

      ev.preventDefault();
      ev.stopPropagation();

      modalKonfirmasi().then(ok => {
        if (ok) {
          aktif = false;
          location.href = a.href;
        }
      });
    };

    window.addEventListener('beforeunload', sebelumTutup);
    document.addEventListener('click', jagaTautan, true);

    window.addEventListener('pagehide', () => {
      aktif = false;
      window.removeEventListener('beforeunload', sebelumTutup);
      document.removeEventListener('click', jagaTautan, true);
    }, { once: true });

    /* ---------- mulai ---------- */

    isiMapel();
    await muat();

  },


  /* =================================================
     REKAP NILAI (kolom mengikuti Input, nilai asli)
  ================================================= */

  rekap() {
    return GN_halaman('rekap');
  },


  /* =================================================
     NILAI AKHIR (filter: nilai asli / setelah remedial)
  ================================================= */

  nilaiAkhir() {
    return GN_halaman('akhir');
  },


  /* =================================================
     ANALISIS KETUNTASAN
     Filter Tampilan: nilai asli / setelah remedial.
     Remedial hanya dibaca (cache) bila tampilan remedial dipakai.
  ================================================= */

  async ketuntasan() {

    const [K, M] = await KM(), mi = await infoMapel();

    shell(
      'Analisis Ketuntasan',
      `${sel('kl', 'Kelas', K)}${sel('mp', 'Mapel', M)}
       <label>Tampilan
         <select id=tm>
           <option value="asli">Nilai asli</option>
           <option value="rem" selected>Nilai setelah remedial</option>
         </select>
       </label>
       <button class=btn id=go>Tampilkan</button>
       <button class=btn2 onclick=print()>Cetak</button>`
    );

    let sudahTampil = false;

    const tampilkan = async () => {

      try {

        const kl = Q('kl').value, mp = Q('mp').value;
        const pakaiRem = Q('tm').value === 'rem';
        const k0 = kk(mi, mp, kl);

        const [semua, , rem] = await Promise.all([
          GN_nilai(),
          Promise.all(K.map(GN_siswaKelas)),
          pakaiRem ? GN_remedial() : Promise.resolve([])
        ]);

        sudahTampil = true;

        const na = semua.filter(n => n.mapel == mp);

        // Nilai satu siswa; pada tampilan remedial hanya UH yang diremedial berubah.
        const barisSiswa = (s, cl) => {
          const r = na.filter(n => n.kelas == cl && GN_kunciSiswa(n) === GN_kunciSiswa(s));
          return pakaiRem ? GN_terapkanRemedial(r, s, rem, kk(mi, mp, cl), mp).rows : r;
        };

        const fin = (s, cl) => akhir(barisSiswa(s, cl), cfg(mi, mp, cl));

        // Ketuntasan per kelas.
        const pk = [];

        for (const cl of K) {

          const k = kk(mi, mp, cl);
          const f = (await GN_siswaKelas(cl)).map(s => fin(s, cl)).filter(x => x != null);
          const t = f.filter(x => x >= k).length;

          pk.push(
            `<tr><td>${esc(cl)}</td><td>${k}</td><td>${f.length}</td>` +
            `<td>${t}</td><td>${BAR(pct(t, f.length))}</td></tr>`
          );
        }

        const siswaKl = await GN_siswaKelas(kl);

        // Per jenis nilai & kolom (LM/TG/UH/...) pada kelas terpilih.
        const dasar = pakaiRem
          ? siswaKl.flatMap(s => barisSiswa(s, kl))
          : na.filter(n => n.kelas == kl);

        const g = {};

        dasar.forEach(n => {
          const key = kolomNilai(n);
          (g[key] = g[key] || []).push(+n.nilai);
        });

        const pt = Object.keys(g).sort(urutKolom).map(t => {
          const a = g[t], cc = a.filter(x => x >= k0).length;
          return `<tr><td>${esc(labelKolom(t))}</td><td>${a.length}</td>` +
            `<td>${cc}</td><td>${BAR(pct(cc, a.length))}</td></tr>`;
        });

        // Siswa belum tuntas.
        const bt = siswaKl
          .map(s => [s, fin(s, kl)])
          .filter(([, f]) => f != null && f < k0)
          .map(([s, f]) =>
            `<tr><td>${esc(s.nama)}</td><td class=low>${fx(f)}</td>` +
            `<td><a class=btn2 href="../pembinaan/remedial.html">Ke Remedial</a></td></tr>`
          );

        Q('hasil').innerHTML =
          `<h3>Ketuntasan per kelas (${esc(mp)})</h3>` +
          tabel(['Kelas', 'KKTP', 'Dinilai', 'Tuntas', 'Persentase'], pk) +
          `<p><small>${pakaiRem
            ? 'Tampilan setelah remedial: UH yang diremedial (status Selesai, paling tinggi KKTP) memakai nilai remedial.'
            : 'Tampilan nilai asli: remedial tidak diperhitungkan.'}</small></p>` +
          `<h3 style="margin-top:22px">Per jenis nilai &amp; kolom — ${esc(kl)} (KKTP ${k0})</h3>` +
          tabel(['Penilaian', 'Nilai masuk', 'Tuntas', 'Persentase'], pt) +
          `<h3 style="margin-top:22px">Siswa belum tuntas — ${esc(kl)}</h3>` +
          tabel(['Nama', 'Nilai akhir', ''], bt);

      } catch (e) {
        toast('Gagal memuat ketuntasan: ' + e.message, false);
      }
    };

    Q('go').onclick = tampilkan;

    // Ganti tampilan setelah hasil muncul = hitung ulang dari cache.
    Q('tm').onchange = () => { if (sudahTampil) tampilkan(); };
  }

};