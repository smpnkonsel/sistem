/* =====================================================
   SINKRON — sinkronisasi terpusat Data Master -> seluruh catatan (khusus admin; dimuat di halaman ADMIN)
   Dipanggil otomatis oleh lapisan data (DB.add / DB.update / DB.remove di assets/js/firebase-config.js), sehingga
   berlaku untuk SEMUA halaman yang mengubah master lewat DB, tanpa mengedit satu per satu.

   Identitas tetap          : siswa = NIS (id dokumen) · guru = guruId (uid akun) · kelas = kelasId · mapel = mapelId
   Perubahan NAMA MAPEL     : dirambatkan ke penugasan, jadwal, draf jadwal, presensi, nilai, jurnal, tugas jurnal, materi,
                              TP, evaluasi, remedial, pengayaan, catatan, pelanggaran, dan KKTP (kunci dokumen ikut pindah).
   Perubahan NAMA GURU      : akun (users), penugasan, jadwal, draf, presensi, nilai, jurnal, tugas jurnal, materi, TP, evaluasi,
                              remedial, pengayaan, catatan, pelanggaran, KKTP, piket, dan nama wali pada kelas.
   Perubahan NAMA SISWA     : nama pada seluruh catatan siswa (NIS tetap), binaan, dan akun orang tua.
   PINDAH KELAS SISWA       : kelas pada catatan LAMA TIDAK diubah (snapshot konteks saat dicatat); riwayat kelas disimpan di
                              dokumen siswa (riwayatKelas); kelas aktif di penugasan binaan & akun orang tua diperbarui.
   TIDAK dirambatkan        : rapor yang sudah tersusun (snapshot), isi pesan terkirim (nama pengirim saat itu).
   Kegagalan sebagian       : tugas dicatat di pengaturan/utama.sinkronTertunda sampai selesai; dapat dilanjutkan dari
                              Pemeliharaan Data > "Periksa & selaraskan relasi". Semua langkah idempoten.
   Pencegahan               : nama mapel kembar ditolak; master yang masih dipakai tidak dapat dihapus.
===================================================== */
const Sinkron = (() => {
  const rp = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const KOL_MAPEL = ['penugasan', 'jadwal', 'jadwal_draf', 'presensi', 'nilai', 'jurnal', 'materi', 'tp', 'evaluasi', 'remedial', 'pengayaan', 'catatan', 'pelanggaran'];
  const KOL_GURU = [...KOL_MAPEL, 'kktp', 'piket'];
  const KOL_SISWA = ['presensi', 'nilai', 'catatan', 'pelanggaran', 'remedial', 'pengayaan'];
  const pendek = (ref) => ref.parent.id.replace(/^(sagu_|sakti_)/, '') + '/' + ref.id;

  /* ---------- pembantu: kumpulkan dokumen (gabungan beberapa kriteria, tanpa ganda) & tulis aman ---------- */
  async function kumpulkan(kol, kriteria) {
    const m = new Map();
    for (const [f, v] of kriteria) {
      if (v === '' || v == null) continue;
      (await fs.collection(kol).where(f, '==', v).get()).docs.forEach((d) => m.set(d.id, d));
    }
    return [...m.values()];
  }
  // Batch (maks 400, atomik). Bila Rules menolak satu dokumen, batch dicoba per dokumen; yang ditolak dilaporkan.
  async function tulis(daftar) {
    let n = 0; const gagal = [];
    for (let i = 0; i < daftar.length; i += 400) {
      const g = daftar.slice(i, i + 400), b = fs.batch();
      g.forEach((x) => b.update(x.ref, x.data));
      try { await b.commit(); n += g.length; }
      catch (_) {
        for (const x of g) { try { await x.ref.update(x.data); n++; } catch (e) { gagal.push(pendek(x.ref)); } }
      }
    }
    return { n, gagal };
  }
  const gabung = (a, b) => { a.n += b.n; a.gagal.push(...b.gagal); return a; };

  /* ---------- jurnal tugas sinkronisasi (tertunda bila gagal) ---------- */
  const antrian = () => ((AKTIF.ctl && AKTIF.ctl.sinkronTertunda) || []);
  async function simpanAntrian(a) {
    await fs.collection('pengaturan').doc('utama').set({ sinkronTertunda: a }, { merge: true });
    AKTIF.ctl = { ...(AKTIF.ctl || {}), sinkronTertunda: a };
    Memo.patch(kunciDok('pengaturan', 'utama'), { sinkronTertunda: a });
    Memo.patch(kunciDok('pengaturan', 'utama', true), { sinkronTertunda: a });
  }
  const sama = (a, b) => a.jenis === b.jenis && a.id === b.id && a.lama === b.lama && a.baru === b.baru;

  const kerja = {
    async mapel({ id, lama, baru }) {
      await Rel.muat();
      const h = { n: 0, gagal: [] };
      for (const c of KOL_MAPEL) {
        const docs = (await kumpulkan(c, [['mapel', lama], ['mapelId', id]])).filter((d) => d.data().mapel !== baru || d.data().mapelId !== id);
        gabung(h, await tulis(docs.map((d) => ({ ref: d.ref, data: { mapel: baru, mapelId: id } }))));
      }
      // KKTP: kunci dokumen memuat nama mapel ("mapel__tingkat"), jadi dokumen dipindah ke kunci baru.
      // Bila kunci baru sudah ada (diisi setelah penggantian nama), isi yang baru dipertahankan.
      const kd = await kumpulkan('kktp', [['mapel', lama], ['mapelId', id]]);
      if (kd.length) {
        const ada = new Set((await fs.collection('kktp').where('mapel', '==', baru).get()).docs.map((d) => d.id));
        const ops = [];
        for (const d of kd) {
          const x = d.data(), nid = (baru + '__' + x.tingkat).replace(/[\/\s]+/g, '-');
          if (nid === d.id) { ops.push((b) => b.update(d.ref, { mapel: baru, mapelId: id })); continue; }
          if (!ada.has(nid)) ops.push((b) => b.set(fs.collection('kktp').doc(nid), { ...x, mapel: baru, mapelId: id }, { merge: true }));
          ops.push((b) => b.delete(d.ref));
        }
        try { await jalankanBatch(ops); h.n += kd.length; } catch (e) { h.gagal.push('kktp (' + (e.code || e.message) + ')'); }
      }
      try { await syncAkses(); } catch (_) {}            // mapelAkses/pasangan pada akun guru dihitung ulang dari penugasan
      Memo.buang('opts:@mapel');
      return h;
    },
    async guru({ id: uid, lama, baru }) {
      const h = { n: 0, gagal: [] };
      try { await fs.collection('users').doc(uid).update({ nama: baru }); h.n++; } catch (e) { h.gagal.push('users/' + uid); }
      for (const c of KOL_GURU) {
        const docs = (await kumpulkan(c, [['guruId', uid]])).filter((d) => d.data().guru !== baru);
        gabung(h, await tulis(docs.map((d) => ({ ref: d.ref, data: { guru: baru } }))));
      }
      const kl = (await kumpulkan('kelas', [['waliId', uid]])).filter((d) => d.data().wali !== baru);
      gabung(h, await tulis(kl.map((d) => ({ ref: d.ref, data: { wali: baru } }))));
      Memo.buang('opts:@guru');
      return h;
    }
  };

  /* ---------- Antrian profil mandiri: salinan lintas dokumen hanya diproses admin ---------- */
  function badgeProfil(teks, tampil=true) {
    let el=document.getElementById('sakti-sinkron-profil-badge');
    if(!el){el=document.createElement('div');el.id='sakti-sinkron-profil-badge';el.style.cssText='position:fixed;right:16px;top:76px;z-index:9999;padding:8px 12px;border-radius:999px;background:#fff4d6;color:#805400;border:1px solid #f1d48a;box-shadow:0 3px 14px #0002;font:600 12px system-ui;max-width:80vw';document.body.append(el)}
    el.textContent=teks;el.hidden=!tampil;
  }
  async function prosesAntrianProfil() {
    const q=await fs.collection('sinkron').limit(50).get();
    if(q.empty){badgeProfil('',false);return{diproses:0,gagal:[],dibaca:0};}
    badgeProfil(q.size+' perubahan menunggu sinkron');
    let diproses=0;const gagal=[];
    for(const d of q.docs){
      const x=d.data()||{};
      try{
        if(x.jenis==='siswa'){
          await rambatSiswa(String(x.nis||''),{nama:x.nama||'',kelas:x.kelas||''},{nama:x.lamaNama===undefined?x.nama:x.lamaNama});
        }else if(x.jenis==='guru'){
          if(!x.uid)throw Error('UID guru tidak ada.');
          const kl=await fs.collection('kelas').where('waliId','==',x.uid).get();
          for(let i=0;i<kl.docs.length;i+=400){const b=fs.batch();kl.docs.slice(i,i+400).forEach(k=>{if((k.data().wali||'')!==String(x.nama||''))b.update(k.ref,{wali:String(x.nama||'')})});await b.commit();}
        }else throw Error('Jenis antrian tidak dikenal: '+String(x.jenis||'-'));
        await d.ref.delete();diproses++;
      }catch(e){gagal.push(d.id+': '+(e.code||e.message));console.warn('Antrian profil belum selesai:',d.id,e);}
    }
    ['guru','users','opts:@guru','guru:daftar','siswa','kelas','opts:@kelas','opts:kelas','siswa:all'].forEach(k=>{try{Memo.buang(k)}catch(_){}});
    if(gagal.length)badgeProfil(gagal.length+' perubahan menunggu sinkron');else badgeProfil('',false);
    return{diproses,gagal,dibaca:q.size};
  }
  async function bukaAdmin() {
    if(!ADM())return null;
    const p=location.pathname;
    const sasaran=p.endsWith('dashboard-admin.html')||(/\/ADMIN\/data-master\/(siswa|guru|kelas)\.html$/i).test(p);
    if(!sasaran)return null;
    const k='sagu_sinkron_profil_terakhir',sekarang=Date.now();
    let lama=0;try{lama=Number(sessionStorage.getItem(k)||0)}catch(_){}
    if(sekarang-lama<10*60*1000)return null;
    try{sessionStorage.setItem(k,String(sekarang))}catch(_){}
    return prosesAntrianProfil();
  }

  async function jalankan(t) {
    const a = antrian();
    if (!a.some((x) => sama(x, t))) await simpanAntrian([...a, t]);
    let h;
    try { h = await kerja[t.jenis](t); }
    catch (e) { throw Error('Nama tersimpan, tetapi sinkronisasi ke data terkait terhenti (' + (e.code || e.message) + '). Buka Pemeliharaan Data > "Periksa & selaraskan relasi" > Lanjutkan sinkronisasi.'); }
    if (h.gagal.length) throw Error('Nama tersimpan, tetapi ' + h.gagal.length + ' dokumen terkait ditolak Rules (' + h.gagal.slice(0, 3).join(', ') + (h.gagal.length > 3 ? ', ...' : '') + '). Betulkan datanya lalu lanjutkan di Pemeliharaan Data > "Periksa & selaraskan relasi".');
    await simpanAntrian(antrian().filter((x) => !sama(x, t)));
    return h;
  }

  /* ---------- Titik panggil dari DB.add / DB.update / DB.remove ---------- */
  async function sebelumTambah(c, d) {
    if (c === 'mapel') await cegahKembar(null, d.nama);
  }
  async function cegahKembar(idSendiri, nama) {
    const n = Rel.nm(nama);
    if (!n) return;
    const ada = (await DB.list('mapel', { all: true })).find((x) => x.id !== idSendiri && Rel.nm(x.nama) === n);
    if (ada) throw Error('Nama mapel "' + rp(nama) + '" sudah dipakai mapel lain. Gunakan nama yang berbeda.');
  }
  async function sebelumUbah(c, id, asal, d) {
    if (c === 'mapel' && d.nama !== undefined && rp(d.nama) !== rp(asal.nama)) await cegahKembar(id, d.nama);
    if (c === 'siswa' && d.kelas !== undefined && rp(d.kelas) !== rp(asal.kelas) && rp(asal.kelas)) {
      // snapshot riwayat: kelas lama dicatat bersama periode tempat siswa itu berada sampai pindah
      const rk = Array.isArray(asal.riwayatKelas) ? asal.riwayatKelas : [];
      d = { ...d, riwayatKelas: [...rk, { kelas: rp(asal.kelas), kelasId: Rel.kelasId(asal.kelas) || '', ta: TA(), sem: SEM(), sampai: hariIni() }] };
    }
    return d;
  }
  async function setelahUbah(c, id, asal, d) {
    if (c === 'mapel' && d.nama !== undefined && rp(d.nama) !== rp(asal.nama)) {
      const h = await jalankan({ jenis: 'mapel', id, lama: rp(asal.nama), baru: rp(d.nama) });
      toast(h.n + ' catatan terkait ikut menampilkan nama mapel baru');
    }
    if (c === 'guru' && d.nama !== undefined && rp(d.nama) !== rp(asal.nama) && asal.uid) {
      const h = await jalankan({ jenis: 'guru', id: asal.uid, lama: rp(asal.nama), baru: rp(d.nama) });
      toast(h.n + ' data terkait ikut menampilkan nama guru baru');
    }
    if (c === 'siswa' && (rp(d.nama ?? asal.nama) !== rp(asal.nama) || (d.kelas !== undefined && rp(d.kelas) !== rp(asal.kelas)))) {
      const n = await rambatSiswa(String(asal.nis || id), { nama: d.nama ?? asal.nama, kelas: d.kelas ?? asal.kelas }, asal);
      if (n) toast(n + ' catatan terkait ikut diperbarui');
    }
  }

  /* ---------- Pencegahan hapus data yang masih dipakai ---------- */
  async function dipakai(jenis, row) {
    const ada = [];
    const cek = async (kol, f, v) => { if (v === '' || v == null) return; if (!(await fs.collection(kol).where(f, '==', v).limit(1).get()).empty) ada.push(kol); };
    if (jenis === 'mapel') for (const c of [...KOL_MAPEL, 'kktp']) { await cek(c, 'mapel', rp(row.nama)); await cek(c, 'mapelId', row.id); }
    if (jenis === 'guru' && row.uid) { for (const c of KOL_GURU) await cek(c, 'guruId', row.uid); await cek('kelas', 'waliId', row.uid); }
    if (jenis === 'siswa') {
      for (const c of KOL_SISWA) await cek(c, 'nis', String(row.nis || row.id));
      await cek('penugasan', 'nis', String(row.nis || row.id));
      if (!(await fs.collection('users').where('anakNis', 'array-contains', String(row.nis || row.id)).limit(1).get()).empty) ada.push('users (akun orang tua)');
    }
    if (jenis === 'kelas') {
      const nm = rp(row.nama || String(row.id).replace(/_/g, ' '));
      for (const c of [...KOL_MAPEL, 'siswa']) { await cek(c, 'kelas', nm); await cek(c, 'kelasId', row.id); }
    }
    return [...new Set(ada)];
  }
  async function sebelumHapus(c, id, asal) {
    if (!['mapel', 'guru', 'siswa'].includes(c)) return;
    const pakai = await dipakai(c, { ...asal, id });
    if (pakai.length) throw Error('Tidak dapat dihapus: masih dipakai di ' + pakai.join(', ') + '. Data historis (presensi, nilai, jurnal, catatan) tidak boleh hilang. Ubah/pindahkan datanya, bukan menghapus.');
  }

  /* ---------- Pemeriksaan & penyelarasan relasi (Pemeliharaan Data) ---------- */
  const KOL_REL = ['presensi', 'nilai', 'jurnal', 'pelanggaran', 'catatan', 'remedial', 'pengayaan', 'materi', 'tp', 'evaluasi', 'jadwal', 'jadwal_draf', 'penugasan', 'kktp'];
  async function periksa() {
    await Rel.muat();
    const kl = await DB.list('kelas', { all: true, paksa: true }), mp = await DB.list('mapel', { all: true, paksa: true });
    const namaK = new Map(kl.map((x) => [x.id, rp(x.nama || String(x.id).replace(/_/g, ' '))])), namaM = new Map(mp.map((x) => [x.id, rp(x.nama)]));
    const lap = { koleksi: {}, kembarKelas: [], kembarMapel: [], yatimKelas: {}, yatimMapel: {}, perbaikan: [] };
    [...Rel.K].filter(([, v]) => v === '').forEach(([k]) => lap.kembarKelas.push(k));
    [...Rel.M].filter(([, v]) => v === '').forEach(([k]) => lap.kembarMapel.push(k));
    const koleksi = [...KOL_REL, 'siswa'];
    for (const c of koleksi) {
      const q = await fs.collection(c).get(); let tanpaId = 0, selaras = 0;
      for (const d of q.docs) {
        const x = d.data(), upd = {};
        if (typeof x.kelas === 'string' && x.kelas) {
          const id = x.kelasId || Rel.kelasId(x.kelas);
          if (!id) lap.yatimKelas[x.kelas] = (lap.yatimKelas[x.kelas] || 0) + 1;
          else { if (!x.kelasId) { upd.kelasId = id; tanpaId++; } }
        }
        if (c !== 'siswa' && typeof x.mapel === 'string' && x.mapel) {
          const id = x.mapelId || Rel.mapelId(x.mapel);
          if (!id) lap.yatimMapel[x.mapel] = (lap.yatimMapel[x.mapel] || 0) + 1;
          else {
            if (!x.mapelId) { upd.mapelId = id; tanpaId++; }
            // nama pada catatan harus sama dengan master berdasarkan ID (master menang)
            if (x.mapelId && namaM.has(x.mapelId) && rp(x.mapel) !== namaM.get(x.mapelId)) { upd.mapel = namaM.get(x.mapelId); selaras++; }
          }
        }
        if (Object.keys(upd).length) lap.perbaikan.push({ ref: d.ref, data: upd });
      }
      lap.koleksi[c] = { total: q.size, tanpaId, selaras };
    }
    return lap;
  }
  const ringkas = (l) => {
    const b = Object.entries(l.koleksi).map(([c, v]) => c.padEnd(13) + ' total ' + String(v.total).padStart(6) + '  perlu ID ' + String(v.tanpaId).padStart(5) + '  perlu selaras nama ' + v.selaras);
    const y = (o) => Object.entries(o).map(([k, n]) => '   "' + k + '" (' + n + ' dokumen)').join('\n');
    return b.join('\n')
      + (Object.keys(l.yatimKelas).length ? '\n\nKELAS pada catatan yang TIDAK ADA di master (periksa ejaan, tidak diubah otomatis):\n' + y(l.yatimKelas) : '')
      + (Object.keys(l.yatimMapel).length ? '\n\nMAPEL pada catatan yang TIDAK ADA di master (periksa ejaan / mapel yang diganti nama sebelum alat ini ada):\n' + y(l.yatimMapel) : '')
      + (l.kembarKelas.length ? '\n\nNama KELAS kembar di master (ID tidak dibubuhkan): ' + l.kembarKelas.join(', ') : '')
      + (l.kembarMapel.length ? '\n\nNama MAPEL kembar di master (ID tidak dibubuhkan): ' + l.kembarMapel.join(', ') : '');
  };
  async function selaraskan(l) {
    const h = await tulis(l.perbaikan);
    Memo.buang();
    return h;
  }
  async function lanjutkanTertunda() {
    const sisa = []; const h = { n: 0, gagal: [] };
    for (const t of antrian()) {
      try { const r = await kerja[t.jenis](t); gabung(h, r); if (r.gagal.length) sisa.push(t); }
      catch (e) { h.gagal.push(t.jenis + ':' + t.lama + ' (' + (e.code || e.message) + ')'); sisa.push(t); }
    }
    await simpanAntrian(sisa);
    Memo.buang();
    return h;
  }

  return { sebelumTambah, sebelumUbah, setelahUbah, sebelumHapus, dipakai, periksa, ringkas, selaraskan, lanjutkanTertunda, antrian, kerja, jalankan, prosesAntrianProfil, bukaAdmin };
})();
