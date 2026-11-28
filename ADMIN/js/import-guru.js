/* =====================================================
   IMPOR EXCEL/CSV + UNDUH TEMPLAT — Data Guru
   Kolom berkas: Nama lengkap, NIP, No. HP
   - ID dokumen guru = NIP (dokumen lama dipindah ke ID NIP otomatis).
   - Guru dicocokkan lewat NIP (jika ada), atau lewat Nama.
   - Guru yang belum ada ditambahkan ke data guru.
   - Akun terisi otomatis:
       email = namaguru@smp.belajar.id (tanpa gelar, tanpa spasi)
       sandi = nama depan + 2 angka
   - Akun login dibuat saat tombol "Aktifkan" ditekan di halaman Akun Guru.

   Optimasi Firestore:
   - Koleksi dibaca SATU kali per impor (perlu untuk mencocokkan NIP/nama).
     Sengaja tidak di-cache antar impor: data akun (uid, aktif) bisa
     berubah dari halaman Akun Guru, dan data usang bisa merusak
     pemindahan ID dokumen.
   - Dokumen yang isinya sudah sama dengan berkas TIDAK ditulis.
   - Dokumen yang berubah hanya menulis field yang berubah.
   - Baris ganda dalam satu berkas digabung menjadi satu penulisan.
   - Pemindahan ID (acak -> NIP) hanya dilakukan bila ID memang berbeda.
===================================================== */

function ImportGuru() {
  "use strict";
  if (document.getElementById('impor-bar')) return;
  // (gaya impor ada di ADMIN/css/data-master.css)

  const KOLEKSI = "sagu_guru";          // harus sama dengan DATA_GURU di akun-guru.js
  const DOMAIN = "@smp.belajar.id";     // harus sama dengan DOMAIN di akun-guru.js
  const KOLEKSI_USER = "sagu_users";
  const SHEET = "Data Guru";
  const NAMA_TEMPLAT = "Template_Data_Guru.xlsx";

  const $ = (id) => document.getElementById(id);
  const rapikan = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const normKepala = (s) => rapikan(s).toLowerCase().replace(/\s*\/\s*/g, "/");
  const db = () => firebase.firestore();
  // Helper bersama ada di ADMIN/js/import-umum.js (dulu disalin ke tiga berkas).
  const { toast, konfirmasi, pastikanXlsx, parseCsv, normHp } = ImpUmum;
  const bacaTabel = (berkas) => ImpUmum.bacaTabel(berkas, SHEET);
  const barisKeObjek = (tabel) => ImpUmum.barisKeObjek(tabel, ALIAS, URUTAN, normKepala, ['nama']);

  const bersih = (s) => String(s || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  const tanpaGelar = (n) => String(n || "").split(",")[0].trim();
  const kunciNama = (n) => bersih(tanpaGelar(n));

  const ALIAS = {
    nama: ["nama lengkap", "nama", "nama guru"],
    nip: ["nip", "nip/nuptk", "nuptk", "no induk"],
    hp: ["no. hp", "no hp", "hp", "no. wa", "no wa", "telepon", "no telepon", "nomor hp"]
  };
  const URUTAN = ["nama", "nip", "hp"];

  /* ---------- UI kecil ---------- */


  /* ---------- Pustaka Excel ---------- */

  /* ---------- CSV ---------- */



  /* ---------- Normalisasi ---------- */

  function olahBaris(m) {
    const nama = rapikan(m.nama);
    const nip = rapikan(m.nip).replace(/^'/, "").replace(/\s/g, "");
    const hp = normHp(m.hp);
    if (nama.length < 2 || !kunciNama(nama)) return { galat: "Nama kosong atau tidak valid." };
    if (hp && !/^0\d{8,14}$/.test(hp)) return { galat: "No. HP tidak valid (" + hp + ")." };
    return { nama, nip, hp };
  }

  /* ---------- Akun otomatis ---------- */
  function buatAkun(nama, dipakai) {
    const dasar = kunciNama(nama);
    let username = dasar, n = 2;
    while (dipakai.has(username)) username = dasar + n++;
    dipakai.add(username);
    const depan = bersih(tanpaGelar(nama).split(/\s+/)[0]);
    let sandi = depan + (Math.floor(Math.random() * 90) + 10);
    while (sandi.length < 6) sandi += Math.floor(Math.random() * 10); // minimal Firebase 6 karakter
    return { username, email: username + DOMAIN, sandi };
  }

  /* ---------- Pembanding (untuk melewati penulisan yang tidak perlu) ---------- */
  const samaNilai = (a, b) => String(a ?? "") === String(b ?? "");
  const fieldBerubah = (lama, isi) =>
    Object.keys(isi).filter((k) => !samaNilai(lama[k], isi[k]));

  /* ---------- Impor ---------- */
  const idDari = (nip) => String(nip || "").replace(/[\/\s.#$\[\]]/g, "");

  async function imporBerkas(berkas) {
    if (!berkas) return;
    try {
      const tabel = await bacaTabel(berkas);
      if (!tabel.length) return toast("Berkas kosong.", "err");

      // Satu kali baca koleksi per impor.
      const snap = await db().collection(KOLEKSI).get();
      const perNip = new Map(), perNama = new Map(), perId = new Map(), dipakai = new Set();
      snap.docs.forEach((d) => {
        const x = d.data();
        const item = { ref: d.ref, d: x };
        perId.set(d.id, item);
        const nip = rapikan(x.nip);
        if (nip) perNip.set(nip, item);
        const kn = kunciNama(x.nama);
        if (kn && !perNama.has(kn)) perNama.set(kn, item);
        if (x.username) dipakai.add(String(x.username));
      });

      const lewat = [];
      // Antrian tulis, kunci = path dokumen: baris ganda digabung,
      // sehingga satu dokumen paling banyak ditulis sekali per impor.
      const antrian = new Map();   // path -> { ref, data, hapus?, uid? }
      const masuk = (ref, data, ekstra = {}) => {
        const lama = antrian.get(ref.path);
        antrian.set(ref.path, {
          ref,
          data: { ...(lama ? lama.data : {}), ...data },
          hapus: (lama && lama.hapus) || ekstra.hapus,
          uid: (lama && lama.uid) || ekstra.uid
        });
      };
      let baru = 0, ubah = 0, pindah = 0, tetap = 0;

      barisKeObjek(tabel).forEach(({ nomor, data }) => {
        const { nama, nip, hp, galat } = olahBaris(data);
        if (galat) return lewat.push(`Baris ${nomor}: ${galat}`);

        const idNip = idDari(nip);
        // cocokkan: NIP dulu; kalau berkas tanpa NIP, cocokkan lewat nama
        const ada = idNip ? (perNip.get(nip) || perId.get(idNip)) : perNama.get(kunciNama(nama));
        const isi = { nama };
        if (nip) isi.nip = nip;
        if (hp) isi.hp = hp;

        if (ada) {
          if (!ada.d.email) Object.assign(isi, buatAkun(nama, dipakai));

          const idTujuan = idNip || ada.ref.id;
          const semua = { ...ada.d, ...isi };

          if (idTujuan !== ada.ref.id) {
            // dokumen lama (ID acak) dipindah ke ID = NIP
            const refBaru = db().collection(KOLEKSI).doc(idTujuan);
            masuk(refBaru, semua, { hapus: ada.ref, uid: ada.d.uid });
            ada.ref = refBaru; pindah++; ubah++;
          } else {
            // Hanya tulis bila ada field yang benar-benar berubah,
            // dan hanya field yang berubah.
            const beda = fieldBerubah(ada.d, isi);
            if (!beda.length) {
              tetap++;
            } else {
              const sebagian = {};
              beda.forEach((k) => { sebagian[k] = isi[k]; });
              masuk(ada.ref, sebagian);
              ubah++;
            }
          }

          ada.d = semua;
          if (idNip) { perNip.set(nip, ada); perId.set(idNip, ada); }
          const kn = kunciNama(nama);
          if (kn && !perNama.has(kn)) perNama.set(kn, ada);
        } else {
          const akun = buatAkun(nama, dipakai);
          const ref = idNip ? db().collection(KOLEKSI).doc(idNip) : db().collection(KOLEKSI).doc();
          const d = { ...isi, ...akun, aktif: false };
          const item = { ref, d };
          if (idNip) { perNip.set(nip, item); perId.set(idNip, item); }
          const kn = kunciNama(nama);
          if (kn && !perNama.has(kn)) perNama.set(kn, item);
          masuk(ref, d);
          baru++;
        }
      });

      if (!antrian.size) {
        console.warn(lewat);
        if (tetap) {
          return toast(
            `Tidak ada perubahan: ${tetap} guru sudah sesuai berkas.` +
            (lewat.length ? ` ${lewat.length} baris dilewati.` : ""),
            "ok"
          );
        }
        return toast("Tidak ada baris yang bisa diimpor. " + (lewat[0] || ""), "err");
      }

      const ok = await konfirmasi(
        "Impor data guru",
        `Tambah ${baru} guru baru dan perbarui ${ubah} guru.` +
        (tetap ? `\n${tetap} guru sudah sesuai berkas (tidak ditulis ulang).` : "") +
        `\nID dokumen = NIP.` + (pindah ? ` ${pindah} dokumen lama dipindah ke ID NIP.` : "") + `\n` +
        `Akun terisi otomatis: namaguru${DOMAIN}` +
        (lewat.length ? `\n${lewat.length} baris akan dilewati:` : "") + "\nLanjutkan?",
        lewat, "Impor"
      );
      if (!ok) return;

      const tulis = [...antrian.values()];

      // Batas Firestore 500 operasi per batch; satu entri maksimal 3 operasi.
      for (let i = 0; i < tulis.length; i += 150) {
        const batch = db().batch();
        tulis.slice(i, i + 150).forEach(({ ref, data, hapus, uid }) => {
          batch.set(ref, { ...data, diperbaruiPada: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
          if (hapus) {
            batch.delete(hapus);
            if (uid) batch.set(db().collection(KOLEKSI_USER).doc(uid), { guruDocId: ref.id }, { merge: true });
          }
        });
        await batch.commit();
      }

      toast(
        `${baru} guru baru, ${ubah} diperbarui` +
        (tetap ? `, ${tetap} tidak berubah` : "") + "." +
        (lewat.length ? ` ${lewat.length} baris dilewati.` : ""),
        "ok"
      );
      // Tampilkan data terbaru langsung, tanpa muat ulang halaman
      if (typeof window.muatAkunGuru === "function") await window.muatAkunGuru();
      else setTimeout(() => location.reload(), 1200);
    } catch (e) {
      console.error("Impor guru:", e);
      toast("Gagal: " + (e.code || e.message || "tidak diketahui"), "err");
    } finally {
      const f = $("imp-berkas"); if (f) f.value = "";
    }
  }

  /* ---------- Templat (dibuat di browser) ---------- */
  async function unduhTemplat() {
    try {
      const X = await pastikanXlsx();
      const ws = X.utils.aoa_to_sheet([
        ["Nama lengkap", "NIP", "No. HP"],
        ["Contoh Nama, S.Pd.", "198501012010011001", "081234567890"]
      ]);
      ws["!cols"] = [{ wch: 30 }, { wch: 22 }, { wch: 18 }];
      // NIP & HP sebagai teks supaya angka 0 di depan tidak hilang
      ["B2", "C2"].forEach((a) => { ws[a].t = "s"; ws[a].z = "@"; });
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, SHEET);
      X.writeFile(wb, NAMA_TEMPLAT);
    } catch (e) {
      console.warn("XLSX gagal, unduh CSV:", e);
      const csv = "\uFEFFNama lengkap,NIP,No. HP\r\n\"Contoh Nama, S.Pd.\",198501012010011001,081234567890\r\n";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "Template_Data_Guru.csv";
      document.body.appendChild(a); a.click(); a.remove();
    }
  }

  /* ---------- Toolbar ---------- */
  function buatBar() {
    const bar = document.createElement("div");
    bar.id = "impor-bar";
    bar.innerHTML =
      '<span class="info">Impor Nama, NIP, No. HP. Akun terisi otomatis: namaguru' + DOMAIN + '.</span>' +
      '<button type="button" class="btn2" id="imp-templat">Unduh templat Excel</button>' +
      '<button type="button" class="btn" id="imp-btn">Impor Excel/CSV</button>' +
      '<input id="imp-berkas" type="file" hidden accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">';
    bar.querySelector("#imp-templat").onclick = unduhTemplat;
    bar.querySelector("#imp-btn").onclick = () => $("imp-berkas").click();
    bar.querySelector("#imp-berkas").onchange = (e) => imporBerkas(e.target.files[0]);
    return bar;
  }

  const bar = buatBar();
  const main = $("main");
  function pasang() {
    if (main && main.firstChild && !main.contains(bar)) main.insertBefore(bar, main.firstChild);
  }
  // AkunGuru() merender ulang isi #main; pasang lagi bila toolbar hilang.
  // Pengamat dihentikan bila #main sudah dilepas dari halaman.
  if (main) {
    const pengamat = new MutationObserver(() => {
      if (!document.body.contains(main)) return pengamat.disconnect();
      pasang();
    });
    pengamat.observe(main, { childList: true });
  }
  pasang();
}