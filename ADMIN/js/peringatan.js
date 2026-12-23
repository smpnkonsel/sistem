/* Peringatan dini (siswa berisiko) + guru yang belum mengisi presensi/jurnal. Hanya membaca data. */
const AdmPeringatan = {
  async render(tgl = hariIni()) {
    const m = document.getElementById('main');
    m.innerHTML = '<h1>Peringatan Dini</h1><div class="card">Memuat data…</div>';
    try {
      const [siswa, pre, nilai, pel, jadwal, jurnal, libur, mi] = await Promise.all([
        DB.list('siswa'), DB.list('presensi').then(ratakanPresensi), DB.list('nilai'), DB.list('pelanggaran'),
        DB.list('jadwal'), DB.list('jurnal'), hariLibur(), infoMapel()]);
      const bh = AKTIF.batasHadir || 75, bp = AKTIF.batasPoin || 50;
      const per = list => list.reduce((o, x) => ((o[x.nis || x.siswaId] = o[x.nis || x.siswaId] || []).push(x), o), {});
      const P = per(pre.filter(x => !libur(x.tanggal))), N = per(nilai), L = per(pel);
      const risiko = siswa.filter(s => !s.status || String(s.status).toUpperCase() === 'AKTIF').map(s => {
        const p = P[s.nis] || [], alasan = [];
        const hadir = p.length ? Math.round(p.filter(x => x.status === 'Hadir').length / p.length * 100) : null;
        if (hadir !== null && hadir < bh) alasan.push(`Kehadiran ${hadir}% (batas ${bh}%)`);
        const mp = {};
        (N[s.nis] || []).forEach(n => (mp[n.mapel] = mp[n.mapel] || []).push(+n.nilai || 0));
        const kurang = Object.keys(mp).filter(k => mp[k].reduce((a, b) => a + b, 0) / mp[k].length < (+kk(mi, k, s.kelas) || 75));
        if (kurang.length >= 2) alasan.push(`Di bawah KKTP: ${kurang.join(', ')}`);
        const poin = (L[s.nis] || []).reduce((a, x) => a + (+x.poin || 0), 0);
        if (poin >= bp * 0.8) alasan.push(`Poin pelanggaran ${poin} dari ${bp}`);
        return { s, alasan };
      }).filter(r => r.alasan.length).sort((a, b) => b.alasan.length - a.alasan.length || String(a.s.kelas).localeCompare(String(b.s.kelas)));

      const mapel = v => String(v || '').replace(/^Kokurikuler\s+/i, '');
      const ada = (list, j) => list.some(x => x.tanggal === tgl && x.kelas === j.kelas && mapel(x.mapel) === mapel(j.mapel));
      const hari = HARI[new Date(tgl + 'T00:00').getDay()], belum = new Map();
      if (!libur(tgl)) jadwal.filter(j => j.hari === hari && j.guruId).forEach(j => {
        const kurang = [!ada(pre, j) && 'presensi', !ada(jurnal, j) && 'jurnal'].filter(Boolean);
        if (kurang.length) belum.set([j.guruId, j.kelas, j.mapel].join('|'), [j.guru || j.guruId, j.kelas, j.mapel, kurang.join(' dan ')]);
      });
      const tabel = (head, rows) => rows.length
        ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        : '<p>Tidak ada.</p>';
      m.innerHTML = `<h1>Peringatan Dini</h1>
        <div class="card"><h3>Siswa berisiko (${risiko.length})</h3>${tabel(['NIS', 'Nama', 'Kelas', 'Alasan'], risiko.map(r => [r.s.nis, r.s.nama, r.s.kelas, r.alasan.join('; ')]))}</div>
        <div class="card"><h3>Belum mengisi presensi/jurnal</h3><label>Tanggal <input type="date" id="pd-tgl" value="${esc(tgl)}"></label>
        ${libur(tgl) ? '<p>Hari libur.</p>' : tabel(['Guru', 'Kelas', 'Mapel', 'Belum diisi'], [...belum.values()])}</div>`;
      document.getElementById('pd-tgl').onchange = e => e.target.value && AdmPeringatan.render(e.target.value);
    } catch (e) {
      m.innerHTML = `<h1>Peringatan Dini</h1><div class="card">Gagal memuat: ${esc(e.message)}</div>`;
    }
  }
};
