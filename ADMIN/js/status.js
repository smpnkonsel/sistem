/* =====================================================
   ADMIN — STATUS & RIWAYAT SISWA/GURU, ALUMNI, GURU PENGGANTI, PENEMPATAN SISWA PER PERIODE
   Pemakaian di HTML:
     Boot(()=>{AdmStatus.siswa()})        Data Master > Status dan Riwayat Siswa
     Boot(()=>{AdmStatus.guru()})         Data Master > Status dan Riwayat Guru
     Boot(()=>{AdmStatus.alumni()})       Data Master > Alumni
     Boot(()=>{AdmStatus.pengganti()})    Akademik > Guru Pengganti
   Dipakai juga oleh periode.js lewat window.StatusAkademik (snapshot & penerapan rencana penempatan).

   MODEL
   - Identitas master tidak pernah dihapus/dibuat ulang: siswa = sagu_siswa/{NIS}, guru = sagu_users/{uid}
     (+ sagu_guru/{guruDocId}). Status: siswa AKTIF|PINDAH|LULUS|KELUAR|NONAKTIF; guru AKTIF|PENSIUN|PINDAH|CUTI|NONAKTIF.
   - Riwayat: sagu_status_riwayat (tambah-saja): objek, objekId, statusSebelum, statusBaru, tglPerubahan,
     tglEfektif, alasan, oleh. Nilai, presensi, tugas, ujian, rapor, jurnal TIDAK disentuh (tetap mencatat NIS/guruId).
   - Siswa keluar dari kelas aktif => kelas dikosongkan (kelasTerakhir disimpan) sehingga otomatis hilang dari daftar
     kelas guru/presensi/nilai periode berjalan; riwayatnya tetap di dokumen lama dan di sagu_siswa_periode.
   - Tanggal efektif di masa depan disimpan sebagai statusRencana dan diterapkan otomatis saat Admin membuka halaman ini
     (atau saat periode diaktifkan).
   - Penempatan per periode: sagu_siswa_periode/{periodeId}_{NIS} dan sagu_kelas_periode/{periodeId}_{kelas}.
===================================================== */
const StatusAkademik = (() => {
  const ST_SISWA = ['AKTIF', 'PINDAH', 'LULUS', 'KELUAR', 'NONAKTIF'];
  const ST_GURU = ['AKTIF', 'PENSIUN', 'PINDAH', 'CUTI', 'NONAKTIF'];
  const GURU_AKUN_MATI = ['PENSIUN', 'PINDAH', 'NONAKTIF'];     // CUTI: akun tetap, penugasan tetap (hanya dicatat)
  const idk = (...p) => p.join('_').replace(/[\/\s]+/g, '-');
  // hariIni(): fungsi pusat util.js (WITA)
  const stSiswa = x => String(x.status || 'AKTIF').toUpperCase();
  const stGuru = x => String(x.statusGuru || (x.aktif === false ? 'NONAKTIF' : 'AKTIF')).toUpperCase();
  const potong = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };

  const riwayatDok = (objek, x, sebelum, baru, tglEfektif, alasan) => ({
    objek, objekId: x.id, nama: x.nama || '', statusSebelum: sebelum, statusBaru: baru,
    tglPerubahan: Date.now(), tglEfektif, alasan: alasan || '', oleh: ME.uid, olehNama: ME.nama || '',
    periodeId: AKTIF.periodeId || '', kelas: x.kelas || x.kelasTerakhir || ''
  });
  const cekInput = ({ status, tglEfektif, alasan }, daftar) => {
    if (!daftar.includes(status)) throw Error('Status tidak dikenal.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglEfektif || '')) throw Error('Tanggal efektif wajib diisi.');
    if (String(alasan || '').trim().length < 3) throw Error('Alasan wajib diisi.');
  };

  /* ---------- SISWA ---------- */
  // Menerapkan perubahan status siswa. Mengembalikan 'diterapkan' atau 'dijadwalkan'.
  async function ubahStatusSiswa(s, o) {
    cekInput(o, ST_SISWA);
    const sebelum = stSiswa(s), t = Date.now();
    if (o.tglEfektif > hariIni()) {       // belum waktunya: simpan rencana
      await fs.collection('siswa').doc(String(s.id)).set({ statusRencana: { status: o.status, tglEfektif: o.tglEfektif, alasan: o.alasan, nonaktifkanAkun: !!o.nonaktifkanAkun } }, { merge: true });
      return 'dijadwalkan';
    }
    const b = fs.batch(), keluarKelas = o.status !== 'AKTIF';
    const doc = {
      status: o.status, statusTglEfektif: o.tglEfektif, statusAlasan: o.alasan, statusRencana: null, diperbaruiPada: t,
      ...(keluarKelas ? { kelasTerakhir: s.kelas || s.kelasTerakhir || '', kelas: '' } : {}),
      ...(o.status === 'LULUS' ? { alumni: true, lulusPeriodeId: AKTIF.periodeId || '', lulusTanggal: o.tglEfektif } : { alumni: false })
    };
    b.set(fs.collection('siswa').doc(String(s.id)), doc, { merge: true });
    // akses akun siswa
    const mati = ['PINDAH', 'KELUAR', 'NONAKTIF'].includes(o.status) || (o.status === 'LULUS' && o.nonaktifkanAkun !== false);
    const us = (await DB.list('users', { all: true })).filter(u => u.role === 'siswa' && String(u.nis) === String(s.nis || s.id));
    us.forEach(u => b.set(fs.collection('users').doc(u.id), { aktif: !mati, diperbaruiPada: t }, { merge: true }));
    // akhiri keanggotaan pada periode berjalan (riwayat penempatan tetap ada)
    if (keluarKelas && AKTIF.periodeId) {
      b.set(fs.collection('siswa_periode').doc(AKTIF.periodeId + '_' + s.id),
        { nis: String(s.id), nama: s.nama || '', kelas: s.kelas || s.kelasTerakhir || '', periodeId: AKTIF.periodeId, ta: AKTIF.ta, sem: AKTIF.sem, keanggotaanBerakhir: o.tglEfektif, statusAkhir: o.status, diperbarui: t }, { merge: true });
    }
    b.set(fs.collection('status_riwayat').doc(), riwayatDok('siswa', { id: s.id, nama: s.nama, kelas: s.kelas, kelasTerakhir: s.kelasTerakhir }, sebelum, o.status, o.tglEfektif, o.alasan));
    await b.commit();
    return 'diterapkan';
  }

  /* ---------- GURU ---------- */
  async function ubahStatusGuru(u, o) {
    cekInput(o, ST_GURU);
    const sebelum = stGuru(u), t = Date.now();
    if (o.tglEfektif > hariIni()) {
      await fs.collection('users').doc(u.id).set({ statusRencana: { status: o.status, tglEfektif: o.tglEfektif, alasan: o.alasan } }, { merge: true });
      return 'dijadwalkan';
    }
    const b = fs.batch(), mati = GURU_AKUN_MATI.includes(o.status), akhiri = o.status !== 'AKTIF' && o.status !== 'CUTI';
    b.set(fs.collection('users').doc(u.id), { statusGuru: o.status, statusTglEfektif: o.tglEfektif, statusAlasan: o.alasan, statusRencana: null, aktif: !mati, diperbaruiPada: t }, { merge: true });
    if (u.guruDocId) b.set(fs.collection('guru').doc(String(u.guruDocId)), { status: o.status, statusTglEfektif: o.tglEfektif, statusAlasan: o.alasan, diperbaruiPada: t }, { merge: true });
    if (akhiri) {     // akhiri penugasan (riwayat mengajar dipertahankan) & lepas wali kelas
      const [pn, kl] = await Promise.all([DB.list('penugasan', { all: true }), DB.list('kelas', { all: true })]);
      pn.filter(x => x.guruId === u.id && x.ta === AKTIF.ta && (AKTIF.sem === 'Ganjil' || x.sem !== 'Ganjil') && x.status !== 'berakhir')
        .forEach(x => b.set(fs.collection('penugasan').doc(x.id), { status: 'berakhir', berakhirPada: o.tglEfektif, berakhirAlasan: o.status }, { merge: true }));
      kl.filter(k => k.waliId && (k.waliId === u.id || k.waliId === u.guruDocId))
        .forEach(k => b.set(fs.collection('kelas').doc(k.id), { waliId: '', wali: '', waliSebelumnya: { id: u.id, nama: u.nama || '', berakhirPada: o.tglEfektif } }, { merge: true }));
    }
    b.set(fs.collection('status_riwayat').doc(), riwayatDok('guru', { id: u.id, nama: u.nama }, sebelum, o.status, o.tglEfektif, o.alasan));
    await b.commit();
    if (akhiri || mati) await syncAkses().catch(() => {});      // hak akses guru mengikuti penugasan terbaru
    return 'diterapkan';
  }
  // Rencana berstatus tanggal efektif yang sudah tiba.
  async function terapkanJatuhTempo() {
    let n = 0; const h = hariIni();
    const [ss, us] = await Promise.all([DB.list('siswa', { all: true }), DB.list('users', { all: true })]);
    for (const s of ss.filter(x => x.statusRencana && x.statusRencana.tglEfektif <= h)) { await ubahStatusSiswa(s, s.statusRencana); n++; }
    for (const u of us.filter(x => x.role === 'guru' && x.statusRencana && x.statusRencana.tglEfektif <= h)) { await ubahStatusGuru(u, u.statusRencana); n++; }
    return n;
  }

  /* ---------- PENEMPATAN SISWA PER PERIODE ---------- */
  // Catat penempatan siswa AKTIF + wali kelas untuk sebuah periode bila belum tercatat (idempoten).
  async function snapshotPeriode(p) {
    const [ss, kl, ada] = await Promise.all([
      DB.list('siswa', { all: true, paksa: true }), DB.list('kelas', { all: true }),
      fs.collection('siswa_periode').where('periodeId', '==', p.id).get()
    ]);
    const sudah = new Set(ada.docs.map(d => d.id)), t = Date.now(), tulis = [];
    ss.filter(s => stSiswa(s) === 'AKTIF' && String(s.kelas || '').trim()).forEach(s => {
      const id = p.id + '_' + s.id; if (sudah.has(id)) return;
      tulis.push([fs.collection('siswa_periode').doc(id), { nis: String(s.id), nama: s.nama || '', jk: s.jk || '', kelas: s.kelas, periodeId: p.id, ta: p.ta, sem: p.sem, status: 'AKTIF', sumber: 'snapshot', createdAt: t, updatedAt: t }]);
    });
    const jumlah = {}; ss.filter(s => stSiswa(s) === 'AKTIF').forEach(s => { jumlah[s.kelas] = (jumlah[s.kelas] || 0) + 1; });
    kl.forEach(k => tulis.push([fs.collection('kelas_periode').doc(idk(p.id, k.nama || k.id)), { kelas: k.nama || k.id, kelasId: k.id, waliId: k.waliId || '', wali: k.wali || '', jumlahSiswa: jumlah[k.nama] || 0, periodeId: p.id, ta: p.ta, sem: p.sem, createdAt: t, updatedAt: t }]));
    for (const grup of potong(tulis, 400)) { const b = fs.batch(); grup.forEach(([r, d]) => b.set(r, d, { merge: true })); await b.commit(); }
    return tulis.length;
  }
  // Menerapkan rencana penempatan periode tujuan (dapat diulang: hanya yang belum diterapkan).
  async function terapkanRencana(p) {
    const q = await fs.collection('siswa_periode').where('periodeId', '==', p.id).get();
    const rencana = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.status === 'RENCANA' && !x.diterapkan);
    const ss = new Map((await DB.list('siswa', { all: true, paksa: true })).map(s => [String(s.id), s]));
    let n = 0; const gagal = [];
    for (const r of rencana) {
      const s = ss.get(String(r.nis)); if (!s) { gagal.push(r.nis + ': siswa tidak ditemukan'); continue; }
      try {
        if (r.keputusan === 'NAIK' || r.keputusan === 'TINGGAL') {
          const b = fs.batch(), t = Date.now();
          b.set(fs.collection('siswa').doc(String(s.id)), { kelas: r.kelas, diperbaruiPada: t }, { merge: true });
          b.set(fs.collection('siswa_periode').doc(r.id), { status: 'AKTIF', diterapkan: true, diterapkanPada: t, updatedAt: t }, { merge: true });
          b.set(fs.collection('status_riwayat').doc(), { ...riwayatDok('siswa', { id: s.id, nama: s.nama, kelas: s.kelas }, stSiswa(s), stSiswa(s), p.tglMulai || hariIni(), r.keputusan === 'NAIK' ? 'Naik kelas ke ' + r.kelas : 'Tinggal kelas di ' + r.kelas), objek: 'penempatan' });
          await b.commit();
        } else {
          const st = { PINDAH: 'PINDAH', LULUS: 'LULUS', KELUAR: 'KELUAR' }[r.keputusan];
          if (!st) throw Error('Keputusan tidak dikenal');
          await ubahStatusSiswa(s, { status: st, tglEfektif: hariIni(), alasan: 'Keputusan persiapan semester ' + p.id });
          await fs.collection('siswa_periode').doc(r.id).set({ status: st, diterapkan: true, diterapkanPada: Date.now() }, { merge: true });
        }
        n++;
      } catch (e) { gagal.push(r.nis + ': ' + (e.message || e)); }
    }
    return { n, gagal };
  }
  return { ST_SISWA, ST_GURU, ubahStatusSiswa, ubahStatusGuru, terapkanJatuhTempo, snapshotPeriode, terapkanRencana, stSiswa, stGuru, hariIni, idk };
})();
window.StatusAkademik = StatusAkademik;

const AdmStatus = (() => {
  const S = StatusAkademik;
  const gagal = (t, e) => { Q('main').innerHTML = `<h1>${t}</h1><div class="card"><p>Gagal memuat: ${esc(e.message || e)}</p></div>`; };
  const sibuk = async (b, fn) => { const a = b.textContent; b.disabled = true; b.textContent = 'Memproses…'; try { await fn(); } catch (x) { toast('Gagal: ' + (x.message || x), false); } finally { b.disabled = false; b.textContent = a; } };
  const lenc = (st) => `<span class="lencana ${st === 'AKTIF' ? 'st-aktif' : (st === 'CUTI' ? 'st-selesai' : 'st-ditutup')}">${esc(st)}</span>`;
  const waktu = t => t ? new Date(t).toLocaleDateString('id-ID', { dateStyle: 'medium' }) : '-';
  const opsi = (arr, cur) => arr.map(v => `<option${v === cur ? ' selected' : ''}>${v}</option>`).join('');

  async function riwayatTabel(objekId) {
    const q = await fs.collection('status_riwayat').where('objekId', '==', String(objekId)).get();
    const r = q.docs.map(d => d.data()).sort((a, b) => (b.tglPerubahan || 0) - (a.tglPerubahan || 0));
    return r.length ? `<table class="tbl"><thead><tr><th>Dicatat</th><th>Efektif</th><th>Dari</th><th>Menjadi</th><th>Alasan</th><th>Oleh</th></tr></thead><tbody>${r.map(x => `<tr><td>${esc(waktu(x.tglPerubahan))}</td><td>${esc(x.tglEfektif || '-')}</td><td>${esc(x.statusSebelum)}</td><td>${esc(x.statusBaru)}</td><td>${esc(x.alasan)}</td><td>${esc(x.olehNama)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Belum ada riwayat perubahan.</p>';
  }

  /* ---------- Status dan Riwayat Siswa (termasuk massal & pindah kelas) ---------- */
  async function pindahKelas(daftar, kelas, tgl, alasan) {
    const us = (await DB.list('users', { all: true })).filter(u => u.role === 'siswa');
    let n = 0; const gagal = [];
    for (let i = 0; i < daftar.length; i += 80) {          // batas batch Firestore 500
      const grup = daftar.slice(i, i + 80), b = fs.batch(), t = Date.now();
      grup.forEach(s => {
        b.set(fs.collection('siswa').doc(String(s.id)), { kelas, diperbaruiPada: t }, { merge: true });
        us.filter(u => String(u.nis) === String(s.nis || s.id) && u.kelas !== undefined)
          .forEach(u => b.set(fs.collection('users').doc(u.id), { kelas, diperbaruiPada: t }, { merge: true }));
        if (AKTIF.periodeId) b.set(fs.collection('siswa_periode').doc(AKTIF.periodeId + '_' + s.id),
          { nis: String(s.id), nama: s.nama || '', kelas, periodeId: AKTIF.periodeId, ta: AKTIF.ta, sem: AKTIF.sem, status: 'AKTIF', updatedAt: t }, { merge: true });
        b.set(fs.collection('status_riwayat').doc(), {
          objek: 'penempatan', objekId: s.id, nama: s.nama || '', statusSebelum: 'Kelas ' + (s.kelas || '-'), statusBaru: 'Kelas ' + kelas,
          tglPerubahan: t, tglEfektif: tgl, alasan, oleh: ME.uid, olehNama: ME.nama || '', periodeId: AKTIF.periodeId || '', kelas
        });
      });
      try { await b.commit(); n += grup.length; } catch (e) { gagal.push(e.message || String(e)); }
    }
    if (typeof syncAkses === 'function') await syncAkses().catch(() => {});
    return { n, gagal };
  }

  async function siswa() {
    const m = Q('main'), judul = '<h1>Status dan Riwayat Siswa</h1>';
    m.innerHTML = judul + '<div class="card">Memuat…</div>';
    let list, kelasList;
    const muat = async () => { list = await DB.list('siswa', { all: true, paksa: true }); };
    try {
      await S.terapkanJatuhTempo(); await muat();
      kelasList = (await DB.list('kelas', { all: true })).map(k => k.nama || k.id).sort((a, b) => a.localeCompare(b, 'id'));
    } catch (e) { m.innerHTML = judul + `<div class="card">Gagal memuat: ${esc(e.message || e)}</div>`; return; }

    let q = '', fk = '', fst = '', proses = false;
    const pilih = new Set();
    const opsi = (a, cur) => a.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v)}</option>`).join('');
    const tampil = () => list.filter(s => (!fk || s.kelas === fk) && (!fst || S.stSiswa(s) === fst) && (!q || `${s.nama} ${s.nis || s.id}`.toLowerCase().includes(q)))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
    const terpilih = () => list.filter(s => pilih.has(String(s.id)));

    const hitung = () => {
      Q('jml').textContent = pilih.size + ' siswa dipilih';
      Q('massal').hidden = !pilih.size;
      const a = tampil(); Q('semua').checked = !!a.length && a.every(s => pilih.has(String(s.id)));
      m.querySelectorAll('[data-massal]').forEach(b => { b.disabled = !pilih.size; });
    };
    const baris = () => {
      Q('isi').innerHTML = tampil().map(s => `<tr><td><input type="checkbox" class="cek" value="${esc(s.id)}"${pilih.has(String(s.id)) ? ' checked' : ''}></td><td>${esc(s.nis || s.id)}</td><td>${esc(s.nama)}</td><td>${esc(s.kelas || (s.kelasTerakhir ? '(' + s.kelasTerakhir + ')' : '-'))}</td><td><span class="lencana ${S.stSiswa(s) === 'AKTIF' ? 'st-aktif' : 'st-ditutup'}">${S.stSiswa(s)}</span>${s.statusRencana ? ` <span class="hint">dijadwalkan ${esc(s.statusRencana.status)} ${esc(s.statusRencana.tglEfektif)}</span>` : ''}</td>
        <td class="sm-aksi"><button class="btn2" data-satu="${esc(s.id)}">Ubah</button> <button class="btn2" data-riw="${esc(s.id)}">Riwayat</button></td></tr>`).join('') || '<tr><td colspan="6" class="hint">Tidak ada data.</td></tr>';
      hitung();
    };

    const css = `<style>
      .sm-bar{display:grid;grid-template-columns:minmax(0,1fr) 160px 160px;gap:10px}.sm-bar>*{width:100%;min-width:0;margin:0}
      .sm-pilih{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:14px 0}.sm-pilih label{display:flex;align-items:center;gap:8px}
      .sm-aksiMassal{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:20px;margin:0 0 16px;padding:14px 0;border-block:1px solid rgba(120,135,170,.3)}
      .sm-aksiMassal[hidden]{display:none}.sm-aksiMassal h3{margin:0 0 8px}
      .sm-gulir{max-height:62vh;overflow:auto}.sm-tbl{width:100%}.sm-tbl td,.sm-tbl th{padding:7px 10px!important;vertical-align:middle}
      .sm-tbl thead th{position:sticky;top:0;z-index:1;background:#cfdef3;color:#111827}
      .sm-tbl input[type=checkbox]{width:18px;height:18px;margin:0}.sm-aksi{white-space:nowrap}.sm-aksi .btn2{padding:5px 12px!important;margin:0 4px 0 0;box-shadow:none;border:1px solid rgba(120,135,170,.4)}
      @media(max-width:640px){.sm-bar{grid-template-columns:1fr 1fr}.sm-bar input{grid-column:1/-1}}</style>`;
    m.innerHTML = `${css}${judul}<p class="hint">Centang siswa, lalu pilihan pindah kelas dan ubah status muncul di atas tabel. Data lama tidak dihapus.</p>
      <div class="card"><div class="sm-bar"><input id="cari" placeholder="Cari nama atau NIS"><select id="fk"><option value="">Semua kelas</option>${opsi(kelasList)}</select><select id="fs"><option value="">Semua status</option>${opsi(S.ST_SISWA)}</select></div>
        <div class="sm-pilih"><label><input type="checkbox" id="semua"> Pilih semua yang tampil</label><b id="jml"></b></div>
        <div class="sm-aksiMassal" id="massal" hidden>
          <form id="fpk" class="fm"><h3>Pindah kelas</h3><label>Kelas tujuan<select name="kelas" required><option value="">— pilih —</option>${opsi(kelasList)}</select></label>
            <label>Alasan<input name="alasan" required minlength="3" value="Pindah kelas"></label><div class="alat"><button class="btn" data-massal>Pindahkan</button></div></form>
          <form id="fu" class="fm"><h3>Ubah status</h3><label>Status baru<select name="status">${opsi(S.ST_SISWA)}</select></label>
            <label>Tanggal efektif<input type="date" name="tgl" value="${S.hariIni()}" required></label><label>Alasan<input name="alasan" required minlength="3"></label>
            <label style="display:flex;gap:8px"><input type="checkbox" name="akun" checked> Nonaktifkan akun siswa yang lulus</label><div class="alat"><button class="btn" data-massal>Ubah status</button></div></form>
        </div>
        <div class="sm-gulir"><table class="tbl sm-tbl"><thead><tr><th></th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="isi"></tbody></table></div></div><div id="panel"></div>`;

    Q('cari').oninput = e => { q = e.target.value.toLowerCase(); baris(); };
    Q('fk').onchange = e => { fk = e.target.value; pilih.clear(); baris(); };
    Q('fs').onchange = e => { fst = e.target.value; pilih.clear(); baris(); };
    m.onchange = e => {
      if (e.target.id === 'semua') { tampil().forEach(s => e.target.checked ? pilih.add(String(s.id)) : pilih.delete(String(s.id))); baris(); }
      else if (e.target.classList.contains('cek')) { e.target.checked ? pilih.add(e.target.value) : pilih.delete(e.target.value); hitung(); }
    };
    m.onclick = async e => {
      const b = e.target.closest('button[data-satu],button[data-riw]'); if (!b) return;
      if (b.dataset.satu) { pilih.clear(); pilih.add(b.dataset.satu); baris(); Q('massal').scrollIntoView({ behavior: 'smooth' }); return; }
      const h = await fs.collection('status_riwayat').where('objekId', '==', b.dataset.riw).get();
      const r = h.docs.map(d => d.data()).sort((a, c) => c.tglPerubahan - a.tglPerubahan);
      Q('panel').innerHTML = `<div class="card"><h3>Riwayat</h3>${r.length ? `<table class="tbl"><tbody>${r.map(x => `<tr><td>${esc(x.tglEfektif)}</td><td>${esc(x.statusSebelum)} ke ${esc(x.statusBaru)}</td><td>${esc(x.alasan)}</td><td>${esc(x.olehNama)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Belum ada riwayat.</p>'}</div>`;
      Q('panel').scrollIntoView({ behavior: 'smooth' });
    };

    const jalankan = async (form, sasaran, pesan, kerja) => {
      if (proses) return;
      if (!sasaran.length) return toast('Tidak ada siswa yang perlu diubah.', false);
      const nama = sasaran.slice(0, 5).map(s => s.nama).join(', ') + (sasaran.length > 5 ? ', dan lainnya' : '');
      if (!await SAKTIUI.confirm(`${pesan} untuk ${sasaran.length} siswa (${nama})?`, { judul: 'Konfirmasi', ok: 'Ya, simpan', bahaya: true })) return;
      const bt = form.querySelector('.btn'), teks = bt.textContent; proses = true; bt.disabled = true; bt.textContent = 'Memproses…';
      try {
        const { n, gagal } = await kerja();
        await muat(); pilih.clear(); baris();
        toast(n + ' siswa diproses' + (gagal.length ? '; gagal: ' + gagal.slice(0, 3).join(' | ') : ''), !gagal.length);
      } catch (x) { toast('Gagal: ' + (x.message || x), false); }
      finally { proses = false; bt.textContent = teks; hitung(); }
    };

    Q('fpk').onsubmit = ev => {
      ev.preventDefault(); const f = new FormData(ev.target), kelas = f.get('kelas');
      const sasaran = terpilih().filter(s => S.stSiswa(s) === 'AKTIF' && s.kelas !== kelas);
      jalankan(ev.target, sasaran, `Pindahkan ke ${kelas}`, () => pindahKelas(sasaran, kelas, S.hariIni(), f.get('alasan')));
    };
    Q('fu').onsubmit = ev => {
      ev.preventDefault(); const f = new FormData(ev.target), status = f.get('status');
      const o = { status, tglEfektif: f.get('tgl'), alasan: f.get('alasan'), nonaktifkanAkun: f.get('akun') === 'on' };
      const sasaran = terpilih().filter(s => S.stSiswa(s) !== status);
      jalankan(ev.target, sasaran, `Ubah status menjadi ${status}`, async () => {
        let n = 0; const gagal = [];
        for (const s of sasaran) { try { await S.ubahStatusSiswa(s, o); n++; } catch (e) { gagal.push(s.nama + ': ' + (e.message || e)); } }
        return { n, gagal };
      });
    };
    baris();
  }

  /* ---------- Status dan Riwayat Guru ---------- */
  async function guru() {
    const m = Q('main'); m.innerHTML = '<h1>Status dan Riwayat Guru</h1><div class="card">Memuat…</div>';
    let us, pn, kl;
    try { await S.terapkanJatuhTempo(); [us, pn, kl] = await Promise.all([DB.list('users', { all: true }), DB.list('penugasan', { all: true }), DB.list('kelas', { all: true })]); } catch (e) { return gagal('Status dan Riwayat Guru', e); }
    const gr = us.filter(u => u.role === 'guru').sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
    const butuh = () => {
      const bk = pn.filter(x => x.ta === AKTIF.ta && pnBerlaku(x) && x.status === 'berakhir' && x.jenis !== 'wali_siswa');
      const wk = kl.filter(k => !k.waliId && k.waliSebelumnya);
      return { bk, wk };
    };
    const gambar = () => {
      const { bk, wk } = butuh();
      m.innerHTML = `<h1>Status dan Riwayat Guru</h1><p class="hint">Pensiun/pindah/nonaktif mengakhiri penugasan sesuai tanggal efektif; jurnal, nilai, dan presensi lama tetap atas nama guru tersebut.</p>
        ${bk.length || wk.length ? `<div class="card"><h3>Perlu guru pengganti</h3><p>${bk.length} penugasan mengajar dan ${wk.length} wali kelas belum memiliki pengganti. <a class="btn2" href="${ROOT}ADMIN/akademik/guru-pengganti.html">Tetapkan guru pengganti</a></p></div>` : ''}
        <div class="card"><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Nama</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        ${gr.map(u => `<tr><td>${esc(u.nama)}</td><td>${lenc(S.stGuru(u))}${u.statusRencana ? ' <span class="hint">dijadwalkan ' + esc(u.statusRencana.status) + ' ' + esc(u.statusRencana.tglEfektif) + '</span>' : ''}</td><td class="alat"><button class="btn2" data-a="ubah" data-id="${esc(u.id)}">Ubah status</button> <button class="btn2" data-a="riw" data-id="${esc(u.id)}">Riwayat</button></td></tr>`).join('') || '<tr><td colspan="3" class="hint">Belum ada akun guru.</td></tr>'}</tbody></table></div></div><div id="panel"></div>`;
    };
    gambar();
    m.onclick = async e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const u = gr.find(x => x.id === b.dataset.id); if (!u) return;
      if (b.dataset.a === 'riw') { Q('panel').innerHTML = `<div class="card"><h3>Riwayat ${esc(u.nama)}</h3>${await riwayatTabel(u.id)}</div>`; return; }
      Q('panel').innerHTML = `<div class="card"><h3>Ubah status: ${esc(u.nama)} (${lenc(S.stGuru(u))})</h3>
        <form id="fu" class="fm"><label>Status baru<select name="status">${opsi(S.ST_GURU, S.stGuru(u))}</select></label>
        <label>Tanggal efektif<input type="date" name="tglEfektif" value="${S.hariIni()}" required></label>
        <label>Alasan<input name="alasan" required minlength="3"></label>
        <p class="hint">Pensiun/Pindah/Nonaktif: akun dinonaktifkan, penugasan diakhiri, wali kelas dilepas. Cuti: hanya dicatat.</p>
        <div class="alat"><button class="btn">Simpan perubahan</button></div></form></div>`;
      Q('fu').onsubmit = async ev => {
        ev.preventDefault(); const f = new FormData(ev.target), bt = ev.target.querySelector('.btn');
        const o = { status: f.get('status'), tglEfektif: f.get('tglEfektif'), alasan: f.get('alasan') };
        if (o.status === S.stGuru(u)) return toast('Status belum berubah.', false);
        if (!await SAKTIUI.confirm(`Ubah status ${u.nama} menjadi ${o.status} efektif ${o.tglEfektif}?`, { judul: 'Ubah status guru', ok: 'Ya, simpan', bahaya: !['AKTIF', 'CUTI'].includes(o.status) })) return;
        await sibuk(bt, async () => { const h = await S.ubahStatusGuru(u, o); [us, pn, kl] = await Promise.all([DB.list('users', { all: true, paksa: true }), DB.list('penugasan', { all: true, paksa: true }), DB.list('kelas', { all: true, paksa: true })]); const i = gr.findIndex(x => x.id === u.id); const baru = us.find(x => x.id === u.id); if (i >= 0 && baru) gr[i] = baru; gambar(); toast(h === 'dijadwalkan' ? 'Dijadwalkan.' : 'Status diperbarui.'); });
      };
    };
  }

  /* ---------- Alumni ---------- */
  async function alumni() {
    const m = Q('main'); m.innerHTML = '<h1>Alumni</h1><div class="card">Memuat…</div>';
    let ss; try { ss = (await DB.list('siswa', { all: true })).filter(s => S.stSiswa(s) === 'LULUS'); } catch (e) { return gagal('Alumni', e); }
    ss.sort((a, b) => String(b.lulusTanggal || '').localeCompare(String(a.lulusTanggal || '')) || String(a.nama).localeCompare(String(b.nama), 'id'));
    m.innerHTML = `<h1>Alumni</h1><p class="hint">Siswa yang lulus. Riwayat kelas dan rapor tetap tersimpan.</p><div class="card"><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>NIS</th><th>Nama</th><th>Kelas terakhir</th><th>Tanggal lulus</th><th>Riwayat</th></tr></thead><tbody>
      ${ss.map(s => `<tr><td>${esc(s.nis || s.id)}</td><td>${esc(s.nama)}</td><td>${esc(s.kelasTerakhir || '-')}</td><td>${esc(s.lulusTanggal || s.statusTglEfektif || '-')}</td><td><button class="btn2" data-id="${esc(s.id)}">Riwayat kelas</button></td></tr>`).join('') || '<tr><td colspan="5" class="hint">Belum ada alumni.</td></tr>'}</tbody></table></div></div><div id="panel"></div>`;
    m.onclick = async e => {
      const b = e.target.closest('button[data-id]'); if (!b) return;
      const q = await fs.collection('siswa_periode').where('nis', '==', b.dataset.id).get();
      const r = q.docs.map(d => d.data()).sort((a, c) => String(a.periodeId).localeCompare(String(c.periodeId)));
      Q('panel').innerHTML = `<div class="card"><h3>Riwayat kelas</h3>${r.length ? `<table class="tbl"><thead><tr><th>Periode</th><th>Kelas</th><th>Status</th></tr></thead><tbody>${r.map(x => `<tr><td>${esc(Periode.label(x.ta, x.sem))}</td><td>${esc(x.kelas)}</td><td>${esc(x.statusAkhir || x.status)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Belum ada riwayat penempatan tercatat (dicatat sejak Fase 2).</p>'}</div>`;
    };
  }

  /* ---------- Guru Pengganti ---------- */
  async function pengganti() {
    const m = Q('main'); m.innerHTML = '<h1>Guru Pengganti</h1><div class="card">Memuat…</div>';
    let us, pn, kl;
    try { [us, pn, kl] = await Promise.all([DB.list('users', { all: true, paksa: true }), DB.list('penugasan', { all: true, paksa: true }), DB.list('kelas', { all: true, paksa: true })]); } catch (e) { return gagal('Guru Pengganti', e); }
    const gr = us.filter(u => u.role === 'guru').sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
    const lamaId0 = (gr.find(u => S.stGuru(u) !== 'AKTIF') || gr[0] || {}).id || '';
    let lama = lamaId0;
    const tinggal = id => ({
      mp: pn.filter(x => x.guruId === id && x.ta === AKTIF.ta && pnBerlaku(x) && x.jenis !== 'wali_siswa' && x.status === 'berakhir'),
      wk: kl.filter(k => k.waliSebelumnya && k.waliSebelumnya.id === id && !k.waliId)
    });
    const gambar = () => {
      const t = tinggal(lama), aktif = gr.filter(u => u.id !== lama && S.stGuru(u) === 'AKTIF');
      m.innerHTML = `<h1>Guru Pengganti</h1><p class="hint">Membuat penugasan baru untuk guru pengganti. Nilai dan jurnal lama tetap atas nama guru sebelumnya.</p>
        <div class="card"><label>Guru yang ditinggalkan<select id="lm">${gr.map(u => `<option value="${esc(u.id)}"${u.id === lama ? ' selected' : ''}>${esc(u.nama)} — ${esc(S.stGuru(u))}</option>`).join('')}</select></label></div>
        <div class="card"><h3>Kelas dan mapel yang ditinggalkan</h3>${t.mp.length || t.wk.length ? `<table class="tbl"><tbody>
          ${t.mp.map(x => `<tr><td><input type="checkbox" class="pk" data-j="mp" data-id="${esc(x.id)}" checked></td><td>${esc(x.kelas)}</td><td>${esc(x.mapel)}</td><td class="hint">sampai ${esc(x.berakhirPada || '')}</td></tr>`).join('')}
          ${t.wk.map(k => `<tr><td><input type="checkbox" class="pk" data-j="wk" data-id="${esc(k.id)}" checked></td><td>${esc(k.nama)}</td><td>Wali kelas</td><td class="hint">sampai ${esc(k.waliSebelumnya.berakhirPada || '')}</td></tr>`).join('')}</tbody></table>`
          : '<p class="hint">Tidak ada penugasan berakhir yang menunggu pengganti untuk guru ini. Ubah status guru dulu di Status dan Riwayat Guru.</p>'}</div>
        <div class="card"><form id="fp" class="fm"><label>Guru pengganti<select name="peng" required><option value="">— pilih —</option>${aktif.map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</select></label>
          <label>Tanggal mulai<input type="date" name="mulai" value="${S.hariIni()}" required></label><div class="alat"><button class="btn"${t.mp.length || t.wk.length ? '' : ' disabled'}>Tetapkan guru pengganti</button></div></form></div>`;
      Q('lm').onchange = e => { lama = e.target.value; gambar(); };
      Q('fp').onsubmit = async ev => {
        ev.preventDefault(); const f = new FormData(ev.target), bt = ev.target.querySelector('.btn');
        const pu = gr.find(u => u.id === f.get('peng')); if (!pu) return toast('Pilih guru pengganti.', false);
        const pilih = [...m.querySelectorAll('.pk:checked')].map(c => ({ j: c.dataset.j, id: c.dataset.id }));
        if (!pilih.length) return toast('Pilih minimal satu kelas/mapel.', false);
        await sibuk(bt, async () => {
          const b = fs.batch(), t = Date.now(), lewat = []; let n = 0;
          for (const p of pilih) {
            if (p.j === 'mp') {
              const x = pn.find(y => y.id === p.id);
              const bentrok = pn.some(y => y.ta === AKTIF.ta && pnBerlaku(y) && y.kelas === x.kelas && y.mapel === x.mapel && y.status !== 'berakhir' && y.jenis !== 'wali_siswa' && y.guruId !== pu.id);
              if (bentrok) { lewat.push(x.kelas + ' ' + x.mapel); continue; }
              b.set(fs.collection('penugasan').doc(S.idk('pm', AKTIF.ta, AKTIF.sem, pu.id, x.kelas, x.mapel)), { jenis: 'mapel', guruId: pu.id, guru: pu.nama, kelas: x.kelas, mapel: x.mapel, ta: AKTIF.ta, sem: AKTIF.sem, mulai: f.get('mulai'), penggantiDari: lama, dibuat: t }, { merge: true });
              b.set(fs.collection('penugasan').doc(x.id), { digantiOleh: pu.id, digantiPada: f.get('mulai') }, { merge: true }); n++;
            } else {
              const k = kl.find(y => y.id === p.id);
              b.set(fs.collection('kelas').doc(k.id), { waliId: pu.id, wali: pu.nama, waliMulai: f.get('mulai') }, { merge: true }); n++;
            }
          }
          b.set(fs.collection('log_perubahan').doc(), { aksi: 'guru_pengganti', objek: 'guru', objekId: lama, rinci: { pengganti: pu.id, jumlah: n, dilewati: lewat }, oleh: ME.uid, olehNama: ME.nama || '', pada: t });
          await b.commit(); await syncAkses().catch(() => {});
          [pn, kl] = await Promise.all([DB.list('penugasan', { all: true, paksa: true }), DB.list('kelas', { all: true, paksa: true })]);
          gambar(); toast(n + ' penugasan dibuat' + (lewat.length ? '; dilewati (sudah diambil guru lain): ' + lewat.join(', ') : ''));
        });
      };
    };
    gambar();
  }

  return { siswa, guru, alumni, pengganti };
})();

window.AdmStatus = AdmStatus;