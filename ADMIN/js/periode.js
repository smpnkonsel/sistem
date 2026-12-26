/* =====================================================
   ADMIN — PERIODE AKADEMIK, PERSIAPAN SEMESTER, TUTUP SEMESTER, ARSIP PERIODE
   Pemakaian di HTML:
     Boot(()=>{AdmPeriode.periode()})      Akademik > Periode Akademik
     Boot(()=>{AdmPeriode.persiapan()})    Akademik > Persiapan Semester Baru
     Boot(()=>{AdmPeriode.tutup()})        Akademik > Tutup Semester
     Boot(()=>{AdmPeriode.arsip()})        Arsip > Arsip Periode

   MODEL (koleksi sagu_periode, id dokumen = periodeId baku, mis. "2026-2027_GANJIL"):
     { id, periodeId, tahunAjaran, semester("GANJIL"), ta, sem, status, tglMulai, tglSelesai,
       createdAt, updatedAt, ... }
     status: draf -> aktif -> selesai -> ditutup   (ditutup dapat dibuka kunci untuk koreksi -> selesai)
   Periode AKTIF sekolah = sagu_pengaturan/utama {ta, sem, periodeId}; hanya diubah di sini (aktifkan()).
   Penguncian data periode 'ditutup' ditegakkan di firestore.rules (periodeTutup), bukan hanya di tampilan.
   Setiap aktifkan / tutup / buka kunci ditulis ATOMIK bersama catatan di sagu_log_perubahan.

   OPTIMASI FIRESTORE: daftar periode kecil (dibaca lewat DB.list + cache pusat); pemeriksaan
   kelengkapan memakai limit(1) per kategori (1 read per kategori), hanya saat tombol Periksa ditekan.
===================================================== */
const AdmPeriode = (() => {
  const SEMS = ['Ganjil', 'Genap'];
  const NAMA_STATUS = { draf: 'Draf', aktif: 'Aktif', selesai: 'Selesai', ditutup: 'Ditutup' };
  const idk = (...p) => p.join('_').replace(/[\/\s]+/g, '-');      // sama dengan Penugasan Terpadu
  const ref = id => fs.collection('periode').doc(id);
  const urut = l => [...l].sort((a, b) => String(b.id).localeCompare(String(a.id)));
  const lencana = s => `<span class="lencana st-${esc(s)}">${esc(NAMA_STATUS[s] || s)}</span>`;
  const sahTA = ta => { const m = /^(\d{4})\/(\d{4})$/.exec(String(ta || '')); return !!m && +m[2] === +m[1] + 1; };
  const fmtWaktu = t => t ? new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
  const nama = p => Periode.label(p.ta, p.sem);

  // Tanggal bawaan (dapat diubah Admin): Ganjil Jul-Des, Genap Jan-Jun.
  const tglDefault = (ta, sem) => {
    const y = +String(ta).split('/')[0];
    return sem === 'Ganjil'
      ? { tglMulai: `${y}-07-13`, tglSelesai: `${y}-12-19` }
      : { tglMulai: `${y + 1}-01-05`, tglSelesai: `${y + 1}-06-20` };
  };
  const dokBaru = (ta, sem, status = 'draf', extra = {}) => {
    const t = Date.now(), id = idPeriode(ta, sem);
    return {
      id, periodeId: id, tahunAjaran: ta, semester: sem.toUpperCase(), ta, sem, status,
      ...tglDefault(ta, sem), createdAt: t, updatedAt: t, dibuat: t, diperbarui: t, dibuatOleh: ME.uid, ...extra
    };
  };
  const logDok = (aksi, objekId, rinci) => ({
    aksi, objek: 'periode', objekId, rinci: rinci || {}, oleh: ME.uid, olehNama: ME.nama || '', pada: Date.now()
  });
  const muatList = async paksa => urut(await DB.list('periode', { all: true, paksa: !!paksa }));
  const berikut = p => p.sem === 'Ganjil'
    ? { ta: p.ta, sem: 'Genap' }
    : { ta: `${+p.ta.split('/')[1]}/${+p.ta.split('/')[1] + 1}`, sem: 'Ganjil' };

  // Instalasi lama: periode aktif ada di pengaturan/utama tetapi belum tercatat di sagu_periode -> dicatat sekali.
  async function pastikan(list) {
    if (list.some(x => x.id === AKTIF.periodeId)) return list;
    const ada = new Set(list.map(x => x.id)), b = fs.batch();
    SEMS.forEach(s => {
      const id = idPeriode(AKTIF.ta, s);
      if (ada.has(id)) return;
      const st = s === AKTIF.sem ? 'aktif' : (s === 'Ganjil' ? 'selesai' : 'draf');
      b.set(ref(id), dokBaru(AKTIF.ta, s, st));
    });
    await b.commit();
    return muatList(true);
  }

  // Satu-satunya jalur mengganti periode aktif sekolah (atomik: periode + pengaturan + log).
  async function aktifkan(p, list) {
    const lama = list.find(x => x.status === 'aktif' && x.id !== p.id), t = Date.now(), b = fs.batch();
    // Riwayat penempatan periode yang akan ditinggalkan dicatat dulu (idempoten).
    if (lama && window.StatusAkademik) await StatusAkademik.snapshotPeriode(lama);
    b.set(ref(p.id), { status: 'aktif', diaktifkanPada: t, updatedAt: t, diperbarui: t }, { merge: true });
    if (lama) b.set(ref(lama.id), { status: 'selesai', updatedAt: t, diperbarui: t }, { merge: true });
    b.set(fs.collection('pengaturan').doc('utama'), { ta: p.ta, sem: p.sem, periodeId: p.id, periodeAktifPada: t }, { merge: true });
    b.set(fs.collection('log_perubahan').doc(), logDok('aktifkan_periode', p.id, { sebelumnya: lama ? lama.id : '' }));
    await b.commit();
    AKTIF.ta = p.ta; AKTIF.sem = p.sem; AKTIF.periodeId = p.id;
    Periode.setLihat(null);
    Memo.bersihkan();                                   // cache berbasis periode lama dibuang
    await muatAktif().catch(() => {});
    await syncAkses().catch(() => {});                  // hak akses guru mengikuti penugasan periode baru
    if (typeof isiPeriodeTopbar === 'function') isiPeriodeTopbar();
    // Terapkan rencana penempatan siswa (naik/tinggal/pindah/lulus/keluar), lalu catat penempatan periode baru.
    if (window.StatusAkademik) {
      try {
        const h = await StatusAkademik.terapkanRencana(p);
        await StatusAkademik.snapshotPeriode(p);
        if (h.gagal.length) toast(h.gagal.length + ' penempatan gagal diterapkan; ulangi dari Persiapan Semester Baru.', false);
        return h;
      } catch (e) { toast('Periode aktif, tetapi rencana penempatan belum terterapkan: ' + (e.message || e), false); }
    }
    return null;
  }

  const judul = (t, ket) => `<h1>${t}</h1>${ket ? `<p class="hint">${ket}</p>` : ''}`;
  const gagal = (t, e) => { Q('main').innerHTML = `${judul(t)}<div class="card"><p>Gagal memuat: ${esc(e.message || e)}</p><button class="btn" onclick="SAKTIRouter?SAKTIRouter.refresh():location.reload()">Coba lagi</button></div>`; };
  const sibuk = async (b, fn) => {                      // validasi -> loading -> nonaktifkan klik ganda -> hasil
    const asal = b.textContent; b.disabled = true; b.textContent = 'Memproses…';
    try { await fn(); } catch (x) { toast('Gagal: ' + (x.message || x), false); }
    finally { b.disabled = false; b.textContent = asal; }
  };

  /* ================= 1. PERIODE AKADEMIK ================= */
  async function periode() {
    const m = Q('main');
    m.innerHTML = judul('Periode Akademik') + '<div class="card">Memuat…</div>';
    let list;
    try { list = await pastikan(await muatList()); } catch (e) { return gagal('Periode Akademik', e); }

    const gambar = () => {
      const a = list.find(x => x.status === 'aktif');
      const baris = list.map(p => {
        const kunci = p.status === 'ditutup';
        return `<tr><td><b>${esc(nama(p))}</b></td><td>${lencana(p.status)}</td>
          ${['tglMulai|Mulai semester', 'tglMulaiBelajar|Mulai belajar', 'tglSelesaiBelajar|Selesai belajar', 'tglSelesai|Selesai semester'].map(x => { const [k, l] = x.split('|'); return `<td><input type="date" data-k="${k}" data-id="${esc(p.id)}" value="${esc(p[k] || '')}" ${kunci ? 'disabled' : ''} aria-label="${l} ${esc(nama(p))}"></td>`; }).join('')}
          <td><select data-k="hariSekolah" data-id="${esc(p.id)}" ${kunci ? 'disabled' : ''} aria-label="Hari sekolah ${esc(nama(p))}"><option value="">Belum diatur</option><option value="5"${+p.hariSekolah === 5 ? ' selected' : ''}>5 hari</option><option value="6"${+p.hariSekolah === 6 ? ' selected' : ''}>6 hari</option></select></td>
          <td class="alat" style="white-space:nowrap">
            ${kunci ? '<a class="btn2" href="' + ROOT + 'ADMIN/akademik/tutup-semester.html">Buka kunci…</a>' : `<button type="button" class="btn2" data-a="simpan" data-id="${esc(p.id)}">Simpan tanggal</button>`}
            ${(p.status === 'draf' || p.status === 'selesai') ? `<button type="button" class="btn" data-a="aktifkan" data-id="${esc(p.id)}">Jadikan aktif</button>` : ''}
          </td></tr>`;
      }).join('');
      m.innerHTML = judul('Periode Akademik', 'Satu sumber periode untuk semua pengguna. Tanggal mulai/selesai belajar dan hari sekolah menentukan hari efektif (jadwal, jurnal, presensi, rekap). Hari libur diatur di <a href="'+ROOT+'ADMIN/akademik/kalender.html">Kalender Akademik</a>.') + `
        <div class="card"><h3>Periode aktif sekolah</h3>
          <p style="font-size:1.25rem;margin:6px 0"><b>${a ? esc(nama(a)) : esc(Periode.label(AKTIF.ta, AKTIF.sem))}</b> ${a ? lencana('aktif') : ''}</p>
          <p class="hint">Guru, siswa, dan orang tua selalu memakai periode ini. Batas kehadiran dan pelanggaran diatur di <a href="${ROOT}ADMIN/pengaturan/profil-sekolah.html">Profil Sekolah &rsaquo; Batas Kehadiran dan Pelanggaran</a>.</p></div>
        <div class="card"><h3>Tambah tahun ajaran</h3>
          <form id="fta" class="alat" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end">
            <label>Tahun ajaran<input name="ta" placeholder="2027/2028" required pattern="\\d{4}/\\d{4}" maxlength="9"></label>
            <button class="btn">Buat semester Ganjil dan Genap</button></form>
          <p class="hint">Dibuat berstatus <b>Draf</b>; tidak mengubah periode aktif.</p></div>
        <div class="card"><h3>Daftar periode</h3><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Periode</th><th>Status</th><th>Mulai semester</th><th>Mulai belajar</th><th>Selesai belajar</th><th>Selesai semester</th><th>Hari sekolah</th><th>Aksi</th></tr></thead><tbody>${baris || '<tr><td colspan="8" class="hint">Belum ada periode.</td></tr>'}</tbody></table></div>
          <p class="hint">Hanya satu periode aktif pada satu waktu: mengaktifkan periode lain otomatis mengubah yang lama menjadi <b>Selesai</b>. Menutup dan mengarsipkan dilakukan di <a href="${ROOT}ADMIN/akademik/tutup-semester.html">Tutup Semester</a>.</p></div>`;

      Q('fta').onsubmit = async e => {
        e.preventDefault();
        const ta = new FormData(e.target).get('ta').trim(), bt = e.target.querySelector('.btn');
        if (!sahTA(ta)) return toast('Format harus seperti 2027/2028 (tahun kedua = tahun pertama + 1).', false);
        if (SEMS.some(s => list.some(x => x.id === idPeriode(ta, s)))) return toast('Tahun ajaran ' + ta + ' sudah ada.', false);
        await sibuk(bt, async () => {
          const b = fs.batch();
          SEMS.forEach(s => b.set(ref(idPeriode(ta, s)), dokBaru(ta, s)));
          b.set(fs.collection('log_perubahan').doc(), logDok('buat_tahun_ajaran', ta, {}));
          await b.commit();
          list = await muatList(true); gambar(); toast('Tahun ajaran ' + ta + ' dibuat (draf).');
        });
      };
      m.onclick = async e => {
        const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return;
        const p = list.find(x => x.id === b.dataset.id); if (!p) return;
        if (b.dataset.a === 'simpan') {
          const v = k => m.querySelector(`[data-k="${k}"][data-id="${CSS.escape(p.id)}"]`).value;
          const ms = v('tglMulai'), mb = v('tglMulaiBelajar'), sb = v('tglSelesaiBelajar'), ss = v('tglSelesai'), hs = v('hariSekolah');
          // Urutan wajar: mulai semester <= mulai belajar < selesai belajar <= selesai semester (yang diisi saja).
          const urutan = [['Mulai semester', ms], ['Mulai belajar', mb], ['Selesai belajar', sb], ['Selesai semester', ss]].filter(x => x[1]);
          for (let i = 1; i < urutan.length; i++) if (urutan[i][1] < urutan[i - 1][1] || (urutan[i][1] === urutan[i - 1][1] && urutan[i][0] === 'Selesai belajar'))
            return toast(`${urutan[i][0]} harus sesudah ${urutan[i - 1][0]}.`, false);
          const sama = ms === (p.tglMulai || '') && mb === (p.tglMulaiBelajar || '') && sb === (p.tglSelesaiBelajar || '') && ss === (p.tglSelesai || '') && String(hs) === String(p.hariSekolah || '');
          if (sama) return toast('Tidak ada perubahan');   // 0 write
          await sibuk(b, async () => {
            await ref(p.id).set({ tglMulai: ms, tglMulaiBelajar: mb, tglSelesaiBelajar: sb, tglSelesai: ss, hariSekolah: hs ? +hs : null, updatedAt: Date.now(), diperbarui: Date.now() }, { merge: true });
            list = await muatList(true); await Kalender.siap(true); gambar(); toast('Pengaturan semester tersimpan');
          });
        } else if (b.dataset.a === 'aktifkan') {
          const lama = list.find(x => x.status === 'aktif');
          const ok = await SAKTIUI.confirm(
            `Jadikan ${nama(p)} sebagai periode aktif sekolah?\n\nSemua pengguna (guru, siswa, orang tua) akan memakai periode ini; input data baru masuk ke periode ini.${lama ? '\n' + nama(lama) + ' menjadi "Selesai" dan dapat ditutup di Tutup Semester.' : ''}`,
            { judul: 'Ganti periode aktif', ok: 'Ya, aktifkan' });
          if (!ok) return;
          await sibuk(b, async () => { await aktifkan(p, list); list = await muatList(true); gambar(); toast('Periode aktif: ' + nama(p)); });
        }
      };
    };
    gambar();
  }

  /* ================= 2. PERSIAPAN SEMESTER BARU ================= */
  async function persiapan() {
    const m = Q('main');
    m.innerHTML = judul('Persiapan Semester Baru') + '<div class="card">Memuat…</div>';
    let list;
    try { list = await pastikan(await muatList()); } catch (e) { return gagal('Persiapan Semester Baru', e); }
    let pilih = '';

    const periksa = async tgt => {
      const [kelas, siswa, pn, rc] = await Promise.all([DB.list('kelas', { all: true }), DB.list('siswa', { all: true }), DB.list('penugasan', { all: true }), fs.collection('siswa_periode').where('periodeId', '==', tgt.id).get()]);
      const aktifSiswa = siswa.filter(s => StatusAkademik.stSiswa(s) === 'AKTIF' && String(s.kelas || '').trim());
      const putus = new Set(rc.docs.filter(d => d.data().status === 'RENCANA').map(d => String(d.data().nis)));
      const belumPutus = aktifSiswa.filter(s => !putus.has(String(s.id))).length;
      const tanpaKelas = siswa.filter(s => StatusAkademik.stSiswa(s) === 'AKTIF' && !String(s.kelas || '').trim()).length;
      const tanpaWali = kelas.filter(k => !k.waliId).length;
      const pnTarget = pn.filter(x => x.ta === tgt.ta && pnBerlaku(x, tgt.ta, tgt.sem) && x.status !== 'berakhir' && x.jenis !== 'wali_siswa');
      const aktif = list.find(x => x.status === 'aktif');
      const pnSumber = aktif && (aktif.ta !== tgt.ta || aktif.sem !== tgt.sem) ? pn.filter(x => x.ta === aktif.ta && pnBerlaku(x, aktif.ta, aktif.sem) && x.status !== 'berakhir') : [];
      return [
        { j: 'Keputusan penempatan siswa (naik/tinggal/pindah/lulus/keluar)', s: belumPutus ? 'belum' : 'lengkap', info: belumPutus ? `${belumPutus} dari ${aktifSiswa.length} siswa aktif belum diputuskan (tetap di kelas lama bila tidak diisi).` : `${aktifSiswa.length} siswa sudah diputuskan.`, t: null },
        { j: 'Siswa sudah memiliki kelas', s: tanpaKelas ? 'belum' : 'lengkap', info: tanpaKelas ? `${tanpaKelas} siswa belum punya kelas.` : `${siswa.length} siswa.`, t: 'ADMIN/data-master/siswa.html' },
        { j: 'Setiap kelas memiliki wali kelas', s: tanpaWali ? 'belum' : 'lengkap', info: tanpaWali ? `${tanpaWali} kelas belum punya wali kelas.` : `${kelas.length} kelas.`, t: 'ADMIN/data-master/kelas.html' },
        { j: `Penugasan mengajar ${tgt.ta} ${tgt.sem}`, s: pnTarget.length ? 'lengkap' : 'belum', info: pnTarget.length ? `${pnTarget.length} penugasan.` : 'Belum ada penugasan untuk semester ini.', t: 'ADMIN/data-master/penugasan-terpadu.html', salin: !pnTarget.length && pnSumber.length ? pnSumber : null }
      ];
    };

    const NAIK = { VII: 'VIII', VIII: 'IX' };
    const saran = k => String(k || '').replace(/^(VII|VIII)\b/, (_, t) => NAIK[t]);
    // Rencana penempatan: Admin memutuskan tiap siswa (tidak ada kenaikan otomatis). Diterapkan saat periode diaktifkan.
    const panelRencana = async (tgt, gambarUlang) => {
      const box = Q('rcn'); if (!box) return;
      const [ss, kl, ada] = await Promise.all([DB.list('siswa', { all: true, paksa: true }), DB.list('kelas', { all: true }), fs.collection('siswa_periode').where('periodeId', '==', tgt.id).get()]);
      const rc = new Map(ada.docs.map(d => [String(d.data().nis), { id: d.id, ...d.data() }]));
      const sis = ss.filter(s => StatusAkademik.stSiswa(s) === 'AKTIF' && String(s.kelas || '').trim())
        .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id') || String(a.nama).localeCompare(String(b.nama), 'id'));
      const kelasOps = [...new Set(kl.map(k => k.nama).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
      const KEP = ['', 'NAIK', 'TINGGAL', 'PINDAH', 'LULUS', 'KELUAR'];
      const baris = s => {
        const r = rc.get(String(s.id)) || {}, kep = r.keputusan || '', kt = r.kelas || (kep === 'TINGGAL' ? s.kelas : saran(s.kelas));
        const kunci = r.diterapkan;
        return `<tr data-nis="${esc(s.id)}" data-kelas="${esc(s.kelas)}"><td>${esc(s.nama)}</td><td>${esc(s.kelas)}</td>
          <td><select class="kp" ${kunci ? 'disabled' : ''}>${KEP.map(v => `<option value="${v}"${v === kep ? ' selected' : ''}>${v || '— pilih —'}</option>`).join('')}</select></td>
          <td><select class="kt" ${kunci ? 'disabled' : ''} ${kep === 'NAIK' || kep === 'TINGGAL' ? '' : 'hidden'}>${[...new Set([kt, ...kelasOps])].filter(Boolean).map(v => `<option${v === kt ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></td></tr>`;
      };
      const kelasGrup = [...new Set(sis.map(s => s.kelas))];
      box.innerHTML = `<h3>3. Penempatan siswa</h3><p class="hint">Tentukan nasib tiap siswa. Tidak ada yang naik kelas otomatis. Keputusan baru berlaku saat <b>${esc(nama(tgt))}</b> diaktifkan; sampai saat itu siswa tetap di kelas lama.</p>
        <div class="alat" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span>Isi cepat satu kelas:</span><select id="bk">${kelasGrup.map(k => `<option>${esc(k)}</option>`).join('')}</select><select id="bv">${KEP.slice(1).map(v => `<option>${v}</option>`).join('')}</select><button type="button" class="btn2" id="bt">Terapkan ke kelas</button></div>
        <div style="overflow-x:auto;max-height:420px"><table class="tbl"><thead><tr><th>Siswa</th><th>Kelas</th><th>Keputusan</th><th>Kelas tujuan</th></tr></thead><tbody id="rb">${sis.map(baris).join('') || '<tr><td colspan="4" class="hint">Tidak ada siswa aktif.</td></tr>'}</tbody></table></div>
        <div class="alat"><button class="btn" id="sr">Simpan keputusan</button></div>`;
      const sinkronBaris = tr => { const k = tr.querySelector('.kp').value, kt = tr.querySelector('.kt'); kt.hidden = !(k === 'NAIK' || k === 'TINGGAL'); if (k === 'NAIK') kt.value = saran(tr.dataset.kelas) || kt.value; if (k === 'TINGGAL') kt.value = tr.dataset.kelas; };
      Q('rb').onchange = e => { const tr = e.target.closest('tr'); if (tr && e.target.classList.contains('kp')) sinkronBaris(tr); };
      Q('bt').onclick = () => { const k = Q('bk').value, v = Q('bv').value; Q('rb').querySelectorAll('tr[data-nis]').forEach(tr => { if (tr.dataset.kelas === k && !tr.querySelector('.kp').disabled) { tr.querySelector('.kp').value = v; sinkronBaris(tr); } }); };
      Q('sr').onclick = e => sibuk(e.target, async () => {
        let b = fs.batch(), n = 0, antri = 0; const t = Date.now();
        for (const tr of Q('rb').querySelectorAll('tr[data-nis]')) {
          const nis = tr.dataset.nis, kep = tr.querySelector('.kp').value, lama = rc.get(nis); if (tr.querySelector('.kp').disabled) continue;
          const kt = ['NAIK', 'TINGGAL'].includes(kep) ? tr.querySelector('.kt').value : '';
          if (!kep && lama) { b.delete(fs.collection('siswa_periode').doc(lama.id)); n++; antri++; }
          else if (kep && (!lama || lama.keputusan !== kep || lama.kelas !== kt)) {
            const s = sis.find(x => String(x.id) === nis);
            b.set(fs.collection('siswa_periode').doc(tgt.id + '_' + nis), { nis, nama: s.nama || '', jk: s.jk || '', kelasAsal: s.kelas, kelas: kt, keputusan: kep, status: 'RENCANA', diterapkan: false, periodeId: tgt.id, ta: tgt.ta, sem: tgt.sem, createdAt: lama ? lama.createdAt : t, updatedAt: t }, { merge: true }); n++; antri++;
          }
          if (antri === 400) { await b.commit(); b = fs.batch(); antri = 0; }
        }
        if (antri) await b.commit();
        toast(n ? n + ' keputusan tersimpan' : 'Tidak ada perubahan'); await gambarUlang();
      });
    };

    const gambar = async () => {
      const aktif = list.find(x => x.status === 'aktif');
      if (!aktif) { m.innerHTML = judul('Persiapan Semester Baru') + '<div class="card"><p>Belum ada periode aktif. Atur di <a href="' + ROOT + 'ADMIN/akademik/periode.html">Periode Akademik</a>.</p></div>'; return; }
      const nx = berikut(aktif), nxId = idPeriode(nx.ta, nx.sem), drafs = list.filter(x => x.status === 'draf' && x.id > aktif.id).sort((a, b) => a.id.localeCompare(b.id));
      if (!pilih || !drafs.some(x => x.id === pilih)) pilih = (drafs.find(x => x.id === nxId) || drafs[0] || {}).id || '';
      const tgt = drafs.find(x => x.id === pilih);
      m.innerHTML = judul('Persiapan Semester Baru', 'Menyiapkan semester berikutnya dari periode aktif. Nilai, presensi, dan transaksi akademik semester lama <b>tidak disalin</b>.') + `
        <div class="card"><h3>1. Periode tujuan</h3>
          <p>Periode aktif: <b>${esc(nama(aktif))}</b>.</p>
          ${drafs.length ? `<label>Periode tujuan <select id="tgt">${drafs.map(x => `<option value="${esc(x.id)}"${x.id === pilih ? ' selected' : ''}>${esc(nama(x))}</option>`).join('')}</select></label>`
          : `<p>Belum ada periode berstatus draf setelah periode aktif.</p><button class="btn" id="buatNx">Buat ${esc(Periode.label(nx.ta, nx.sem))}</button>`}</div>
        <div class="card" id="cek"><h3>2. Pemeriksaan kesiapan</h3><p class="hint">${tgt ? 'Memeriksa…' : 'Pilih periode tujuan.'}</p></div>
        <div class="card" id="rcn"><h3>3. Penempatan siswa</h3><p class="hint">Memuat…</p></div>
        <div class="card" id="aksi"></div>`;
      if (tgt) panelRencana(tgt, gambar).catch(e => { if (Q('rcn')) Q('rcn').innerHTML = '<h3>3. Penempatan siswa</h3><p>Gagal memuat: ' + esc(e.message) + '</p>'; });
      const nb = Q('buatNx');
      if (nb) nb.onclick = () => sibuk(nb, async () => {
        const b = fs.batch(); b.set(ref(nxId), dokBaru(nx.ta, nx.sem));
        b.set(fs.collection('log_perubahan').doc(), logDok('buat_periode', nxId, { dariPeriode: aktif.id }));
        await b.commit(); list = await muatList(true); await gambar(); toast('Periode dibuat (draf).');
      });
      if (Q('tgt')) Q('tgt').onchange = () => { pilih = Q('tgt').value; gambar(); };
      if (!tgt) return;
      let hasil;
      try { hasil = await periksa(tgt); } catch (e) { Q('cek').innerHTML = `<h3>2. Pemeriksaan kesiapan</h3><p>Gagal memeriksa: ${esc(e.message)}</p>`; return; }
      const ikon = { lengkap: 'Lengkap', belum: 'Belum lengkap' };
      Q('cek').innerHTML = `<h3>2. Pemeriksaan kesiapan</h3><table class="tbl"><tbody>${hasil.map((h, i) => `<tr><td>${esc(h.j)}</td><td><span class="lencana ${h.s === 'lengkap' ? 'st-aktif' : 'st-selesai'}">${ikon[h.s]}</span></td><td>${esc(h.info)}</td>
        <td>${h.s === 'lengkap' || !h.t ? '' : `<a class="btn2" href="${ROOT}${h.t}">Perbaiki</a>`} ${h.salin ? `<button class="btn2" data-salin="${i}">Salin penugasan dari ${esc(aktif.ta)} ${esc(aktif.sem)}</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
      Q('cek').onclick = async e => {
        const b = e.target.closest('button[data-salin]'); if (!b) return;
        const sumber = hasil[+b.dataset.salin].salin;
        if (!await SAKTIUI.confirm(`Salin ${sumber.length} penugasan dari ${aktif.ta} ${aktif.sem} ke ${tgt.ta} ${tgt.sem}? Penugasan yang sudah ada tidak digandakan.`, { judul: 'Salin penugasan', ok: 'Ya, salin' })) return;
        await sibuk(b, async () => {
          let bt = fs.batch(), n = 0, antri = 0;
          for (const x of sumber) {
            const { id, docId, ...sisa } = x;
            const did = x.jenis === 'wali_siswa' ? idk('ws', tgt.ta, tgt.sem, x.guruId, x.nis) : idk('pm', tgt.ta, tgt.sem, x.guruId, x.kelas, x.mapel);
            bt.set(fs.collection('penugasan').doc(did), { ...sisa, ta: tgt.ta, sem: tgt.sem, dibuat: Date.now(), disalinDari: id }, { merge: true }); n++; antri++;
            if (antri === 400) { await bt.commit(); bt = fs.batch(); antri = 0; }
          }
          if (antri) await bt.commit();
          toast(n + ' penugasan disalin'); await gambar();
        });
      };
      const sudah = tgt.persiapan && tgt.persiapan.dikonfirmasiPada;
      Q('aksi').innerHTML = `<h3>4. Konfirmasi Admin</h3>
        <p>${sudah ? `Persiapan dikonfirmasi ${esc(fmtWaktu(tgt.persiapan.dikonfirmasiPada))} oleh ${esc(tgt.persiapan.olehNama || '')}.` : 'Belum dikonfirmasi.'}</p>
        <div class="alat"><button class="btn2" id="konf">Simpan konfirmasi persiapan</button> <button class="btn" id="aktif">Jadikan ${esc(Periode.label(tgt.ta, tgt.sem))} periode aktif</button></div>
        <p class="hint">Setelah periode baru aktif, kembali ke Tutup Semester untuk menutup dan mengarsipkan ${esc(nama(aktif))}.</p>`;
      Q('konf').onclick = e => sibuk(e.target, async () => {
        const ringkas = hasil.map(h => ({ j: h.j, s: h.s }));
        await ref(tgt.id).set({ persiapan: { dikonfirmasiPada: Date.now(), oleh: ME.uid, olehNama: ME.nama || '', ringkasan: ringkas }, updatedAt: Date.now(), diperbarui: Date.now() }, { merge: true });
        list = await muatList(true); await gambar(); toast('Konfirmasi persiapan tersimpan');
      });
      Q('aktif').onclick = async e => {
        const kurang = hasil.filter(h => h.s !== 'lengkap').map(h => '• ' + h.j).join('\n');
        const ok = await SAKTIUI.confirm(`Jadikan ${nama(tgt)} periode aktif sekarang?${kurang ? '\n\nMasih ada yang belum lengkap:\n' + kurang : ''}`, { judul: 'Aktifkan periode baru', ok: 'Ya, aktifkan', bahaya: !!kurang });
        if (!ok) return;
        await sibuk(e.target, async () => { await aktifkan(tgt, list); list = await muatList(true); toast('Periode aktif: ' + nama(tgt)); await gambar(); });
      };
    };
    await gambar();
  }

  /* ================= 3. TUTUP SEMESTER DAN ARSIP ================= */
  const KATEGORI = [   // [koleksi, label, wajib]
    ['presensi', 'Presensi', true], ['nilai', 'Nilai', true], ['jurnal', 'Jurnal mengajar', true], ['rapor', 'Rapor (dokumen dibuat)', true],
    ['remedial', 'Remedial', false], ['pengayaan', 'Pengayaan', false], ['pelanggaran', 'Pelanggaran', false], ['catatan', 'Catatan sikap', false]
  ];
  async function adaData(c, p, extra) {
    let q = fs.collection(c).where('ta', '==', p.ta).where('sem', '==', p.sem);
    if (extra) q = q.where(extra[0], extra[1], extra[2]);
    return !(await q.limit(1).get()).empty;
  }

  async function tutup() {
    const m = Q('main');
    m.innerHTML = judul('Tutup Semester dan Arsip') + '<div class="card">Memuat…</div>';
    let list;
    try { list = await pastikan(await muatList()); } catch (e) { return gagal('Tutup Semester', e); }
    let pilih = '';
    const gambar = () => {
      const kand = list.filter(x => x.status !== 'draf');
      if (!pilih || !kand.some(x => x.id === pilih)) pilih = (kand.find(x => x.status === 'selesai') || kand.find(x => x.status === 'aktif') || kand[0] || {}).id || '';
      const p = kand.find(x => x.id === pilih);
      m.innerHTML = judul('Tutup Semester dan Arsip', 'Setelah ditutup, data semester dikunci di server (input biasa ditolak), tetap dapat dilihat dan dicetak. Koreksi hanya lewat prosedur Buka kunci yang tercatat di log.') +
        `<div class="card"><label>Periode <select id="pil">${kand.map(x => `<option value="${esc(x.id)}"${x.id === pilih ? ' selected' : ''}>${esc(nama(x))} — ${esc(NAMA_STATUS[x.status])}</option>`).join('')}</select></label></div>
         <div class="card" id="isi">${p ? '' : '<p>Belum ada periode yang dapat ditutup.</p>'}</div>`;
      if (Q('pil')) Q('pil').onchange = () => { pilih = Q('pil').value; gambar(); };
      if (!p) return;
      if (p.status === 'ditutup') return panelDitutup(p);
      panelPeriksa(p);
    };

    const panelDitutup = p => {
      Q('isi').innerHTML = `<h3>${esc(nama(p))} ${lencana('ditutup')}</h3>
        <p>Ditutup ${esc(fmtWaktu(p.ditutupPada))} oleh ${esc(p.ditutupOlehNama || '-')}.${p.alasanBelumLengkap ? '<br>Catatan penutupan: ' + esc(p.alasanBelumLengkap) : ''}</p>
        <p>Data periode ini terkunci. Untuk memperbaiki data, buka kunci dengan alasan yang jelas; kegiatan ini tercatat di Riwayat Perubahan. Setelah koreksi, tutup kembali.</p>
        <div class="alat"><button class="btn2 bahaya" id="buka">Buka kunci untuk koreksi</button> <a class="btn2" href="${ROOT}ADMIN/arsip/periode.html">Ke Arsip Periode</a></div>`;
      Q('buka').onclick = async e => {
        const alasan = await SAKTIUI.prompt(`Alasan membuka kunci ${nama(p)} (minimal 10 karakter):`, { judul: 'Koreksi arsip', ok: 'Buka kunci' });
        if (alasan == null) return;
        if (String(alasan).trim().length < 10) return toast('Alasan minimal 10 karakter.', false);
        await sibuk(e.target, async () => {
          const t = Date.now(), b = fs.batch();
          b.set(ref(p.id), { status: 'selesai', dibukaKembali: { pada: t, oleh: ME.uid, olehNama: ME.nama || '', alasan: String(alasan).trim() }, updatedAt: t, diperbarui: t }, { merge: true });
          b.set(fs.collection('log_perubahan').doc(), logDok('buka_kunci_koreksi', p.id, { alasan: String(alasan).trim() }));
          await b.commit(); list = await muatList(true); gambar(); toast('Kunci dibuka; periode kembali berstatus Selesai.');
        });
      };
    };

    const panelPeriksa = p => {
      const aktifSekarang = p.status === 'aktif';
      Q('isi').innerHTML = `<h3>${esc(nama(p))} ${lencana(p.status)}</h3>
        ${aktifSekarang ? '<p class="hint" style="color:var(--nm-warn,#b45309)">Periode ini masih <b>aktif</b>. Aktifkan periode berikutnya lebih dulu (Persiapan Semester Baru), baru tutup periode ini.</p>' : ''}
        <div class="alat"><button class="btn" id="cek">Periksa kelengkapan</button></div><div id="hasil"></div>`;
      Q('cek').onclick = e => sibuk(e.target, async () => {
        const [adaArr, rapBelum, siswa, kelas] = await Promise.all([
          Promise.all(KATEGORI.map(k => adaData(k[0], p))),
          adaData('rapor', p, ['status', 'in', ['draf', 'diperiksa']]),
          DB.list('siswa', { all: true }), DB.list('kelas', { all: true })
        ]);
        const cek = KATEGORI.map((k, i) => ({ kode: k[0], label: k[1], wajib: k[2], ada: adaArr[i] }));
        const tanpaKelas = siswa.filter(s => StatusAkademik.stSiswa(s) === 'AKTIF' && !String(s.kelas || '').trim()).length, tanpaWali = kelas.filter(k => !k.waliId).length;
        const kurangWajib = cek.filter(c => c.wajib && !c.ada).length + (rapBelum ? 1 : 0);
        Q('hasil').innerHTML = `<table class="tbl"><thead><tr><th>Pemeriksaan</th><th>Status</th></tr></thead><tbody>
          ${cek.map(c => `<tr><td>${esc(c.label)}${c.wajib ? '' : ' <span class="hint">(opsional)</span>'}</td><td>${c.ada ? '<span class="lencana st-aktif">Ada data</span>' : `<span class="lencana ${c.wajib ? 'st-ditutup' : 'st-selesai'}">Belum ada data</span>`}</td></tr>`).join('')}
          <tr><td>Rapor sudah diterbitkan semua</td><td>${rapBelum ? '<span class="lencana st-ditutup">Masih ada rapor draf/diperiksa</span> <a class="btn2" href="' + ROOT + 'ADMIN/akademik/rapor.html">Buka Penerbitan Rapor</a>' : '<span class="lencana st-aktif">Tidak ada yang tertunda</span>'}</td></tr>
          <tr><td>Data siswa lengkap (punya kelas)</td><td>${tanpaKelas ? `<span class="lencana st-selesai">${tanpaKelas} siswa tanpa kelas</span>` : '<span class="lencana st-aktif">Lengkap</span>'}</td></tr>
          <tr><td>Kelas memiliki wali kelas</td><td>${tanpaWali ? `<span class="lencana st-selesai">${tanpaWali} kelas tanpa wali</span>` : '<span class="lencana st-aktif">Lengkap</span>'}</td></tr></tbody></table>
          <p class="hint">Keberadaan data diperiksa per kategori (satu dokumen contoh). Kelengkapan per siswa/kelas ada di Monitoring.</p>
          <label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="setuju"> <span>Saya telah memeriksa hasil di atas dan menyetujui penutupan ${esc(nama(p))}.</span></label>
          <div class="alat"><button class="btn bahaya" id="tt" disabled>Tutup semester dan arsipkan</button></div>`;
        const tt = Q('tt'), st = Q('setuju');
        st.onchange = () => { tt.disabled = !st.checked || aktifSekarang; };
        tt.onclick = async ev => {
          let alasan = '';
          if (kurangWajib) {
            const a = await SAKTIUI.prompt(`Ada ${kurangWajib} pemeriksaan wajib yang belum lengkap. Tuliskan alasan tetap menutup (minimal 10 karakter):`, { judul: 'Tutup meski belum lengkap', ok: 'Tutup semester' });
            if (a == null) return;
            if (String(a).trim().length < 10) return toast('Alasan minimal 10 karakter.', false);
            alasan = String(a).trim();
          } else if (!await SAKTIUI.confirm(`Tutup dan arsipkan ${nama(p)}? Data periode ini dikunci.`, { judul: 'Tutup semester', ok: 'Ya, tutup', bahaya: true })) return;
          await sibuk(ev.target, async () => {
            const t = Date.now(), b = fs.batch();
            const ringkas = { pemeriksaan: cek.map(c => ({ kode: c.kode, ada: c.ada })), raporBelumTerbit: !!rapBelum, siswaTanpaKelas: tanpaKelas, kelasTanpaWali: tanpaWali };
            b.set(ref(p.id), { status: 'ditutup', ditutupPada: t, ditutupOleh: ME.uid, ditutupOlehNama: ME.nama || '', ringkasanArsip: ringkas, alasanBelumLengkap: alasan, updatedAt: t, diperbarui: t }, { merge: true });
            b.set(fs.collection('log_perubahan').doc(), logDok('tutup_semester', p.id, { alasanBelumLengkap: alasan, ringkasan: ringkas }));
            await b.commit(); list = await muatList(true); gambar(); toast(nama(p) + ' ditutup dan diarsipkan.');
          });
        };
      });
    };
    gambar();
  }

  /* ================= 4. ARSIP PERIODE ================= */
  async function arsip() {
    const m = Q('main');
    m.innerHTML = judul('Arsip Periode') + '<div class="card">Memuat…</div>';
    let list, log = [];
    try {
      list = (await muatList()).filter(x => x.status === 'ditutup');
      log = (await fs.collection('log_perubahan').orderBy('pada', 'desc').limit(30).get()).docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) { return gagal('Arsip Periode', e); }
    const NAMA_AKSI = { aktifkan_periode: 'Periode diaktifkan', tutup_semester: 'Semester ditutup', buka_kunci_koreksi: 'Kunci dibuka untuk koreksi', buat_tahun_ajaran: 'Tahun ajaran dibuat', buat_periode: 'Periode dibuat' };
    m.innerHTML = judul('Arsip Periode', 'Semester yang sudah ditutup. Data dapat dilihat dan dicetak (hanya baca); tidak ada yang dihapus.') + `
      <div class="card"><h3>Periode terarsip</h3><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Periode</th><th>Ditutup</th><th>Oleh</th><th>Lihat data (hanya baca)</th></tr></thead><tbody>
        ${list.length ? list.map(p => `<tr><td><b>${esc(nama(p))}</b></td><td>${esc(fmtWaktu(p.ditutupPada))}</td><td>${esc(p.ditutupOlehNama || '-')}</td>
          <td class="alat">${[['laporan/leger-nilai.html', 'Leger Nilai'], ['laporan/rekap-presensi.html', 'Rekap Presensi'], ['laporan/laporan-siswa.html', 'Laporan Siswa']].map(([h, t]) => `<button class="btn2" data-p="${esc(p.id)}" data-h="${esc(h)}">${t}</button>`).join(' ')}</td></tr>`).join('')
          : '<tr><td colspan="4" class="hint">Belum ada semester yang ditutup.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h3>Riwayat perubahan periode</h3><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Waktu</th><th>Kegiatan</th><th>Periode</th><th>Oleh</th><th>Keterangan</th></tr></thead><tbody>
        ${log.length ? log.map(l => `<tr><td>${esc(fmtWaktu(l.pada))}</td><td>${esc(NAMA_AKSI[l.aksi] || l.aksi)}</td><td>${esc(l.objekId || '')}</td><td>${esc(l.olehNama || '')}</td><td>${esc((l.rinci && (l.rinci.alasan || l.rinci.alasanBelumLengkap)) || '')}</td></tr>`).join('') : '<tr><td colspan="5" class="hint">Belum ada catatan.</td></tr>'}</tbody></table></div></div>`;
    m.onclick = e => {
      const b = e.target.closest('button[data-p]'); if (!b) return;
      const p = list.find(x => x.id === b.dataset.p); if (!p) return;
      Periode.setLihat({ ta: p.ta, sem: p.sem });
      if (typeof isiPeriodeTopbar === 'function') isiPeriodeTopbar();
      const u = ROOT + 'ADMIN/' + b.dataset.h;
      window.SAKTIRouter ? window.SAKTIRouter.go(u) : (location.href = u);
    };
  }

  return { periode, persiapan, tutup, arsip, aktifkan };
})();
