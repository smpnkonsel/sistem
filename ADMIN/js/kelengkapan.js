/* =====================================================
   ADMIN — MONITORING KELENGKAPAN DATA (Monitoring > Monitoring Kelengkapan Data)
   Boot(()=>{AdmKelengkapan.tampil()})
   Memeriksa master data + relasi + isian periode aktif. Hanya membaca (cache bersama DB.list; keberadaan data
   transaksi lewat limit(1) per koleksi, satu read per koleksi). Status per pemeriksaan:
     LENGKAP | BELUM LENGKAP (data kurang) | PERLU PEMERIKSAAN (kemungkinan salah) | BERMASALAH (relasi/akun tidak sesuai)
===================================================== */
const AdmKelengkapan = (() => {
  const ST = { ok: ['Lengkap', 'st-aktif'], kurang: ['Belum lengkap', 'st-selesai'], periksa: ['Perlu pemeriksaan', 'st-draf'], masalah: ['Bermasalah', 'st-ditutup'] };
  const A = 'ADMIN/';
  const stS = x => String(x.status || 'AKTIF').toUpperCase();
  const stG = x => String(x.statusGuru || (x.aktif === false ? 'NONAKTIF' : 'AKTIF')).toUpperCase();
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const contoh = (a, f) => a.slice(0, 5).map(f).join(', ') + (a.length > 5 ? ` … (+${a.length - 5})` : '');
  const ada = async (c, p, extra) => { let q = fs.collection(c).where('ta', '==', p.ta).where('sem', '==', p.sem); if (extra) q = q.where(extra[0], extra[1], extra[2]); return !(await q.limit(1).get()).empty; };

  // Murni (tanpa I/O): menghitung semua pemeriksaan dari data yang sudah dibaca. Mudah diuji.
  function hitung({ siswa, kelas, users, penugasan, mapel, jadwal, ta, sem }) {
    const R = [], add = (judul, status, jumlah, detail, tautan) => R.push({ judul, status, jumlah, detail, tautan });
    const sAktif = siswa.filter(s => stS(s) === 'AKTIF'), gAktif = users.filter(u => u.role === 'guru' && stG(u) === 'AKTIF');
    const kelasSet = new Set(kelas.map(k => k.nama)), pn = penugasan.filter(x => (!x.ta || x.ta === ta) && (!x.sem || !sem || x.sem === sem) && x.jenis !== 'wali_siswa');
    const pnAktif = pn.filter(x => x.status !== 'berakhir');
    const sid = new Set(siswa.map(s => String(s.id))), uid = new Set(users.map(u => u.id));

    // --- data kurang
    let a = sAktif.filter(s => !String(s.kelas || '').trim());
    add('Siswa aktif belum memiliki kelas', a.length ? 'kurang' : 'ok', a.length, contoh(a, s => s.nama), A + 'data-master/siswa.html');
    a = gAktif.filter(g => !pnAktif.some(x => x.guruId === g.id));
    add('Guru aktif belum memiliki penugasan', a.length ? 'kurang' : 'ok', a.length, contoh(a, g => g.nama), A + 'data-master/penugasan-terpadu.html');
    a = kelas.filter(k => !k.waliId);
    add('Kelas belum memiliki wali kelas', a.length ? 'kurang' : 'ok', a.length, contoh(a, k => k.nama), A + 'data-master/kelas.html');
    const namaMp = new Set(pnAktif.map(x => x.mapel));
    a = mapel.filter(m => m.nama && !namaMp.has(m.nama));
    add('Mata pelajaran belum terhubung ke penugasan guru', a.length ? 'kurang' : 'ok', a.length, contoh(a, m => m.nama), A + 'data-master/penugasan-terpadu.html');
    const kunciAktif = new Set(pnAktif.map(x => x.kelas + '|' + x.mapel));
    a = pn.filter(x => x.status === 'berakhir' && !kunciAktif.has(x.kelas + '|' + x.mapel));
    add('Penugasan yang ditinggalkan guru belum ada penggantinya', a.length ? 'kurang' : 'ok', a.length, contoh(a, x => x.kelas + ' ' + x.mapel), A + 'akademik/guru-pengganti.html');
    if (!jadwal.length) add('Jadwal pelajaran', 'kurang', 0, 'Belum ada jadwal tersimpan.', A + 'akademik/susun-jadwal.html');
    else { a = gAktif.filter(g => pnAktif.some(x => x.guruId === g.id) && !jadwal.some(j => j.guruId === g.id)); add('Guru bertugas mengajar tetapi belum tampak di jadwal', a.length ? 'periksa' : 'ok', a.length, contoh(a, g => g.nama), A + 'akademik/jadwal.html'); }
    // --- relasi
    a = sAktif.filter(s => String(s.kelas || '').trim() && !kelasSet.has(s.kelas));
    add('Siswa menunjuk kelas yang tidak ada di Data Kelas', a.length ? 'masalah' : 'ok', a.length, contoh(a, s => `${s.nama} (${s.kelas})`), A + 'data-master/kelas.html');
    a = pnAktif.filter(x => (x.guruId && !uid.has(x.guruId)) || (x.kelas && !kelasSet.has(x.kelas)));
    add('Penugasan menunjuk guru atau kelas yang tidak ditemukan', a.length ? 'masalah' : 'ok', a.length, contoh(a, x => `${x.guru || x.guruId} / ${x.kelas}`), A + 'data-master/penugasan-guru.html');
    const wali = users.filter(u => u.role === 'wali_murid');
    a = wali.filter(u => (u.anakNis || []).some(n => !sid.has(String(n))));
    add('Akun orang tua terhubung ke siswa yang tidak ditemukan', a.length ? 'masalah' : 'ok', a.length, contoh(a, u => u.nama), A + 'pengaturan/akun-orang-tua.html');
    // --- akun vs status master
    const sMap = new Map(siswa.map(s => [String(s.id), s]));
    a = users.filter(u => u.role === 'siswa' && u.aktif !== false && (!sMap.has(String(u.nis)) || stS(sMap.get(String(u.nis))) !== 'AKTIF'));
    add('Akun siswa aktif tetapi siswa tidak aktif/tidak ada di data master', a.length ? 'masalah' : 'ok', a.length, contoh(a, u => u.nama || u.nis), A + 'data-master/akun-siswa.html');
    a = users.filter(u => u.role === 'guru' && u.aktif !== false && ['PENSIUN', 'PINDAH', 'NONAKTIF'].includes(stG(u)));
    add('Akun guru aktif padahal status guru pensiun/pindah/nonaktif', a.length ? 'masalah' : 'ok', a.length, contoh(a, u => u.nama), A + 'data-master/status-guru.html');
    // --- duplikat
    const kunci = new Map(); sAktif.forEach(s => { const k = norm(s.nama) + '|' + norm(s.kelas); kunci.set(k, [...(kunci.get(k) || []), s]); });
    a = [...kunci.values()].filter(v => v.length > 1);
    add('Kemungkinan siswa ganda (nama dan kelas sama)', a.length ? 'periksa' : 'ok', a.length, contoh(a, v => v[0].nama), A + 'data-master/siswa.html');
    const nisU = new Map(); users.filter(u => u.role === 'siswa').forEach(u => nisU.set(String(u.nis), (nisU.get(String(u.nis)) || 0) + 1));
    a = [...nisU].filter(([, n]) => n > 1);
    add('NIS dipakai lebih dari satu akun siswa', a.length ? 'masalah' : 'ok', a.length, contoh(a, ([n]) => n), A + 'data-master/akun-siswa.html');
    return R;
  }

  async function tampil() {
    const m = Q('main'); m.innerHTML = '<h1>Monitoring Kelengkapan Data</h1><div class="card">Memeriksa…</div>';
    const jalan = async paksa => {
      const o = { all: true, paksa: !!paksa };
      let d;
      try {
        const [siswa, kelas, users, penugasan, mapel, jadwal] = await Promise.all(['siswa', 'kelas', 'users', 'penugasan', 'mapel', 'jadwal'].map(c => DB.list(c, o)));
        d = { siswa, kelas, users, penugasan, mapel, jadwal, ta: AKTIF.ta, sem: AKTIF.sem };
      } catch (e) { m.innerHTML = `<h1>Monitoring Kelengkapan Data</h1><div class="card">Gagal membaca data: ${esc(e.message)}</div>`; return; }
      const R = hitung(d), p = { ta: AKTIF.ta, sem: AKTIF.sem };
      // isian transaksi periode aktif (1 read per koleksi)
      let tr = [];
      try {
        const kat = [['presensi', 'Presensi'], ['nilai', 'Nilai'], ['jurnal', 'Jurnal mengajar']];
        const h = await Promise.all(kat.map(k => ada(k[0], p)));
        tr = kat.map((k, i) => ({ judul: `${k[1]} periode ${Periode.label(p.ta, p.sem)} sudah ada`, status: h[i] ? 'ok' : 'kurang', jumlah: h[i] ? 0 : 1, detail: h[i] ? '' : 'Belum ada data satu pun.', tautan: A + 'monitoring/monitoring-' + (k[0] === 'nilai' ? 'nilai' : k[0] === 'jurnal' ? 'jurnal' : 'guru') + '.html' }));
        const belum = await ada('rapor', p, ['status', 'in', ['draf', 'diperiksa']]);
        tr.push({ judul: 'Rapor sudah diterbitkan semua', status: belum ? 'kurang' : 'ok', jumlah: belum ? 1 : 0, detail: belum ? 'Masih ada rapor berstatus draf/diperiksa.' : '', tautan: A + 'akademik/rapor.html' });
      } catch (e) { tr = [{ judul: 'Isian periode aktif', status: 'periksa', jumlah: 0, detail: 'Gagal memeriksa: ' + e.message, tautan: '' }]; }
      tr.push({ judul: 'Data lama yang belum memiliki periode', status: 'periksa', jumlah: 0, detail: 'Dipindai di Pemeliharaan Data (Tandai periode pada data lama); tidak dapat dihitung di sini tanpa membaca seluruh koleksi.', tautan: A + 'pengaturan/pemeliharaan.html' });
      const semua = [...R, ...tr], hit = { ok: 0, kurang: 0, periksa: 0, masalah: 0 }; semua.forEach(r => hit[r.status]++);
      m.innerHTML = `<h1>Monitoring Kelengkapan Data</h1><p class="hint">Periode ${esc(Periode.label(AKTIF.ta, AKTIF.sem))}. Hanya membaca; klik <b>Perbaiki</b> untuk menuju halaman yang sesuai.</p>
        <div class="card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center">${Object.entries(ST).map(([k, [t, c]]) => `<span><span class="lencana ${c}">${t}</span> <b>${hit[k]}</b></span>`).join('')}<button class="btn2" id="rf" style="margin-left:auto">Periksa ulang</button></div>
        <div class="card" style="overflow-x:auto"><table class="tbl"><thead><tr><th>Pemeriksaan</th><th>Status</th><th>Jumlah</th><th>Rincian</th><th></th></tr></thead><tbody>
        ${semua.map(r => `<tr><td>${esc(r.judul)}</td><td><span class="lencana ${ST[r.status][1]}">${ST[r.status][0]}</span></td><td>${r.jumlah || ''}</td><td>${esc(r.detail || '')}</td><td>${r.tautan && r.status !== 'ok' ? `<a class="btn2" href="${ROOT}${r.tautan}">Perbaiki</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
      Q('rf').onclick = () => jalan(true);
    };
    await jalan(false);
  }
  return { tampil, hitung };
})();
window.AdmKelengkapan = AdmKelengkapan;
