/* =====================================================
   JURNAL KELAS DARI JADWAL — logika bersama Admin & Guru (satu sumber)
   Jam pelajaran di Jadwal diubah menjadi daftar "jurnal yang harus diisi" per tanggal, lalu dicocokkan dengan Jurnal Kelas
   yang sudah diisi guru. TIDAK menulis ke database: tidak ada dokumen tugas yang harus dibuat/dijaga, jadi tidak ada
   status yang bisa basi. Perubahan Jadwal langsung berlaku untuk admin maupun guru.

   Admin : Monitoring > Monitoring Jurnal   -> semua guru
   Guru  : Pembelajaran > Jurnal            -> hanya jam miliknya, tombol Isi membuka formulir yang sudah terisi
           Dashboard guru                   -> pengingat jumlah yang belum diisi

   Aturan:
   - Hari yang bukan hari efektif menurut cekHari() (libur kalender, bukan hari sekolah, di luar masa belajar) dilewati.
   - Baris jadwal tanpa guru atau bertanda kokurikuler dilewati.
   - Tanggal sebelum baris jadwal dibuat tidak dihitung.
   - Satu jam dianggap Terisi bila ada Jurnal Kelas dengan tanggal + kelas + mapel + guru yang sama; bila guru mengajar kelas
     dan mapel yang sama lebih dari sekali sehari, jurnal dipasangkan berurutan menurut jam.
   - Jurnal dibaca per periode yang dipilih (TA/semester), sama seperti halaman lainnya.
===================================================== */
const JurnalJadwal = (() => {
  const p2 = n => String(n).padStart(2, '0'),
    iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
    NAMA = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'],
    bersih = s => String(s || '').toLowerCase().replace(/[^a-z]/g, ''),     // "Jum'at" -> "jumat"
    urutJam = (a, b) => String(a.jam).localeCompare(String(b.jam), 'id', { numeric: true }),
    idTugas = t => sid('jt', t.tanggal, t.guruId, t.kelas, t.mapel, t.jam);

  /* himpunan tanggal libur dari kalender */
  function setLibur(rows) {
    const s = new Set();
    rows.forEach(r => {
      if (!r.tanggal || !/^Libur/i.test(r.jenis || '')) return;
      for (let d = new Date(r.tanggal + 'T00:00:00'), z = new Date((r.sampai || r.tanggal) + 'T00:00:00'); d <= z; d.setDate(d.getDate() + 1)) s.add(iso(d));
    });
    return s;
  }

  /* susun daftar jam mengajar dari jadwal untuk rentang tanggal [awal, akhir] */
  function susun(jadwal, libur, awal, akhir) {
    // libur: fungsi tanggal -> alasan/null (hariLibur(), bersumber dari cekHari) atau Set tanggal (cara lama).
    const adaLibur = typeof libur === 'function' ? libur : t => libur.has(t),
      hasil = [], lihat = new Set();
    for (let d = new Date(awal + 'T00:00:00'), z = new Date(akhir + 'T00:00:00'); d <= z; d.setDate(d.getDate() + 1)) {
      const tgl = iso(d);
      if (adaLibur(tgl)) continue;
      jadwal.filter(x => x.guruId && !x.kok && bersih(x.hari) === NAMA[d.getDay()] && (!x.dibuat || tgl >= iso(new Date(x.dibuat)))).forEach(x => {
        const t = { tanggal: tgl, jam: x.jam, kelas: x.kelas, mapel: x.mapel, guruId: x.guruId, guru: x.guru || '', status: 'Belum' },
          k = idTugas(t);
        if (!lihat.has(k)) { lihat.add(k); hasil.push({ ...t, id: k }); }
      });
    }
    return hasil;
  }

  /* tandai jam yang sudah ada jurnalnya. Mengubah dan mengembalikan 'daftar'. */
  function cocokkan(daftar, jurnal, jenis = 'kelas') {
    const kj = x => [x.tanggal, x.kelas, x.mapel, x.guruId].join('|'), pool = new Map(), pakai = new Map();
    jurnal.filter(j => (j.jenis || 'kelas') === jenis).forEach(j => {
      const k = kj(j);
      if (!pool.has(k)) pool.set(k, []);
      pool.get(k).push(j);
    });
    daftar.filter(t => t.status !== 'Terisi').sort(urutJam).forEach(t => {
      const k = kj(t), L = pool.get(k) || [], i = pakai.get(k) || 0;
      if (i >= L.length) return;
      const j = L[i];
      pakai.set(k, i + 1);
      t.status = 'Terisi';
      t.jurnalId = j.id;
      t.kegiatan = j.kegiatan || '';
      if (j.hadir) t.pres = { H: j.hadir.H, I: j.hadir.I, S: j.hadir.S, A: j.hadir.A };
    });
    return daftar;
  }

  /* Daftar jam mengajar + status untuk 'hari' hari terakhir sampai hari ini (cache pusat: jadwal, kalender, jurnal).
     guruId diisi = hanya guru itu (guru selalu hanya dirinya). paksa = baca ulang dari server. */
  async function tugas({ hari = 30, guruId = '', paksa = false } = {}) {
    const [jd, jr] = await Promise.all([DB.list('jadwal', { paksa }), DB.list('jurnal', { paksa })]);
    await Kalender.siap(paksa);
    const lb = await hariLibur(), sekarang = hariIni(), m = new Date(sekarang + 'T00:00:00');
    m.setDate(m.getDate() - hari);
    const daftar = susun(guruId ? jd.filter(x => x.guruId === guruId) : jd, lb, iso(m), sekarang);
    return cocokkan(daftar, guruId ? jr.filter(j => j.guruId === guruId) : jr);
  }

  return { iso, idTugas, setLibur, susun, cocokkan, tugas };
})();
