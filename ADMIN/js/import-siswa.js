/* =====================================================
   IMPOR EXCEL/CSV + UNDUH TEMPLAT — Data Siswa (SAGU)
   Koleksi "sagu_siswa", field: nis, nama, kelas, jk, agama, nokk, hp.
   Kolom templat: NIS/NISN, Nama lengkap, Kelas, L/P, Agama, No KK, No Hp.
   - NIS yang sudah ada  -> datanya diperbarui (merge)
   - NIS yang belum ada  -> dokumen baru dengan ID = NIS
   - Indeks No. KK (koleksi "kk") disinkronkan dalam batch yang sama,
     hanya untuk siswa yang nokk/nis/namanya berubah.
   Pemakaian: Page({...}); ImportSiswa()
   Bergantung pada: ADMIN/js/kk-indeks.js (KKIndeks), import-umum.js (ImpUmum)

   Optimasi Firestore:
   - Koleksi dibaca SATU kali per impor (perlu untuk mencocokkan NIS
     dan menyeragamkan penulisan kelas). Sengaja tidak di-cache antar
     impor: data siswa bisa diubah dari halaman Data Siswa, dan peta
     NIS yang usang dapat membuat dokumen ganda.
   - Siswa yang isinya sudah sama dengan berkas TIDAK ditulis.
   - Siswa yang berubah hanya menulis field yang berubah.
   - Indeks KK hanya ditulis bila nokk/nis/nama berubah.
   - sinkronKelas() hanya dipanggil bila ada nama kelas BARU
     (belum dipakai siswa mana pun), bukan pada setiap impor.
   - Halaman dimuat ulang hanya bila ada data yang benar-benar ditulis.
===================================================== */

function ImportSiswa() {
  "use strict";
  // Hentikan observer impor dari halaman lain dan buang toolbar yang bukan milik siswa.
  if (window.__imporObs) { window.__imporObs.disconnect(); window.__imporObs = null; }
  const lama = document.getElementById("impor-bar");
  if (lama && lama.dataset.jenis === "siswa") return;
  if (lama) lama.remove();

  const KOLEKSI = "sagu_siswa";
  const SHEET = "Data Siswa";
  const NAMA_TEMPLAT = "Template_Data_Siswa.xlsx";
  // Samakan nama folder dengan folder aslinya (template atau templat).
  const URL_TEMPLAT = ROOT + "assets/template/" + NAMA_TEMPLAT;
  const AGAMA = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"];
  const WAJIB_KK = true;   // true: No KK wajib 16 digit (dipakai orang tua untuk mendaftar)
  // (gaya impor ada di ADMIN/css/data-master.css)

  const $ = (id) => document.getElementById(id);
  const rapikan = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const normKepala = (s) => rapikan(s).toLowerCase().replace(/\s*\/\s*/g, "/");
  const db = () => firebase.firestore();
  // Helper bersama ada di ADMIN/js/import-umum.js (dulu disalin ke tiga berkas).
  const { toast, konfirmasi, pastikanXlsx, parseCsv, normHp } = ImpUmum;
  const bacaTabel = (berkas) => ImpUmum.bacaTabel(berkas, SHEET);
  const barisKeObjek = (tabel) => ImpUmum.barisKeObjek(tabel, ALIAS, URUTAN, normKepala, ['nis', 'nama']);


  const ALIAS = {
    nis: ["nis/nisn", "nis", "nisn", "no induk"],
    nama: ["nama lengkap", "nama", "nama siswa"],
    kelas: ["kelas", "rombel"],
    jk: ["l/p", "jk", "gender", "jenis kelamin", "kelamin"],
    agama: ["agama"],
    nokk: ["no kk", "no. kk", "nomor kk", "no kartu keluarga", "nomor kartu keluarga", "kartu keluarga", "kk"],
    hp: ["no hp", "no. hp", "no. orang tua", "no orang tua", "no. hp orang tua", "hp orang tua", "hp", "no. wa", "no wa", "telepon"]
  };
  const URUTAN = ["nis", "nama", "kelas", "jk", "agama", "nokk", "hp"];

  /* ---------- UI kecil ---------- */


  /* ---------- Pustaka Excel ---------- */

  /* ---------- CSV ---------- */



  /* ---------- Normalisasi ---------- */
  const kunciKelas = (k) => rapikan(k).toUpperCase().replace(/[.\-_\s]+/g, "");

  function normJk(v) {
    const s = rapikan(v).toLowerCase();
    if (["l", "lk", "laki", "laki-laki", "laki laki", "pria", "male", "m"].includes(s)) return "L";
    if (["p", "pr", "perempuan", "wanita", "female", "f"].includes(s)) return "P";
    return "";
  }

  function normAgama(v) {
    const s = rapikan(v).toLowerCase();
    const peta = {
      islam: "Islam", kristen: "Kristen", protestan: "Kristen", "kristen protestan": "Kristen",
      katolik: "Katolik", katholik: "Katolik", "kristen katolik": "Katolik", hindu: "Hindu",
      buddha: "Buddha", budha: "Buddha", konghucu: "Konghucu", khonghucu: "Konghucu", "kong hu cu": "Konghucu"
    };
    return peta[s] || "";
  }

  // No KK: hanya angka. Spasi, tanda petik awal, dan tanda baca dibuang.
  // Excel sering mengubah 16 digit menjadi notasi ilmiah (mis. 7,40E+15); itu tidak bisa dipulihkan.
  function normKk(v) {
    return rapikan(v).replace(/^'/, "").replace(/[\s.\-]/g, "");
  }


  // petaKelas: kunci kelas -> penulisan kelas yang sudah dipakai di data siswa
  function olahBaris(m, petaKelas) {
    const nis = rapikan(m.nis).replace(/\s/g, "").replace(/^'/, "");
    const nama = rapikan(m.nama);
    const kelasMentah = rapikan(m.kelas);
    const jk = normJk(m.jk);
    const hp = normHp(m.hp);
    const agama = normAgama(m.agama);
    const nokk = normKk(m.nokk);

    if (!/^\d{4,20}$/.test(nis)) return { galat: "NIS/NISN harus angka 4–20 digit." };
    if (nama.length < 2) return { galat: "Nama lengkap wajib diisi." };
    if (!kelasMentah) return { galat: "Kelas wajib diisi." };
    if (!jk) return { galat: "L/P harus L atau P." };
    if (rapikan(m.agama) && !agama) return { galat: "Agama harus salah satu dari: " + AGAMA.join(", ") + "." };
    if (WAJIB_KK && !nokk) return { galat: "No KK wajib diisi (16 digit angka)." };
    if (nokk && !/^\d{16}$/.test(nokk)) return { galat: "No KK harus 16 digit angka (" + nokk + "). Format kolom di Excel sebagai Teks." };
    if (hp && !/^0\d{8,14}$/.test(hp)) return { galat: "No Hp tidak valid (" + hp + ")." };

    const kelas = petaKelas.get(kunciKelas(kelasMentah)) || kelasMentah.toUpperCase();
    const rec = { nis, nama, kelas, jk };
    if (agama) rec.agama = agama;
    if (nokk) rec.nokk = nokk;
    if (hp) rec.hp = hp;
    return { rec };
  }

  /* ---------- Pembanding (untuk melewati penulisan yang tidak perlu) ---------- */
  const samaNilai = (a, b) => String(a ?? "") === String(b ?? "");
  const fieldBerubah = (lama, rec) =>
    Object.keys(rec).filter((k) => !samaNilai(lama[k], rec[k]));

  /* ---------- Impor ---------- */
  async function imporBerkas(berkas) {
    if (!berkas) return;
    let tahap = "membaca berkas";
    try {
      const tabel = await bacaTabel(berkas);
      if (!tabel.length) return toast("Berkas kosong.", "err");

      // Satu kali baca koleksi per impor.
      tahap = "membaca data " + KOLEKSI + " dari Firestore";
      const snap = await db().collection(KOLEKSI).get();
      const petaNis = new Map();     // nis -> { id, d } (data lama untuk perbandingan)
      const petaKelas = new Map();   // kunci kelas -> penulisan yang sudah ada
      snap.docs.forEach((d) => {
        const x = d.data();
        const nis = rapikan(x.nis ?? d.id).replace(/\s/g, "");
        if (nis) petaNis.set(nis, { id: d.id, d: x });
        if (x.kelas) petaKelas.set(kunciKelas(x.kelas), rapikan(x.kelas));
      });

      tahap = "memeriksa isi berkas";
      const sah = new Map(), lewat = [];
      barisKeObjek(tabel).forEach(({ nomor, data }) => {
        const { rec, galat } = olahBaris(data, petaKelas);
        if (galat) lewat.push(`Baris ${nomor}: ${galat}`);
        else sah.set(rec.nis, rec);
      });

      if (!sah.size) {
        console.warn(lewat);
        return toast("Tidak ada baris valid. " + (lewat[0] || ""), "err");
      }

      // Tentukan apa yang benar-benar perlu ditulis.
      const tulis = [];   // { id, data, lama, baru } (lama/baru dipakai untuk sinkron indeks KK)
      const rambat = [];  // siswa yang nama/kelasnya berubah => catatan terkait ikut disinkronkan setelah tersimpan
      let baru = 0, diperbarui = 0, tetap = 0, kelasBaru = false;

      sah.forEach((rec) => {
        const ada = petaNis.get(rec.nis);

        if (!ada) {
          tulis.push({ id: rec.nis, data: rec, lama: null, baru: rec });
          baru++;
          if (!petaKelas.has(kunciKelas(rec.kelas))) kelasBaru = true;
          return;
        }

        const beda = fieldBerubah(ada.d, rec);

        if (!beda.length) { tetap++; return; }

        const sebagian = {};
        beda.forEach((k) => { sebagian[k] = rec[k]; });
        if (sebagian.kelas && rapikan(ada.d.kelas) && rapikan(sebagian.kelas) !== rapikan(ada.d.kelas)) {
          // pindah kelas: kelas lama dicatat sebagai riwayat (catatan lama tidak diubah)
          sebagian.riwayatKelas = [...(Array.isArray(ada.d.riwayatKelas) ? ada.d.riwayatKelas : []),
            { kelas: rapikan(ada.d.kelas), kelasId: Rel.kelasId(ada.d.kelas) || "", ta: TA(), sem: SEM(), sampai: hariIni() }];
        }
        if (sebagian.nama !== undefined || sebagian.kelas !== undefined)
          rambat.push({ nis: rec.nis, baru: { nama: sebagian.nama ?? ada.d.nama, kelas: sebagian.kelas ?? ada.d.kelas }, lama: ada.d });
        tulis.push({ id: ada.id, data: sebagian, lama: { ...ada.d, nis: rec.nis }, baru: { ...ada.d, ...sebagian, nis: rec.nis } });
        diperbarui++;

        if (sebagian.kelas && !petaKelas.has(kunciKelas(sebagian.kelas))) kelasBaru = true;
      });

      if (!tulis.length) {
        console.warn(lewat);
        return toast(
          `Tidak ada perubahan: ${tetap} siswa sudah sesuai berkas.` +
          (lewat.length ? ` ${lewat.length} baris dilewati.` : ""),
          "ok"
        );
      }

      tahap = "menyimpan ke Firestore";

      const ok = await konfirmasi(
        "Impor data siswa",
        `${baru} siswa baru, ${diperbarui} siswa yang sudah ada diperbarui` +
        (tetap ? `, ${tetap} sudah sesuai berkas (tidak ditulis ulang)` : "") +
        (lewat.length ? `.\n${lewat.length} baris tidak valid akan dilewati:` : ".") + "\nLanjutkan?",
        lewat, "Impor"
      );
      if (!ok) return;

      const stamp = firebase.firestore.FieldValue.serverTimestamp();
      // 150 siswa per batch: tiap siswa maksimal 3 operasi (siswa + hapus KK lama + tulis KK baru) < 500.
      for (let i = 0; i < tulis.length; i += 150) {
        const batch = db().batch();
        tulis.slice(i, i + 150).forEach(({ id, data, lama, baru: dataBaru }) => {
          batch.set(db().collection(KOLEKSI).doc(id), { ...data, diperbaruiPada: stamp }, { merge: true });
          KKIndeks.sinkronKK(lama, dataBaru, batch);   // 0 operasi bila nokk/nis/nama tidak berubah
        });
        await batch.commit();
      }

      // Nama/kelas siswa yang berubah: catatan terkait ikut disinkronkan (kelas pada catatan lama tetap).
      let rambatGagal = 0;
      for (const r of rambat) { try { await rambatSiswa(r.nis, r.baru, r.lama); } catch (_) { rambatGagal++; } }
      if (rambatGagal) toast(`${rambatGagal} siswa: sinkronisasi catatan terkait gagal; jalankan Pemeliharaan Data > Periksa & selaraskan relasi.`);

      // Kelas baru dari berkas langsung muncul di Data Kelas.
      // Dilewati bila semua kelas sudah dipakai siswa lain sebelumnya.
      if (kelasBaru) await sinkronKelas().catch(() => {});

      toast(
        `${baru} siswa baru, ${diperbarui} diperbarui` +
        (tetap ? `, ${tetap} tidak berubah` : "") + "." +
        (lewat.length ? ` ${lewat.length} baris dilewati.` : ""),
        "ok"
      );
      setTimeout(() => location.reload(), 1600);
    } catch (e) {
      console.error("Impor siswa:", e);
      const detil = (e && (e.code || e.message)) || String(e);
      toast("Gagal saat " + tahap + ": " + detil, "err");
    } finally {
      const inp = $("imp-berkas");
      if (inp) inp.value = "";
    }
  }

  /* ---------- Templat: berkas di folder assets, cadangan dibuat di browser ---------- */
  async function unduhTemplat() {
    try {
      const res = await fetch(URL_TEMPLAT, { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url; a.download = NAMA_TEMPLAT;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    } catch (e) {
      console.warn("Berkas templat tidak ada, dibuat di browser:", e);
    }
    try {
      const X = await pastikanXlsx();
      const ws = X.utils.aoa_to_sheet([
        ["NIS/NISN", "Nama lengkap", "Kelas", "L/P", "Agama", "No KK", "No Hp"],
        ["1234567890", "Contoh Nama Siswa", "VII A", "L", "Islam", "7404010101010001", "081234567890"]
      ]);
      ws["!cols"] = [{ wch: 18 }, { wch: 30 }, { wch: 10 }, { wch: 6 }, { wch: 12 }, { wch: 20 }, { wch: 18 }];
      // Kolom A (NIS), F (No KK), G (No Hp) dipaksa bertipe teks agar angka panjang tidak rusak.
      ["A2", "F2", "G2"].forEach((c) => { ws[c].t = "s"; ws[c].z = "@"; });
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, SHEET);
      X.writeFile(wb, NAMA_TEMPLAT);
    } catch (e) {
      toast("Templat tidak dapat diunduh.", "err");
    }
  }

  /* ---------- Toolbar di atas konten halaman ---------- */
  const bar = document.createElement("div");
  bar.id = "impor-bar";
  bar.dataset.jenis = "siswa";
  bar.innerHTML =
    '<span class="info">Impor menambah siswa baru dan memperbarui siswa yang NIS-nya sudah ada. Kolom: NIS/NISN, Nama lengkap, Kelas, L/P, Agama, No KK (wajib, 16 digit), No Hp.</span>' +
    '<button type="button" class="btn2" id="imp-templat">Unduh templat Excel</button>' +
    '<button type="button" class="btn" id="imp-btn">Impor Excel/CSV</button>' +
    '<input id="imp-berkas" type="file" hidden accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">';
  bar.querySelector("#imp-templat").onclick = unduhTemplat;
  bar.querySelector("#imp-btn").onclick = () => $("imp-berkas").click();
  bar.querySelector("#imp-berkas").onchange = (e) => imporBerkas(e.target.files[0]);

  // Toolbar hanya dipasang selama judul halaman masih "Data Siswa" (logika pemasangan bersama: ImpUmum.pasangBar).
  ImpUmum.pasangBar(bar, "Data Siswa");
}