/* =====================================================
   CACHE TERPUSAT (Memo) — satu-satunya mesin cache untuk semua peran
   Menggantikan 6 salinan cache terpisah yang dulu tersebar:
   AdmCache/DMC/KMC/LPC (ADMIN), FC (monitoring & pengaturan), GP_CACHE/GN_CACHE/GK_CACHE (GURU).

   Cara kerja
   - Memori + sessionStorage (per tab, hilang saat tab ditutup). Data sensitif (sandi awal guru,
     akun, pesan, surat) HANYA di memori.
   - Setiap entri punya masa berlaku (TTL) dan "ketergantungan" pada koleksi Firestore.
   - Setiap PENULISAN ke koleksi (set/update/delete/add/batch) otomatis menaikkan versi koleksi itu
     (lihat kait di firebase-config.js) sehingga semua cache turunannya dianggap kedaluwarsa.
     Pemanggil tidak perlu lagi membuang cache secara manual (tetap boleh: buang()).
   - Permintaan yang sama dan sedang berjalan digabung menjadi satu (anti-baca-ganda).
   - Pembaruan browser (F5) dan keluar akun menghapus cache sessionStorage => data selalu segar.

   API
   - Memo.ambilTTL(kunci, ttl, pemuat, paksa?, {deps?,persist?})  -> data (nilai asli yang disimpan)
   - Memo.ambil(nama, paksa?, pemuat?)  gaya lama AdmCache: tanpa pemuat = DB.list(nama) (sudah ter-cache)
   - Memo.lihat(nama) / isi(nama,data) / sahkan(nama) / ubah(nama,fn) / buang(nama?)
   - Memo.get/set/patch/del/clear  gaya lama FC
   - Memo.tandai(koleksi)  dipanggil otomatis oleh kait penulisan
   - Memo.bersihkan()  hapus semuanya (dipakai saat keluar akun)
===================================================== */
const Memo = (() => {
  const M = new Map();            // kunci-penuh -> entri {v,t,ttl,deps,vs,p,persist}
  const VER = {};                 // koleksi -> penghitung versi (naik tiap ada penulisan)
  const PRE = 'sc2:', IDX = PRE + 'idx';
  const TTL_DEF = 5 * 60e3, BATAS_ITEM = 700e3, BATAS_TOTAL = 3.2e6;
  // Koleksi yang tidak pernah disalin ke sessionStorage (berisi data sensitif / pribadi).
  const TAK_SIMPAN = new Set(['guru', 'users', 'surat', 'pesan', 'pendaftaran', 'rapor']);
  const stat = { hit: 0, muat: 0, tulis: 0 };

  const SS = {
    get: k => { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); return true; } catch (_) { return false; } },
    del: k => { try { sessionStorage.removeItem(k); } catch (_) {} },
    kunci: () => { try { return Object.keys(sessionStorage); } catch (_) { return []; } }
  };
  const uid = () => {
    try { return (typeof ME !== 'undefined' && ME && ME.uid) || (typeof auth !== 'undefined' && auth.currentUser && auth.currentUser.uid) || 'anon'; }
    catch (_) { return 'anon'; }
  };

  /* ---------- Ketergantungan entri pada koleksi ---------- */
  const DEP_KHUSUS = { km: ['kelas', 'mapel', 'siswa'], infoMapel: ['mapel', 'kktp'], ttd: ['sekolah'], 'ortu:akun': ['users'], 'ortu:pend': ['pendaftaran'], 'guru:daftar': ['guru'], 'siswa:all': ['siswa'] };
  function depsDari(key) {
    const k = String(key);
    if (DEP_KHUSUS[k]) return DEP_KHUSUS[k];
    if (k.startsWith('list|')) return [k.split('|')[1]];
    if (k.startsWith('d:')) return [k.slice(2).split('/')[0]];                 // dokumen tunggal d:koleksi/id
    if (k.startsWith('opts:')) {
      const o = k.slice(5).replace('@', '');
      return o == 'kelas' ? ['kelas', 'siswa'] : o == 'guru' ? ['users'] : o == 'binaan' ? [] : [o];
    }
    return [k.split(/[:|]/)[0]];
  }
  const esKoleksi = n => /^[a-z_]+$/.test(String(n));

  const basi = e => e.deps.some((d, i) => (VER[d] || 0) !== e.vs[i]);
  const segar = (e, ttl) => !!e && e.v !== undefined && !basi(e) && Date.now() - e.t < (ttl || e.ttl || TTL_DEF);
  const snap = deps => deps.map(d => VER[d] || 0);

  /* ---------- sessionStorage (dengan indeks agar bisa dibuang per koleksi) ---------- */
  const bacaIdx = () => { try { return JSON.parse(SS.get(IDX)) || {}; } catch (_) { return {}; } };
  const tulisIdx = x => SS.set(IDX, JSON.stringify(x));
  function simpan(kp, e) {
    if (!e.persist) return;
    let s;
    try { s = JSON.stringify({ v: e.v, t: e.t, ttl: e.ttl, deps: e.deps }); } catch (_) { return; }
    const idx = bacaIdx();
    if (s.length > BATAS_ITEM) { SS.del(PRE + kp); delete idx[kp]; tulisIdx(idx); return; }
    idx[kp] = { deps: e.deps, n: s.length, t: e.t };
    let tot = Object.values(idx).reduce((a, x) => a + x.n, 0);
    if (tot > BATAS_TOTAL) {                                  // kuota: buang yang paling lama
      for (const [k, x] of Object.entries(idx).filter(([k]) => k !== kp).sort((a, b) => a[1].t - b[1].t)) {
        if (tot <= BATAS_TOTAL) break;
        SS.del(PRE + k); delete idx[k]; tot -= x.n;
      }
    }
    if (!SS.set(PRE + kp, s)) delete idx[kp];                  // penuh: cukup di memori
    tulisIdx(idx);
  }
  function pulihkan(kp) {
    const raw = SS.get(PRE + kp);
    if (!raw) return null;
    try {
      const o = JSON.parse(raw), e = { v: o.v, t: o.t, ttl: o.ttl, deps: o.deps, vs: snap(o.deps), persist: true };
      M.set(kp, e);
      return e;
    } catch (_) { SS.del(PRE + kp); return null; }
  }
  function hapusSesi(f) {                                      // f(kunci, info) -> true bila dibuang
    const idx = bacaIdx();
    let ubah = false;
    for (const [k, x] of Object.entries(idx)) if (!f || f(k, x)) { SS.del(PRE + k); delete idx[k]; ubah = true; }
    if (ubah) tulisIdx(idx);
  }

  /* ---------- Inti: ambil dengan TTL ---------- */
  function ambilTTL(key, ttl, pemuat, paksa = false, opt = {}) {
    const kp = uid() + '|' + key, deps = opt.deps || depsDari(key);
    const persist = opt.persist !== false && !deps.some(d => TAK_SIMPAN.has(d));
    let e = M.get(kp);
    if (!paksa) {
      if (e && e.p) return e.p;                                   // sedang dimuat: pakai permintaan yang sama
      if (!e && persist) e = pulihkan(kp);
      if (segar(e, ttl)) { stat.hit++; return Promise.resolve(e.v); }
    }
    const lama = e && e.v !== undefined ? e : null, vs0 = snap(deps);
    const ent = { p: null, deps, vs: vs0, t: 0, ttl: ttl || TTL_DEF, persist };
    ent.p = Promise.resolve().then(pemuat).then(v => {
      stat.muat++;
      if (M.get(kp) === ent) {                                    // bila ada penulisan saat memuat, vs0 sudah usang => otomatis basi
        const baru = { kp, v, t: Date.now(), ttl: ttl || TTL_DEF, deps, vs: vs0, persist };
        M.set(kp, baru);
        if (!basi(baru)) simpan(kp, baru);
      }
      return v;
    }, er => { if (M.get(kp) === ent) lama ? M.set(kp, lama) : M.delete(kp); throw er; });
    M.set(kp, ent);
    return ent.p;
  }

  /* ---------- Penelusuran entri dari nama gaya lama ---------- */
  const kList = nama => (typeof DB !== 'undefined' && DB.kunci) ? DB.kunci(nama, {}) : null;
  function cariEntri(nama) {
    const u = uid() + '|';
    let kp = u + nama, e = M.get(kp);
    if ((!e || e.v === undefined) && esKoleksi(nama)) { const kl = kList(nama); if (kl) { kp = u + kl; e = M.get(kp); } }
    return e && e.v !== undefined ? { kp, e } : null;
  }

  const api = {
    stat,
    ambilTTL,

    // Gaya lama AdmCache. Tanpa pemuat: koleksi dibaca lewat DB.list (sudah ter-cache pusat).
    ambil(nama, paksa = false, pemuat) {
      if (!pemuat && esKoleksi(nama)) return DB.list(nama, { paksa, raw: true });
      return ambilTTL(nama, nama == 'rapor' ? 2 * 60e3 : TTL_DEF, pemuat || (() => DB.list(nama)), paksa);
    },
    lihat(nama) { const c = cariEntri(nama); return c ? c.e.v : null; },
    isi(nama, data) {
      const c = cariEntri(nama), u = uid() + '|';
      const kp = c ? c.kp : u + (esKoleksi(nama) && kList(nama) ? kList(nama) : nama);
      const deps = c ? c.e.deps : depsDari(kp.slice(u.length));
      const e = { kp, v: data, t: Date.now(), ttl: c ? c.e.ttl : TTL_DEF, deps, vs: snap(deps), persist: !deps.some(d => TAK_SIMPAN.has(d)) };
      M.set(kp, e); simpan(kp, e);
    },
    // Tandai entri sebagai sinkron dengan server (dipakai setelah menambal cache secara lokal).
    sahkan(nama) { const c = cariEntri(nama); if (c) { c.e.vs = snap(c.e.deps); simpan(c.kp, c.e); } },
    // Ubah isi cache secara lokal; masa berlaku asli dipertahankan (gaya lama GP/GN/GK_CACHE.ubah).
    ubah(nama, fn) {
      const c = cariEntri(nama);
      if (!c) return;
      c.e.v = fn(c.e.v); c.e.vs = snap(c.e.deps); simpan(c.kp, c.e);
    },
    buang(nama) {
      if (!nama) { M.clear(); hapusSesi(); return; }
      const hapusKp = [];
      M.forEach((e, kp) => {
        const k = kp.slice(kp.indexOf('|') + 1);
        if (k === nama || k.startsWith(nama + ':') || (e.deps && e.deps.includes(nama))) hapusKp.push(kp);
      });
      hapusKp.forEach(kp => M.delete(kp));
      hapusSesi((k, x) => k.slice(k.indexOf('|') + 1) === nama || (x.deps || []).includes(nama));
    },

    // Dipanggil oleh kait penulisan: semua entri yang bergantung pada koleksi menjadi kedaluwarsa.
    tandai(col) { VER[col] = (VER[col] || 0) + 1; stat.tulis++; hapusSesi((k, x) => (x.deps || []).includes(col)); },
    // Entri daftar (DB.list) koleksi tertentu yang saat ini masih sinkron (dipakai penambalan setelah tulis).
    daftarSegar(col) {
      const out = [], pre = 'list|' + col + '|';
      M.forEach((e, kp) => { if (kp.slice(kp.indexOf('|') + 1).startsWith(pre) && segar(e)) out.push(e); });
      return out;
    },
    // Terapkan penambalan setelah penulisan: hanya entri yang sinkron SEBELUM penulisan yang disahkan ulang.
    tambal(entri, fn) { entri.forEach(e => { if (Array.isArray(e.v)) { fn(e.v, e); e.vs = snap(e.deps); if (e.kp) simpan(e.kp, e); } }); },
    // Entri (objek asli) untuk kunci penuh DB.kunci(); null bila belum ada.
    entri(key) { const e = M.get(uid() + '|' + key); return e && e.v !== undefined ? e : null; },
    cariBaris(col, id) {
      for (const e of api.daftarSegar(col)) { const r = e.v.find(x => x.id === id); if (r) return r; }
      return null;
    },

    // Gaya lama FC (memori saja).
    get(k, fn, ttl = 10 * 60e3) { return ambilTTL(k, ttl, fn, false, { persist: false }); },
    set(k, v, ttl = 10 * 60e3) { const deps = depsDari(k); M.set(uid() + '|' + k, { kp: uid() + '|' + k, v, t: Date.now(), ttl, deps, vs: snap(deps), persist: false }); },
    // Pemanggil baru saja menulis o ke dokumen itu: cache ikut diperbarui dan dianggap sinkron (0 read berikutnya).
    patch(k, o) { const e = M.get(uid() + '|' + k); if (e && !e.p && e.v && typeof e.v == 'object' && !Array.isArray(e.v)) { e.v = { ...e.v, ...o }; e.vs = snap(e.deps); } },
    del(k) { M.delete(uid() + '|' + k); },
    clear() { M.clear(); },

    bersihkan() { M.clear(); hapusSesi(); SS.kunci().filter(k => k.startsWith(PRE)).forEach(SS.del); }
  };

  // Muat ulang manual (F5) = minta data segar: buang salinan sessionStorage.
  try { const n = performance.getEntriesByType('navigation')[0]; if (n && n.type === 'reload') api.bersihkan(); } catch (_) {}
  return api;
})();
// Nama lama tetap bekerja (semua memakai satu objek yang sama).
window.AdmCache = window.FC = Memo;
