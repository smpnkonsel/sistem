/* SAKTI — SATU PENGHUBUNG NILAI ONLINE KE PENILAIAN AKADEMIK.
   Sumber tunggal: koleksi Firestore `nilai`, format yang sama dengan Input Nilai.
   Dokumen nilai memakai ID deterministik yang sama dengan input manual:
   sid('n', TA(), SEM(), kelas, mapel, jenis, tp, nis).
   Semua tulis melewati simpanBanyak agar periode, guru, validasi, dan cache konsisten. */
(function (w) {
  'use strict';
  const namaTujuan = v => {
    const [jenis, tp = ''] = String(v || '').split('|');
    return tp || jenis || 'kolom nilai';
  };
  const escO = v => typeof esc === 'function' ? esc(v) : String(v ?? '');
  const opt = (v, label, selected) => `<option value="${escO(v)}"${v === selected ? ' selected' : ''}>${escO(label)}</option>`;

  function opsi(sumber, selected = '') {
    let html = opt('', '— Pilih kolom nilai —', selected);
    if (sumber === 'tugas') {
      for (let lm = 1; lm <= 20; lm++) {
        html += `<optgroup label="LM ${lm}">`;
        for (let tg = 1; tg <= 10; tg++) {
          const v = `Formatif|LM ${lm} - TG ${tg}`;
          html += opt(v, `LM ${lm} - TG ${tg}`, selected);
        }
        html += '</optgroup>';
      }
    } else if (sumber === 'ujian') {
      for (let uh = 1; uh <= 20; uh++) {
        const v = `Sumatif|UH ${uh}`;
        html += opt(v, `UH ${uh}`, selected);
      }
      html += opt('STS|', 'STS', selected) + opt('SAS|', 'SAS', selected);
    }
    return html;
  }

  function validasiTujuan(sumber, tujuan) {
    const [jenis, tp = ''] = String(tujuan || '').split('|');
    if (sumber === 'tugas' && jenis === 'Formatif' && /^LM\s+\d+\s+-\s+TG\s+\d+$/.test(tp)) return { jenis, tp };
    if (sumber === 'ujian' && ((jenis === 'Sumatif' && /^UH\s+\d+$/.test(tp)) || (['STS', 'SAS'].includes(jenis) && !tp))) return { jenis, tp };
    throw new Error('Kolom tujuan tidak sesuai dengan jenis penilaian. Periksa kembali pemetaan tugas/ujian.');
  }

  async function simpanSemua({ sumber, sumberId, judul, tujuan, kelas, mapel, ta, sem, list, timpa = false }) {
    if (!['tugas', 'ujian'].includes(sumber)) throw new Error('Sumber penilaian tidak dikenal.');
    const { jenis, tp } = validasiTujuan(sumber, tujuan);
    ta = String(ta || ''); sem = String(sem || '');
    if (!ta || !sem || !kelas || !mapel) throw new Error('Tahun pelajaran, semester, kelas, atau mata pelajaran pada sumber belum lengkap.');
    if (ta !== TA() || sem !== SEM()) throw new Error(`Periode sumber ${ta} / ${sem} berbeda dari periode pilihan ${TA()} / ${SEM()}. Pilih periode sumber yang benar sebelum menyinkronkan nilai.`);
    if (!Array.isArray(list) || !list.length) return { tulis: 0, sama: 0, beda: 0 };

    // DB.list menerapkan filter periode aktif; pencocokan NIS mencegah nama kembar tercampur.
    const lama = await DB.list('nilai');
    const sasaran = lama.filter(n => n.ta === ta && n.sem === sem && n.kelas === kelas && n.mapel === mapel && n.jenis === jenis && (n.tp || '') === tp);
    const items = [], sama = { n: 0 }, beda = { n: 0 }, dilihat = new Set();

    for (const siswa of list) {
      const nis = String(siswa.nis || '').trim();
      if (!nis) throw new Error(`NIS siswa ${siswa.nama || '(tanpa nama)'} belum tersedia. Nilai tidak dikirim agar tidak salah siswa.`);
      if (dilihat.has(nis)) continue;
      dilihat.add(nis);
      const nilai = Number(siswa.nilai);
      if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) throw new Error(`Nilai siswa NIS ${nis} tidak valid (harus 0–100).`);

      const id = sid('n', ta, sem, kelas, mapel, jenis, tp, nis);
      const existing = sasaran.find(n => String(n.nis || '') === nis) || lama.find(n => n.id === id);
      const sameSource = existing && existing.sumberOnline === sumber && String(existing.sumberId || '') === String(sumberId || '');
      if (existing && Number(existing.nilai) === nilai && (!existing.sumberOnline || sameSource)) { sama.n++; continue; }
      if (existing && !sameSource && !timpa) { beda.n++; continue; }

      items.push({ id, d: {
        kelas, mapel, jenis, tp, nis, nama: String(siswa.nama || existing?.nama || nis),
        nilai: Math.round(nilai * 100) / 100, nilaiMaks: 100,
        sumberOnline: sumber, sumberId: String(sumberId || ''), judulOnline: String(judul || ''),
        diperbarui: firebase.firestore.FieldValue.serverTimestamp()
      }});
    }

    if (items.length) {
      const baru = await simpanBanyak('nilai', items);
      const ids = new Set(baru.map(x => x.id));
      if (typeof Memo !== 'undefined') Memo.ubah('nilai', rows => [...rows.filter(x => !ids.has(x.id)), ...baru]);
    }
    return { tulis: items.length, sama: sama.n, beda: beda.n };
  }

  async function simpan(d) {
    const hasil = await simpanSemua({ ...d, list: [d], timpa: false });
    if (hasil.beda) throw new Error('Nilai akademik untuk siswa ini sudah diisi dari sumber lain pada kolom yang sama. Gunakan panel pemetaan untuk meninjau atau mengonfirmasi penimpaan.');
    return hasil;
  }

  async function bolehPakai(koleksi, tujuan, kelas, mapel) {
    if (!tujuan) throw new Error('Pilih kolom tujuan nilai terlebih dahulu.');
    const sumber = koleksi === 'tugas_online' ? 'tugas' : 'ujian';
    validasiTujuan(sumber, tujuan);
    const sumberRows = await Memo.ambilTTL(`nilai-online:sumber:${koleksi}:${ME.uid}`,45e3,async()=>{const snap=await fs.collection(koleksi).where('guruId','==',ME.uid).get();return snap.docs.map(d=>({id:d.id,...d.data()}))},false,{deps:[koleksi]});
    const ada = sumberRows.find(d =>
      d.tujuanNilai === tujuan && d.kelas === kelas && d.mapel === mapel && d.ta === TA() && d.sem === SEM()
    );
    return !ada || await SAKTIUI.confirm(`Kolom ${namaTujuan(tujuan)} sudah dipakai oleh "${ada.judul || 'penilaian lain'}". Jika dipakai lagi, nilainya dapat berbenturan. Tetap lanjutkan?`);
  }

  function pasang({ el, sumber, ref, doc, ambil }) {
    if (!el || !ref || !doc) throw new Error('Panel pemetaan nilai tidak menerima data sumber yang lengkap.');

    // Tujuan sudah dipilih saat membuat tugas/ujian: tampilkan sebagai teks saja.
    // Dropdown hanya muncul untuk data lama yang tujuannya masih kosong.
    const ada = !!doc.tujuanNilai;
    el.innerHTML = `<div class="card" style="display:grid;gap:8px"><b>Masukkan hasil ke Penilaian Akademik</b>${
      ada
        ? `<div>Kolom tujuan: <b>${escO(namaTujuan(doc.tujuanNilai))}</b> <small>(dipilih saat membuat tugas)</small></div>`
        : `<label>Kolom tujuan<select data-no="tujuan">${opsi(sumber, '')}</select></label>`
    }<div><button type="button" class="btn2" data-no="kirim" hidden>Timpa dengan nilai tugas ini</button></div><small data-no="info" role="status"></small></div>`;

    const q = k => el.querySelector(`[data-no="${k}"]`);
    const select = q('tujuan'), tombol = q('kirim'), info = q('info');
    const periodeValid = !!doc.ta && !!doc.sem && doc.ta === TA() && doc.sem === SEM();
    let sibuk = false;

    if (!periodeValid) {
      if (select) select.disabled = true;
      tombol.disabled = true;
      info.textContent = `Hanya baca: sumber ini tercatat pada periode ${doc.ta || 'tidak tercatat'} / ${doc.sem || 'tidak tercatat'}, sedangkan periode pilihan ${TA()} / ${SEM()}. Ganti periode pilihan untuk menyinkronkan data ini.`;
    }

    async function kirim(timpa) {
      if (sibuk) return;
      if (!periodeValid) { info.textContent = 'Periode sumber dan periode pilihan tidak sama. Nilai tidak dikirim.'; return; }
      if (!doc.tujuanNilai) { info.textContent = 'Pilih kolom tujuan agar nilai masuk ke Penilaian Akademik.'; return; }
      sibuk = true; tombol.disabled = true; if (select) select.disabled = true; info.textContent = 'Menyinkronkan nilai...';
      try {
        const h = await simpanSemua({ sumber, sumberId: ref.id, judul: doc.judul, tujuan: doc.tujuanNilai, kelas: doc.kelas, mapel: doc.mapel, ta: doc.ta, sem: doc.sem, list: ambil(), timpa });
        info.textContent = `${h.tulis} nilai disimpan; ${h.sama} sudah sesuai` + (h.beda ? `; ${h.beda} tidak ditimpa karena kolom berisi nilai dari sumber lain. Periksa sebelum menimpa.` : '.');
        tombol.hidden = !h.beda; // tombol timpa hanya muncul jika ada nilai yang bentrok
      } catch (e) {
        console.error(e); info.textContent = 'Sinkronisasi gagal: ' + (e.code || e.message);
      } finally { sibuk = false; tombol.disabled = !periodeValid; if (select) select.disabled = !periodeValid; }
    }

    if (select) {
      select.onchange = async () => {
        const lama = doc.tujuanNilai || '', baru = select.value;
        try {
          if (!periodeValid) throw new Error('Periode sumber tidak sama dengan periode pilihan.');
          if (baru) validasiTujuan(sumber, baru);
          await ref.update({ tujuanNilai: baru });
          doc.tujuanNilai = baru;
          await kirim(false);
        } catch (e) { select.value = lama; toast('Gagal mengubah tujuan nilai: ' + e.message, false); }
      };
    }

    tombol.onclick = async () => {
      if (!doc.tujuanNilai) return;
      if (!(await SAKTIUI.confirm(`Timpa nilai di kolom ${namaTujuan(doc.tujuanNilai)} dengan nilai dari tugas ini? Nilai yang sudah ada dari sumber lain akan diganti.`,{judul:'Timpa nilai',bahaya:true,ok:'Ya, timpa'}))) return;
      kirim(true);
    };

    if (doc.tujuanNilai) kirim(false);
  }

  w.SAKTINilaiOnline = { opsi, simpan, simpanSemua, bolehPakai, pasang };
})(window);