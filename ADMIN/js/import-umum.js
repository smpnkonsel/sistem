/* =====================================================
   IMPOR EXCEL/CSV — bagian bersama (Data Guru, Data Siswa, Data Mapel)
   Dulu helper berikut disalin utuh ke tiga berkas impor; sekarang satu tempat:
   notifikasi kecil, kotak konfirmasi, pemuat pustaka Excel (SheetJS), pembaca CSV/XLSX, pemetaan kolom, normalisasi HP.
   Berkas import-guru.js / import-siswa.js / import-mapel.js hanya berisi aturan khusus masing-masing.
===================================================== */
const ImpUmum = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const rapikan = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const SUMBER_XLSX = [ROOT + "assets/js/xlsx.full.min.js", "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"];

  let timer;
  function toast(pesan, jenis = "") {
    if (window.SAKTIUI) { window.SAKTIUI.toast(pesan, jenis !== "error"); return; }
    let el = $("imp-toast");
    if (!el) { el = document.createElement("div"); el.id = "imp-toast"; document.body.appendChild(el); }
    el.textContent = pesan; el.className = jenis; el.style.display = "block";
    clearTimeout(timer); timer = setTimeout(() => (el.style.display = "none"), 4500);
  }

  function konfirmasi(judul, pesan, daftar = [], ya = "Lanjutkan") {
    if (window.SAKTIUI) return window.SAKTIUI.confirm(pesan + (daftar.length ? "\n\n" + daftar.slice(0,50).join("\n") : ""), {judul, ok:ya});
    return new Promise((selesai) => {
      const lat = document.createElement("div"); lat.className = "imp-lat";
      const kot = document.createElement("div"); kot.className = "imp-kot";
      const h = document.createElement("h3"); h.textContent = judul;
      const p = document.createElement("p"); p.textContent = pesan;
      kot.append(h, p);
      if (daftar.length) {
        const ul = document.createElement("ul");
        daftar.slice(0, 50).forEach((t) => { const li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
        kot.appendChild(ul);
      }
      const tb = document.createElement("div"); tb.className = "tb";
      const bTidak = document.createElement("button"); bTidak.type = "button"; bTidak.textContent = "Batal";
      const bYa = document.createElement("button"); bYa.type = "button"; bYa.textContent = ya;
      tb.append(bTidak, bYa); kot.appendChild(tb); lat.appendChild(kot); document.body.appendChild(lat);
      const tutup = (hasil) => { lat.remove(); selesai(hasil); };
      bYa.onclick = () => tutup(true);
      bTidak.onclick = () => tutup(false);
      lat.onclick = (e) => { if (e.target === lat) tutup(false); };
      bTidak.focus();
    });
  }

  /* ---------- Pustaka Excel (dimuat sekali, hanya saat dibutuhkan) ---------- */
  const muatSkrip = (src) => new Promise((ok, gagal) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => { s.remove(); gagal(new Error("Gagal memuat " + src)); };
    document.head.appendChild(s);
  });
  let janji = null;
  function pastikanXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!janji) {
      janji = (async () => {
        for (const src of SUMBER_XLSX) {
          try { await muatSkrip(src); if (window.XLSX) return window.XLSX; } catch (e) { console.warn(e.message); }
        }
        janji = null;
        throw new Error("Pustaka Excel tidak dapat dimuat.");
      })();
    }
    return janji;
  }

  /* ---------- CSV / XLSX -> tabel (larik baris) ---------- */
  function parseCsv(teks) {
    teks = teks.replace(/^\uFEFF/, "");
    const b1 = teks.split(/\r?\n/, 1)[0] || "";
    const pem = (b1.match(/;/g) || []).length > (b1.match(/,/g) || []).length ? ";" : ",";
    const hasil = []; let sel = "", baris = [], kutip = false;
    const tutup = () => { baris.push(sel); sel = ""; if (baris.some((x) => x.trim() !== "")) hasil.push(baris); baris = []; };
    for (let i = 0; i < teks.length; i++) {
      const c = teks[i];
      if (kutip) {
        if (c === '"') { if (teks[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += c;
      } else if (c === '"') kutip = true;
      else if (c === pem) { baris.push(sel); sel = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && teks[i + 1] === "\n") i++; tutup(); }
      else sel += c;
    }
    tutup();
    return hasil;
  }

  async function bacaTabel(berkas, SHEET) {
    if (/\.(xlsx|xls)$/i.test(berkas.name)) {
      const X = await pastikanXlsx();
      const buku = X.read(await berkas.arrayBuffer(), { type: "array" });
      const nama = buku.SheetNames.find((n) => n.trim().toLowerCase() === SHEET.toLowerCase()) || buku.SheetNames[0];
      const baris = X.utils.sheet_to_json(buku.Sheets[nama], { header: 1, raw: false, defval: "" });
      return baris.map((b) => b.map((x) => String(x ?? "").trim())).filter((b) => b.some((x) => x !== ""));
    }
    return parseCsv(await berkas.text());
  }

  /* Pemetaan kolom lewat judul (ALIAS); bila judul wajib tidak ada, dianggap tanpa judul dan dibaca menurut URUTAN. */
  function barisKeObjek(tabel, ALIAS, URUTAN, normKepala, wajib = ["nama"]) {
    const peta = {};
    tabel[0].forEach((sel, i) => {
      const s = normKepala(sel);
      for (const [k, al] of Object.entries(ALIAS)) if (al.includes(s)) peta[k] = i;
    });
    const adaHeader = wajib.every((k) => peta[k] !== undefined);
    const kolom = adaHeader ? peta : Object.fromEntries(URUTAN.map((k, i) => [k, i]));
    return (adaHeader ? tabel.slice(1) : tabel).map((b, i) => ({
      nomor: i + (adaHeader ? 2 : 1),
      data: Object.fromEntries(URUTAN.map((k) => [k, kolom[k] !== undefined ? b[kolom[k]] || "" : ""]))
    }));
  }

  function normHp(v) {
    let s = rapikan(v).replace(/^'/, "").replace(/[\s\-().]/g, "");
    if (s.startsWith("+62")) s = "0" + s.slice(3);
    else if (s.startsWith("62")) s = "0" + s.slice(2);
    else if (/^8\d+$/.test(s)) s = "0" + s;
    return s;
  }

  /* Pasang toolbar impor di awal #main selama judul halaman (h1) = judul; berhenti sendiri bila halaman berganti. */
  function pasangBar(bar, judul) {
    const halamanIni = () => {
      const h = $("main") && $("main").querySelector("h1");
      return !!h && h.textContent.trim() === judul;
    };
    const obs = new MutationObserver(() => pasang());
    function pasang() {
      const main = $("main");
      if (!main || !halamanIni()) { obs.disconnect(); if (window.__imporObs === obs) window.__imporObs = null; return; }
      if (!main.contains(bar)) main.insertBefore(bar, main.firstChild);
    }
    window.__imporObs = obs;
    obs.observe($("main"), { childList: true });
    pasang();
  }

  return { rapikan, pasangBar, toast, konfirmasi, pastikanXlsx, parseCsv, bacaTabel, barisKeObjek, normHp };
})();
