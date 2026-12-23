/* RIWAYAT AKADEMIK untuk siswa dan orang tua: kelas pada tiap periode (sagu_siswa_periode) + ketersediaan rapor terbit.
   Hanya data milik siswa sendiri / anak yang terhubung (dijaga juga oleh Firestore Rules). Hanya baca. */
window.SAKTIRiwayat = (() => {
  async function ambil(nis) {
    return Memo.ambilTTL('riwayat:' + nis, 60e3, async () => {
      const [pp, rp] = await Promise.all([
        fs.collection('siswa_periode').where('nis', '==', String(nis)).get(),
        fs.collection('rapor').where('nis', '==', String(nis)).where('status', '==', 'terbit').get()
      ]);
      const rapor = new Set(rp.docs.map(d => idPeriode(d.data().ta, d.data().sem)));
      const aktifLain = new Map();
      pp.docs.forEach(d => { const x = d.data(); if (x.status === 'RENCANA') return; aktifLain.set(d.id, x); });
      // Rapor tanpa catatan penempatan (data sebelum riwayat dicatat) tetap ditampilkan.
      const baris = [...aktifLain.values()].map(x => ({ periodeId: x.periodeId, ta: x.ta, sem: x.sem, kelas: x.kelas, status: x.statusAkhir || x.status, rapor: rapor.has(x.periodeId) }));
      rp.docs.forEach(d => { const x = d.data(), id = idPeriode(x.ta, x.sem); if (!baris.some(b => b.periodeId === id)) baris.push({ periodeId: id, ta: x.ta, sem: x.sem, kelas: x.kelas, status: '-', rapor: true }); });
      return baris.sort((a, b) => String(b.periodeId).localeCompare(String(a.periodeId)));
    }, false, { deps: ['siswa_periode', 'rapor'] });
  }
  const tabel = (rows, linkRapor) => rows.length ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Periode</th><th>Kelas</th><th>Status</th><th>Rapor</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(Periode.label(r.ta, r.sem))}</td><td>${esc(r.kelas || '-')}</td><td>${esc(r.status)}</td><td>${r.rapor ? `<a class="btn2" href="${linkRapor}">Buka rapor</a>` : '<span class="hint">belum terbit</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">Belum ada riwayat penempatan tercatat. Riwayat dicatat sejak fitur ini aktif dan bertambah setiap pergantian semester.</p>';

  async function siswa() {
    if (ME.role !== 'siswa') throw Error('Halaman ini khusus siswa.');
    const m = Q('main'); m.innerHTML = '<h1>Riwayat Akademik</h1><div class="card">Memuat…</div>';
    try { m.innerHTML = `<h1>Riwayat Akademik</h1><p class="hint">${esc(ME.nama)} · NIS ${esc(ME.nis)}</p><div class="card">${tabel(await ambil(ME.nis), ROOT + 'SISWA/akademik/rapor.html')}</div>`; }
    catch (e) { m.innerHTML = `<h1>Riwayat Akademik</h1><div class="card">Gagal memuat: ${esc(e.message)}</div>`; }
  }
  async function orangtua() {
    if (ME.role !== 'wali_murid') throw Error('Halaman ini khusus orang tua.');
    const m = Q('main');
    if (!ME.anak || !ME.anak.length) { m.innerHTML = '<h1>Riwayat Akademik</h1><div class="card">Akun belum terhubung dengan data anak.</div>'; return; }
    let pilih = ''; try { pilih = sessionStorage.getItem('ortuPilih') || ''; } catch (_) {}
    if (!ME.anak.some(a => String(a.nis) === String(pilih))) pilih = String(ME.anak[0].nis);
    const gambar = async () => {
      const a = ME.anak.find(x => String(x.nis) === String(pilih));
      m.innerHTML = `<h1>Riwayat Akademik Anak</h1>${ME.anak.length > 1 ? `<label>Anak<select id="an">${ME.anak.map(x => `<option value="${esc(x.nis)}"${String(x.nis) === String(pilih) ? ' selected' : ''}>${esc(x.nama || x.nis)}</option>`).join('')}</select></label>` : ''}<p class="hint">${esc(a.nama || '')} · NIS ${esc(a.nis)}</p><div class="card" id="rk">Memuat…</div>`;
      if (Q('an')) Q('an').onchange = e => { pilih = e.target.value; try { sessionStorage.setItem('ortuPilih', pilih); } catch (_) {} gambar(); };
      try { Q('rk').innerHTML = tabel(await ambil(a.nis), ROOT + 'ORANGTUA/akademik/rapor.html'); } catch (e) { Q('rk').textContent = 'Gagal memuat: ' + e.message; }
    };
    await gambar();
  }
  return { siswa, orangtua };
})();
