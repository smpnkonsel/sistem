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
  const hariIni = () => new Date().toLocaleDateString('sv-SE');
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

  /* ---------- Status dan Riwayat Siswa ---------- */
  async function siswa() {
    const m = Q('main'); m.innerHTML = '<h1>Status dan Riwayat Siswa</h1><div class="card">Memuat…</div>';
    let list, tertib = 0;
    try { tertib = await S.terapkanJatuhTempo(); list = await DB.list('siswa', { all: true }); } catch (e) { return gagal('Status dan Riwayat Siswa', e); }
    if (tertib) toast(tertib + ' perubahan terjadwal diterapkan');
    let q = '', fst = '';
    const urut = a => [...a].sort((x, y) => String(x.nama).localeCompare(String(y.nama), 'id'));
    const gambar = () => {
      const ada = urut(list).filter(s => (!fst || S.stSiswa(s) === fst) && (!q || (String(s.nama) + ' ' + s.nis + ' ' + s.id).toLowerCase().includes(q)));
      const hit = {}; list.forEach(s => { const k = S.stSiswa(s); hit[k] = (hit[k] || 0) + 1; });
      m.innerHTML = `<h1>Status dan Riwayat Siswa</h1><p class="hint">Perubahan status tidak menghapus nilai, presensi, tugas, ujian, maupun rapor. Siswa yang pindah/lulus/keluar dikeluarkan dari kelas aktif.</p>
        <div class="card"><div class="alat" style="display:flex;flex-wrap:wrap;gap:10px"><input id="cari" placeholder="Cari nama atau NIS" value="${esc(q)}"><select id="fs"><option value="">Semua status</option>${S.ST_SISWA.map(v => `<option value="${v}"${v === fst ? ' selected' : ''}>${v} (${hit[v] || 0})</option>`).join('')}</select></div>
        <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>NIS</th><th>Nama</th><th>Kelas</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        ${ada.slice(0, 100).map(s => `<tr><td>${esc(s.nis || s.id)}</td><td>${esc(s.nama)}</td><td>${esc(s.kelas || (s.kelasTerakhir ? '(' + s.kelasTerakhir + ')' : '-'))}</td><td>${lenc(S.stSiswa(s))}${s.statusRencana ? ' <span class="hint">dijadwalkan ' + esc(s.statusRencana.status) + ' ' + esc(s.statusRencana.tglEfektif) + '</span>' : ''}</td>
        <td class="alat"><button class="btn2" data-a="ubah" data-id="${esc(s.id)}">Ubah status</button> <button class="btn2" data-a="riw" data-id="${esc(s.id)}">Riwayat</button></td></tr>`).join('') || '<tr><td colspan="5" class="hint">Tidak ada data.</td></tr>'}</tbody></table></div>
        ${ada.length > 100 ? `<p class="hint">Menampilkan 100 dari ${ada.length}; persempit dengan pencarian.</p>` : ''}</div><div id="panel"></div>`;
      Q('cari').oninput = e => { q = e.target.value.toLowerCase(); gambar(); Q('cari').focus(); Q('cari').setSelectionRange(q.length, q.length); };
      Q('fs').onchange = e => { fst = e.target.value; gambar(); };
    };
    gambar();
    m.onclick = async e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const s = list.find(x => String(x.id) === b.dataset.id); if (!s) return;
      if (b.dataset.a === 'riw') { Q('panel').innerHTML = `<div class="card"><h3>Riwayat ${esc(s.nama)}</h3>${await riwayatTabel(s.id)}</div>`; return; }
      Q('panel').innerHTML = `<div class="card"><h3>Ubah status: ${esc(s.nama)} (${lenc(S.stSiswa(s))})</h3>
        <form id="fu" class="fm"><label>Status baru<select name="status">${opsi(S.ST_SISWA, S.stSiswa(s))}</select></label>
        <label>Tanggal efektif<input type="date" name="tglEfektif" value="${S.hariIni()}" required></label>
        <label>Alasan<input name="alasan" required minlength="3" placeholder="mis. Pindah ke SMPN 1 ..."></label>
        <label style="display:flex;gap:8px"><input type="checkbox" name="nonaktifkanAkun" checked> Nonaktifkan akun siswa (berlaku untuk Lulus; Pindah/Keluar/Nonaktif selalu menonaktifkan)</label>
        <div class="alat"><button class="btn">Simpan perubahan</button></div></form></div>`;
      Q('fu').onsubmit = async ev => {
        ev.preventDefault(); const f = new FormData(ev.target), bt = ev.target.querySelector('.btn');
        const o = { status: f.get('status'), tglEfektif: f.get('tglEfektif'), alasan: f.get('alasan'), nonaktifkanAkun: f.get('nonaktifkanAkun') === 'on' };
        if (o.status === S.stSiswa(s)) return toast('Status belum berubah.', false);
        if (!await SAKTIUI.confirm(`Ubah status ${s.nama} menjadi ${o.status} efektif ${o.tglEfektif}?`, { judul: 'Ubah status siswa', ok: 'Ya, simpan', bahaya: o.status !== 'AKTIF' })) return;
        await sibuk(bt, async () => { const h = await S.ubahStatusSiswa(s, o); list = await DB.list('siswa', { all: true, paksa: true }); gambar(); toast(h === 'dijadwalkan' ? 'Dijadwalkan; diterapkan saat tanggal efektif.' : 'Status diperbarui.'); });
      };
    };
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
