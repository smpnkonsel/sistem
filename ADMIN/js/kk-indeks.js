/* =====================================================
   INDEKS NO. KK  —  koleksi "sagu_kk", dokumen ID = No. KK
   Bentuk: { anak: { [nis]: nama } }
   Dipakai halaman daftar orang tua (login-ortu.js, lewat fs.collection('kk')
   yang otomatis menjadi sagu_kk) untuk mencocokkan No. KK dengan 1 read.

   Optimasi: menulis HANYA bila nokk / nis / nama berubah.
   sinkronKK menambahkan operasi ke batch milik pemanggil (tidak commit sendiri).
===================================================== */
(function () {
  "use strict";
  const KOLEKSI_KK = "sagu_kk";
  const FV = () => firebase.firestore.FieldValue;
  const db = () => firebase.firestore();

  const kkDari = (s) => ({
    kk: String((s && s.nokk) || "").replace(/\D/g, ""),
    nis: String((s && (s.nis || s.id)) || "").trim(),
    nama: String((s && s.nama) || "").trim()
  });

  // lama / baru: objek siswa (null bila belum ada / dihapus). Return jumlah operasi yang ditambahkan.
  function sinkronKK(lama, baru, batch) {
    const a = kkDari(lama), n = kkDari(baru);
    if (a.kk === n.kk && a.nis === n.nis && a.nama === n.nama) return 0;   // tidak berubah: 0 write
    let ops = 0;
    if (a.kk.length === 16 && a.nis && (a.kk !== n.kk || a.nis !== n.nis || !baru)) {   // hapus entri lama
      batch.set(db().collection(KOLEKSI_KK).doc(a.kk), { anak: { [a.nis]: FV().delete() } }, { merge: true });
      ops++;
    }
    if (baru && n.kk.length === 16 && n.nis) {                                          // tambah / ubah entri baru
      batch.set(db().collection(KOLEKSI_KK).doc(n.kk), { anak: { [n.nis]: n.nama } }, { merge: true });
      ops++;
    }
    return ops;
  }

  /* Bangun ulang indeks dari daftar siswa.
     daftar: array siswa (mis. dari Memo.ambil('siswa')). Bila kosong, baca sagu_siswa (1 read per siswa). */
  async function isiUlangIndeksKK(daftar) {
    let list = daftar;
    if (!Array.isArray(list)) {
      const snap = await db().collection("sagu_siswa").get();
      list = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    }
    const peta = {};
    let tanpaKK = 0;
    list.forEach((s) => {
      const { kk, nis, nama } = kkDari(s);
      if (kk.length === 16 && nis) (peta[kk] = peta[kk] || {})[nis] = nama;
      else tanpaKK++;
    });
    let b = db().batch(), n = 0, total = 0;
    for (const [kk, anak] of Object.entries(peta)) {
      b.set(db().collection(KOLEKSI_KK).doc(kk), { anak });   // timpa penuh agar bersih
      total++;
      if (++n === 400) { await b.commit(); b = db().batch(); n = 0; }
    }
    if (n) await b.commit();

    // Master orang tua (sakti_orang_tua): satu dokumen per No. KK. Nama/HP yang sudah ada tidak ditimpa.
    b = db().batch(); n = 0;
    const tulis = async (ref, data, opsi) => {
      b.set(ref, data, opsi);
      if (++n === 400) { await b.commit(); b = db().batch(); n = 0; }
    };
    for (const [kk, anak] of Object.entries(peta)) {
      await tulis(db().collection("sakti_orang_tua").doc(kk),
        { nokk: kk, anak, anakNis: Object.keys(anak), diperbarui: Date.now() },
        { mergeFields: ["nokk", "anak", "anakNis", "diperbarui"] });
    }
    // Akun orang tua yang sudah ada mengikuti daftar anak terbaru (tidak perlu akun baru).
    const akun = await db().collection("sakti_pengguna").where("role", "==", "wali_murid").get();
    for (const d of akun.docs) {
      const u = d.data(), anak = peta[u.nokk];
      if (!anak) continue;
      const nis = Object.keys(anak);
      if ([...(u.anakNis || [])].sort().join() === [...nis].sort().join()) continue;
      await tulis(d.ref, { anakNis: nis, anak: nis.map((x) => ({ nis: x, nama: anak[x], kelas: "", jk: "" })) }, { merge: true });
    }
    if (n) await b.commit();
    return total + " dokumen KK dibuat dari " + list.length + " siswa" +
      (tanpaKK ? " (" + tanpaKK + " siswa dilewati: No KK kosong atau bukan 16 digit)" : "");
  }

  window.KKIndeks = { kkDari, sinkronKK, isiUlangIndeksKK };
})();