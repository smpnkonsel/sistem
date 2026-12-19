/* =====================================================
   IMPOR EXCEL/CSV + UNDUH TEMPLAT — Data Siswa (SAKTI)
   Seluruh aturan validasi, pencocokan, penulisan, indeks KK, dan cache
   berada di assets/js/siswa-umum.js (SiswaUmum).
===================================================== */
function ImportSiswa() {
  'use strict';
  if (window.__imporObs) { window.__imporObs.disconnect(); window.__imporObs = null; }
  const lama = document.getElementById('impor-bar');
  if (lama && lama.dataset.jenis === 'siswa') return;
  if (lama) lama.remove();

  if (!window.SiswaUmum) throw new Error('SiswaUmum belum dimuat. Periksa tag script siswa-umum.js.');
  const SHEET = 'Data Siswa', NAMA_TEMPLAT = 'Template_Data_Siswa.xlsx';
  const URL_TEMPLAT = ROOT + 'assets/template/' + NAMA_TEMPLAT;
  const $ = id => document.getElementById(id);
  const { toast, konfirmasi, pastikanXlsx } = ImpUmum;
  const bacaTabel = berkas => ImpUmum.bacaTabel(berkas, SHEET);
  const rapikan = ImpUmum.rapikan;
  const normKepala = s => rapikan(s).toLowerCase().replace(/\s*\/\s*/g, '/');
  const ALIAS = {
    nis: ['nis/nisn', 'nis', 'nisn', 'no induk'],
    nama: ['nama lengkap', 'nama', 'nama siswa'],
    kelas: ['kelas', 'rombel'],
    jk: ['l/p', 'jk', 'gender', 'jenis kelamin', 'kelamin'],
    agama: ['agama'],
    nokk: ['no kk', 'no. kk', 'nomor kk', 'no kartu keluarga', 'nomor kartu keluarga', 'kartu keluarga', 'kk'],
    tempatLahir: ['tempat lahir', 'tempat_lahir', 'tmp lahir', 'tempat'],
    tanggalLahir: ['tanggal lahir', 'tanggal_lahir', 'tgl lahir', 'tgl. lahir'],
    hp: ['no hp', 'no. hp', 'no. orang tua', 'no orang tua', 'no. hp orang tua', 'hp orang tua', 'hp', 'no. wa', 'no wa', 'telepon']
  };
  const URUTAN = ['nis', 'nama', 'kelas', 'jk', 'agama', 'nokk', 'hp', 'tempatLahir', 'tanggalLahir'];
  /* Tanggal lahir selalu disimpan sebagai teks yyyy-mm-dd (terima Date, nomor seri Excel, yyyy-mm-dd, atau dd-mm-yyyy). */
  const dua = n => String(n).padStart(2, '0');
  const normTgl = v => {
    if (v === undefined || v === null || v === '') return '';
    if (v instanceof Date) return isNaN(v) ? '' : v.getFullYear() + '-' + dua(v.getMonth() + 1) + '-' + dua(v.getDate());
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
    const s = String(v).trim(); let m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return m[1] + '-' + dua(m[2]) + '-' + dua(m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/))) return m[3] + '-' + dua(m[2]) + '-' + dua(m[1]);
    return s;
  };
  const barisKeObjek = tabel => ImpUmum.barisKeObjek(tabel, ALIAS, URUTAN, normKepala, ['nis', 'nama']);

  async function imporBerkas(berkas) {
    if (!berkas) return;
    let tahap = 'membaca berkas';
    try {
      const tabel = await bacaTabel(berkas);
      if (!tabel.length) return toast('Berkas kosong.', 'error');
      tahap = 'membaca data siswa dari Firestore';
      const indeks = await SiswaUmum.muatIndeks();
      tahap = 'memeriksa isi berkas';
      const seen = new Set(), lewat = [], tulis = [];
      let baru = 0, diperbarui = 0, tetap = 0;
      barisKeObjek(tabel).forEach(({ nomor, data }) => {
        // Hanya bila kolomnya ada di berkas, agar berkas templat lama tidak mengosongkan TTL yang sudah tersimpan.
        if (data.tempatLahir !== undefined) data.tempatLahir = String(data.tempatLahir ?? '').replace(/\s+/g, ' ').trim();
        if (data.tanggalLahir !== undefined) data.tanggalLahir = normTgl(data.tanggalLahir);
        const hasil = SiswaUmum.terapkan(indeks, data);
        if (hasil.status === 'galat') { lewat.push(`Baris ${nomor}: ${hasil.galat}`); return; }
        const nis = hasil.tulis?.baru?.nis || String(data.nis || '').replace(/[\s']/g, '');
        if (seen.has(nis)) { lewat.push(`Baris ${nomor}: NIS ${nis} ganda dalam berkas; baris dilewati.`); return; }
        seen.add(nis);
        if (hasil.status === 'baru') { baru++; tulis.push(hasil.tulis); }
        else if (hasil.status === 'ubah') { diperbarui++; tulis.push(hasil.tulis); }
        else if (hasil.status === 'tetap') tetap++;
      });

      if (!tulis.length) {
        console.warn(lewat);
        return toast(`Tidak ada penulisan. ${tetap} siswa sudah sesuai berkas.` + (lewat.length ? ` ${lewat.length} baris dilewati.` : ''), 'ok');
      }
      tahap = 'konfirmasi impor';
      const ok = await konfirmasi(
        'Impor data siswa',
        `${baru} siswa baru, ${diperbarui} siswa diperbarui` +
        (tetap ? `, ${tetap} sudah sesuai (tidak ditulis ulang)` : '') +
        (lewat.length ? `.\n${lewat.length} baris dilewati:` : '.') + '\nLanjutkan?',
        lewat, 'Impor'
      );
      if (!ok) return;

      tahap = 'menyimpan data siswa dan indeks KK';
      const hasilSimpan = await SiswaUmum.simpan(tulis);
      toast(
        `${baru} siswa baru, ${diperbarui} diperbarui` + (tetap ? `, ${tetap} tidak berubah` : '') + '.' +
        (lewat.length ? ` ${lewat.length} baris dilewati.` : ''), 'ok'
      );
      if (hasilSimpan.rambatGagal) toast(`${hasilSimpan.rambatGagal} siswa: sinkronisasi catatan terkait gagal. Jalankan Pemeliharaan Data > Periksa & selaraskan relasi.`, 'error');
      setTimeout(() => window.SAKTIRouter?.refresh(), 0);
    } catch (e) {
      console.error('Impor siswa:', e);
      toast('Gagal saat ' + tahap + ': ' + ((e && (e.code || e.message)) || String(e)), 'error');
    } finally {
      const inp = $('imp-berkas'); if (inp) inp.value = '';
    }
  }

  async function unduhTemplat() {
    try {
      const res = await fetch(URL_TEMPLAT, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = url; a.download = NAMA_TEMPLAT;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); return;
    } catch (e) { console.warn('Berkas templat tidak ada, dibuat di browser:', e); }
    try {
      const X = await pastikanXlsx();
      const ws = X.utils.aoa_to_sheet([
        ['NIS/NISN', 'Nama lengkap', 'Kelas', 'L/P', 'Agama', 'No KK', 'No Hp', 'Tempat Lahir', 'Tanggal Lahir'],
        ['1234567890', 'Contoh Nama Siswa', 'VII A', 'L', 'Islam', '7404010101010001', '081234567890', 'Kendari', '2012-03-12']
      ]);
      ws['!cols'] = [{ wch: 18 }, { wch: 30 }, { wch: 10 }, { wch: 6 }, { wch: 12 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }];
      ['A2', 'F2', 'G2', 'H2', 'I2'].forEach(c => { ws[c].t = 's'; ws[c].z = '@'; });
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, SHEET); X.writeFile(wb, NAMA_TEMPLAT);
    } catch (e) { toast('Templat tidak dapat diunduh.', 'error'); }
  }

  const bar = document.createElement('div');
  bar.id = 'impor-bar'; bar.dataset.jenis = 'siswa';
  bar.innerHTML =
    '<span class="info">Impor menambah siswa baru dan memperbarui siswa yang NIS-nya sudah ada. Kolom: NIS/NISN, Nama lengkap, Kelas, L/P, Agama, No KK (wajib, 16 digit), No Hp, Tempat Lahir, Tanggal Lahir (yyyy-mm-dd; untuk ID card).</span>' +
    '<button type="button" class="btn2" id="imp-templat">Unduh templat Excel</button>' +
    '<button type="button" class="btn" id="imp-btn">Impor Excel/CSV</button>' +
    '<input id="imp-berkas" type="file" hidden accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">';
  bar.querySelector('#imp-templat').onclick = unduhTemplat;
  bar.querySelector('#imp-btn').onclick = () => $('imp-berkas').click();
  bar.querySelector('#imp-berkas').onchange = e => imporBerkas(e.target.files[0]);
  ImpUmum.pasangBar(bar, 'Data Siswa');
}