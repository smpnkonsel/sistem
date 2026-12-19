/* =====================================================
   IMPOR EXCEL/CSV + UNDUH TEMPLAT: Data Mapel (SAKTI)
   Koleksi "sagu_mapel", field: kategori, nama, jam.
   Kolom templat: Jenis, Nama, Jam per minggu.
   - Mapel yang sudah ada (jenis + nama sama) -> diperbarui (merge) HANYA bila jam berubah
   - Mapel yang belum ada                     -> dokumen baru
   - Mapel yang isinya sama dengan di Firestore -> dilewati (tidak ditulis)
   Pemakaian: Page({...}).then(()=>ImportMapel())

   OPTIMASI FIRESTORE:
   - Satu kali baca koleksi saat impor (dibutuhkan untuk mencegah duplikat). Dibaca SEGAR
     (bukan dari cache lama) demi akurasi, lalu hasilnya diisikan ke cache bersama Memo
     (kunci 'mapel') agar halaman lain tidak perlu membaca ulang.
   - Penulisan hanya untuk mapel baru atau yang jamnya berubah (hemat writes).
   - Tidak ada listener Firestore (tidak ada onSnapshot).
===================================================== */

function ImportMapel() {
  "use strict";
  if (window.__imporObs) { window.__imporObs.disconnect(); window.__imporObs = null; }
  const lama = document.getElementById("impor-bar");
  if (lama && lama.dataset.jenis === "mapel") return;
  if (lama) lama.remove();

  const KOLEKSI = "sagu_mapel";
  const SHEET = "Data Mapel";
  const NAMA_TEMPLAT = "Template_Data_Mapel.xlsx";
  const URL_TEMPLAT = ROOT + "assets/template/" + NAMA_TEMPLAT;
  const JENIS = ["Mata Pelajaran", "Kokurikuler", "Ekstrakurikuler"];

  const $ = (id) => document.getElementById(id);
  const rapikan = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const normKepala = (s) => rapikan(s).toLowerCase();
  const db = () => firebase.firestore();
  // Helper bersama ada di ADMIN/js/import-umum.js (dulu disalin ke tiga berkas).
  const { toast, konfirmasi, pastikanXlsx, parseCsv, normHp } = ImpUmum;
  const bacaTabel = (berkas) => ImpUmum.bacaTabel(berkas, SHEET);
  const barisKeObjek = (tabel) => ImpUmum.barisKeObjek(tabel, ALIAS, URUTAN, normKepala, ['nama']);

  const kunci = (jenis, nama) => jenis + "|" + rapikan(nama).toLowerCase();

  const ALIAS = {
    kategori: ["jenis", "kategori", "jenis mapel"],
    nama: ["nama", "nama mapel", "mata pelajaran", "mapel"],
    jam: ["jam per minggu", "jam", "jp", "jam pelajaran"]
  };
  const URUTAN = ["kategori", "nama", "jam"];

  /* ---------- Pembacaan koleksi (satu pintu) ----------
     Selalu membaca segar dari server agar pencocokan data yang sudah ada akurat,
     lalu mengisi cache bersama (bila ada) supaya halaman lain bisa memakainya. */
  const bacaMapel = () => {
    return Memo.ambil("mapel", true);   // DB.list (paksa): hasil sama dengan pembacaan mentah, dan satu cache dengan halaman lain
  };

  /* ---------- UI kecil ---------- */


  /* ---------- Pustaka Excel ---------- */

  /* ---------- CSV ---------- */



  /* ---------- Normalisasi ---------- */
  function normJenis(v) {
    const s = rapikan(v).toLowerCase();
    if (!s) return "Mata Pelajaran";
    const peta = {
      "mata pelajaran": "Mata Pelajaran", mapel: "Mata Pelajaran", intrakurikuler: "Mata Pelajaran",
      kokurikuler: "Kokurikuler", "ko-kurikuler": "Kokurikuler",
      ekstrakurikuler: "Ekstrakurikuler", ekstra: "Ekstrakurikuler", ekskul: "Ekstrakurikuler", "ekstra kurikuler": "Ekstrakurikuler"
    };
    return peta[s] || "";
  }

  function olahBaris(m) {
    const nama = rapikan(m.nama);
    const kategori = normJenis(m.kategori);
    const jamMentah = rapikan(m.jam).replace(",", ".");
    if (nama.length < 2) return { galat: "Nama mapel wajib diisi." };
    if (!kategori) return { galat: "Jenis harus salah satu dari: " + JENIS.join(", ") + "." };
    let jam = null;
    if (jamMentah !== "") {
      jam = Number(jamMentah);
      if (!isFinite(jam) || jam < 0 || jam > 99) return { galat: "Jam per minggu harus angka 0-99 (" + jamMentah + ")." };
    }
    const rec = { kategori, nama };
    if (jam !== null) rec.jam = jam;
    return { rec };
  }

  /* ---------- Impor ---------- */
  async function imporBerkas(berkas) {
    if (!berkas) return;
    let tahap = "membaca berkas";
    try {
      const tabel = await bacaTabel(berkas);
      if (!tabel.length) return toast("Berkas kosong.", "err");

      tahap = "membaca data " + KOLEKSI + " dari Firestore";
      const ada = await bacaMapel(); // satu kali baca segar (juga mengisi cache bersama)
      const petaAda = new Map(); // kunci jenis|nama -> {id, jam, kategori}
      ada.forEach((x) => {
        if (!x.nama) return;
        petaAda.set(kunci(x.kategori || "Mata Pelajaran", x.nama), { id: x.id, jam: x.jam, kategori: x.kategori });
      });

      tahap = "memeriksa isi berkas";
      const sah = new Map(), lewat = [];
      barisKeObjek(tabel).forEach(({ nomor, data }) => {
        const { rec, galat } = olahBaris(data);
        if (galat) lewat.push(`Baris ${nomor}: ${galat}`);
        else sah.set(kunci(rec.kategori, rec.nama), rec);
      });

      if (!sah.size) {
        console.warn(lewat);
        return toast("Tidak ada baris valid. " + (lewat[0] || ""), "err");
      }

      /* pilah: baru / berubah (perlu ditulis) / sama (dilewati, tidak ditulis) */
      const baruL = [], ubahL = [];
      let sama = 0;
      sah.forEach((r, k) => {
        const a = petaAda.get(k);
        if (!a) baruL.push([k, r]);
        else if (!a.kategori || (r.jam !== undefined && Number(a.jam) !== r.jam)) ubahL.push([k, r]);
        else sama++;
      });
      const tulis = [...baruL, ...ubahL];

      if (!tulis.length) {
        return toast(`Tidak ada perubahan: ${sama} mapel sudah sama dengan data di Firestore.` +
          (lewat.length ? ` ${lewat.length} baris dilewati.` : ""), "ok");
      }

      const ok = await konfirmasi(
        "Impor data mapel",
        `${baruL.length} mapel baru, ${ubahL.length} mapel yang sudah ada diperbarui` +
        (sama ? `, ${sama} mapel tidak berubah (dilewati)` : "") +
        (lewat.length ? `.\n${lewat.length} baris tidak valid akan dilewati:` : ".") + "\nLanjutkan?",
        lewat, "Impor"
      );
      if (!ok) return;

      tahap = "menyimpan ke Firestore";
      const stamp = firebase.firestore.FieldValue.serverTimestamp();
      try {
        for (let i = 0; i < tulis.length; i += 450) {
          const batch = db().batch();
          tulis.slice(i, i + 450).forEach(([k, r]) => {
            const a = petaAda.get(k);
            const ref = a ? db().collection(KOLEKSI).doc(a.id) : db().collection(KOLEKSI).doc();
            batch.set(ref, { ...r, diperbaruiPada: stamp }, { merge: true });
          });
          await batch.commit();
        }
      } finally {
        // data mapel berubah (atau status tidak pasti bila gagal): buang cache agar dibaca ulang saat dibutuhkan
        Memo.buang("mapel");
      }

      toast(`${tulis.length} mapel berhasil diimpor.` + (sama ? ` ${sama} tidak berubah.` : "") + (lewat.length ? ` ${lewat.length} baris dilewati.` : ""), "ok");
      setTimeout(() => window.SAKTIRouter?.refresh(), 0);
    } catch (e) {
      console.error("Impor mapel:", e);
      toast("Gagal saat " + tahap + ": " + ((e && (e.code || e.message)) || String(e)), "err");
    } finally {
      const inp = $("imp-berkas");
      if (inp) inp.value = "";
    }
  }

  /* ---------- Templat: berkas di assets/template/, cadangan dibuat di browser ---------- */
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
        ["Jenis", "Nama", "Jam per minggu"],
        ["Mata Pelajaran", "Matematika", 5],
        ["Mata Pelajaran", "Informatika", 2],
        ["Kokurikuler", "Projek Penguatan Profil", 3],
        ["Ekstrakurikuler", "Pramuka", 2]
      ]);
      ws["!cols"] = [{ wch: 20 }, { wch: 36 }, { wch: 16 }];
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, SHEET);
      X.writeFile(wb, NAMA_TEMPLAT);
    } catch (e) {
      toast("Templat tidak dapat diunduh.", "err");
    }
  }

  /* ---------- Toolbar ---------- */
  const bar = document.createElement("div");
  bar.id = "impor-bar";
  bar.dataset.jenis = "mapel";
  bar.innerHTML =
    '<span class="info">Impor menambah mapel baru dan memperbarui mapel yang jenis dan namanya sama. Kolom: Jenis, Nama, Jam per minggu. Jenis kosong dianggap Mata Pelajaran.</span>' +
    '<button type="button" class="btn2" id="imp-templat">Unduh templat Excel</button>' +
    '<button type="button" class="btn" id="imp-btn">Impor Excel/CSV</button>' +
    '<input id="imp-berkas" type="file" hidden accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">';
  bar.querySelector("#imp-templat").onclick = unduhTemplat;
  bar.querySelector("#imp-btn").onclick = () => $("imp-berkas").click();
  bar.querySelector("#imp-berkas").onchange = (e) => imporBerkas(e.target.files[0]);

  // Toolbar hanya dipasang selama judul halaman masih "Data Mapel" (logika pemasangan bersama: ImpUmum.pasangBar).
  ImpUmum.pasangBar(bar, "Data Mapel");
}