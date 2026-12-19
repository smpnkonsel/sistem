/* =====================================================
   SISWA-DATA — satu pintu baca data milik siswa yang sedang masuk (hemat reads Firestore)
   Dulu Dasbor, 4 halaman Perkembangan, Nilai Saya dan Materi masing-masing membaca ulang koleksi
   yang sama (nilai/remedial sampai 300 dokumen) setiap halaman dibuka, tanpa cache.
   Kini semua memakai kunci cache yang SAMA lewat Memo (cache.js): data dibaca sekali lalu dipakai
   ulang oleh semua halaman selama masa berlaku (3 menit). Data siswa ditulis guru dari perangkat lain,
   jadi masa berlaku (bukan invalidasi lokal) yang menjaga kesegarannya; F5 selalu membaca ulang.
   Tidak mengubah struktur koleksi/dokumen. Kueri tetap berfilter nis/kelas sesuai Security Rules.
===================================================== */
const SiswaData = (() => {
  const TTL = 3 * 60e3;
  /* baca(kol, field, nilai, batas): batas 0/kosong = tanpa limit (milik satu siswa/satu kelas, ukurannya terbatas) */
  const baca = (kol, field, nilai, batas = 0, ttl = TTL) => Memo.ambilTTL(
    ['siswa', 'q', kol, field || '-', nilai ?? '-', batas || 0].join(':'),
    ttl,
    async () => {
      let q = fs.collection(kol);
      if (field) q = q.where(field, '==', nilai);
      if (batas) q = q.limit(batas);
      return (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
    },
    false,
    { deps: [kol] }
  );
  const nis = () => String(ME.nis);
  return {
    baca,
    nilai: () => baca('nilai', 'nis', nis()),
    remedial: () => baca('remedial', 'nis', nis()),
    // Materi jarang berubah: 10 menit. Dua kueri (per tingkat dan data lama per kelas) digabung dan disaring ganda.
    materi: (tingkat, kelas) => Memo.ambilTTL(
      `siswa:materi:${tingkat}:${kelas}`, 10 * 60e3,
      async () => {
        const [a, b] = await Promise.all([
          fs.collection('materi').where('tingkat', '==', tingkat).limit(300).get(),
          fs.collection('materi').where('kelas', '==', kelas).limit(100).get().catch(() => ({ docs: [] }))
        ]);
        const lihat = new Set();
        return [...a.docs, ...b.docs].filter(d => !lihat.has(d.id) && lihat.add(d.id)).map(d => ({ id: d.id, ...d.data() }));
      },
      false, { deps: ['materi'] }
    )
  };
})();
