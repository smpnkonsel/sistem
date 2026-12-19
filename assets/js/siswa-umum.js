/* =====================================================
   SISWA UMUM — satu aturan untuk tambah manual, impor, ubah, dan hapus.
   Bergantung pada firebase-config.js, cache.js, helper.js, util.js,
   kk-indeks.js, dan (untuk impor) import-umum.js.
===================================================== */
(function (global) {
  'use strict';

  const KOLEKSI = 'sagu_siswa';
  const AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
  const WAJIB_KK = true;
  const db = () => firebase.firestore();
  const rapikan = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const normHpCadangan = v => {
    let s = rapikan(v).replace(/^'/, '').replace(/[\s\-().]/g, '');
    if (s.startsWith('+62')) s = '0' + s.slice(3);
    else if (s.startsWith('62')) s = '0' + s.slice(2);
    else if (/^8\d+$/.test(s)) s = '0' + s;
    return s;
  };
  const normHp = v => (typeof ImpUmum !== 'undefined' && typeof ImpUmum.normHp === 'function')
    ? ImpUmum.normHp(v) : normHpCadangan(v);

  function kunciKelas(k) { return rapikan(k).toUpperCase().replace(/[.\-_\s]+/g, ''); }
  function normJk(v) {
    const s = rapikan(v).toLowerCase();
    if (['l', 'lk', 'laki', 'laki-laki', 'laki laki', 'pria', 'male', 'm'].includes(s)) return 'L';
    if (['p', 'pr', 'perempuan', 'wanita', 'female', 'f'].includes(s)) return 'P';
    return '';
  }
  function normAgama(v) {
    const s = rapikan(v).toLowerCase();
    const peta = {
      islam: 'Islam', kristen: 'Kristen', protestan: 'Kristen', 'kristen protestan': 'Kristen',
      katolik: 'Katolik', katholik: 'Katolik', 'kristen katolik': 'Katolik', hindu: 'Hindu',
      buddha: 'Buddha', budha: 'Buddha', konghucu: 'Konghucu', khonghucu: 'Konghucu', 'kong hu cu': 'Konghucu'
    };
    return peta[s] || '';
  }
  function normKk(v) {
    return rapikan(v).replace(/^'/, '').replace(/[\s.\-]/g, '');
  }

  /* Tanggal lahir disimpan sebagai teks yyyy-mm-dd. Menerima Date, nomor seri Excel, yyyy-mm-dd, atau dd-mm-yyyy.
     Mengembalikan '' bila kosong, atau teks apa adanya bila formatnya tidak dikenali (nanti ditolak validasi). */
  const dua = n => String(n).padStart(2, '0');
  function normTgl(v) {
    if (v === undefined || v === null || v === '') return '';
    if (v instanceof Date) return isNaN(v) ? '' : v.getFullYear() + '-' + dua(v.getMonth() + 1) + '-' + dua(v.getDate());
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
    if (v && typeof v.toDate === 'function') return normTgl(v.toDate());
    const s = rapikan(v); let m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s].*)?$/))) return m[1] + '-' + dua(m[2]) + '-' + dua(m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/))) return m[3] + '-' + dua(m[2]) + '-' + dua(m[1]);
    return s;
  }
  function tglValid(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && y >= 1980 && y <= new Date().getFullYear();
  }

  function olah(mentah, petaKelas = new Map(), opsi = {}) {
    const parsial = !!opsi.parsial;
    const nis = rapikan(mentah.nis).replace(/\s/g, '').replace(/^'/, '');
    const nama = rapikan(mentah.nama);
    const kelasMentah = rapikan(mentah.kelas);
    const jk = normJk(mentah.jk);
    const hp = normHp(mentah.hp);
    const agama = normAgama(mentah.agama);
    const tempatLahir = rapikan(mentah.tempatLahir);
    const tanggalLahir = normTgl(mentah.tanggalLahir);
    const kkMentah = rapikan(mentah.nokk).replace(/^'/, '');
    if (/e\s*[+-]?\s*\d+/i.test(kkMentah)) return { galat: 'No KK terbaca dalam notasi ilmiah (E+). Atur kolom Excel sebagai Teks lalu isi ulang 16 digit No KK.' };
    const nokk = normKk(mentah.nokk);
    if (!parsial && !/^\d{4,20}$/.test(nis)) return { galat: 'NIS/NISN harus angka 4–20 digit.' };
    if (nama.length < 2) return { galat: 'Nama lengkap wajib diisi (minimal 2 karakter).' };
    if (!parsial && !kelasMentah) return { galat: 'Kelas wajib diisi.' };
    if (!jk) return { galat: 'L/P harus L atau P.' };
    if (rapikan(mentah.agama) && !agama) return { galat: 'Agama harus salah satu dari: ' + AGAMA.join(', ') + '.' };
    if (!parsial && WAJIB_KK && !nokk) return { galat: 'No KK wajib diisi (16 digit angka).' };
    if (nokk && !/^\d{16}$/.test(nokk)) return { galat: 'No KK harus 16 digit angka (' + nokk + '). Format kolom di Excel sebagai Teks.' };
    if (hp && !/^0\d{8,14}$/.test(hp)) return { galat: 'No Hp tidak valid (' + hp + ').' };
    if (tempatLahir.length > 60) return { galat: 'Tempat lahir terlalu panjang (maksimal 60 karakter).' };
    if (tanggalLahir && !tglValid(tanggalLahir)) return { galat: 'Tanggal lahir tidak valid (' + tanggalLahir + '). Gunakan format yyyy-mm-dd, mis. 2012-03-12.' };
    const kelas = kelasMentah ? (petaKelas.get(kunciKelas(kelasMentah)) || kelasMentah.toUpperCase()) : '';
    const rec = { nis, nama, ...(kelas ? { kelas } : {}), jk };
    if (agama) rec.agama = agama;
    if (nokk) rec.nokk = nokk;
    if (hp) rec.hp = hp;
    // Hanya ditulis bila terisi, sehingga berkas tanpa kolom ini (atau sel kosong) tidak menghapus TTL yang sudah tersimpan.
    if (tempatLahir) rec.tempatLahir = tempatLahir;
    if (tanggalLahir) rec.tanggalLahir = tanggalLahir;
    return { rec };
  }

  async function muatIndeks() {
    const snap = await db().collection(KOLEKSI).get();
    const petaNis = new Map(), petaKelas = new Map();
    snap.docs.forEach(doc => {
      const d = doc.data() || {};
      const nis = rapikan(d.nis ?? doc.id).replace(/\s/g, '');
      if (nis) petaNis.set(nis, { id: doc.id, d });
      if (d.kelas) petaKelas.set(kunciKelas(d.kelas), rapikan(d.kelas));
    });
    return { petaNis, petaKelas };
  }

  const samaNilai = (a, b) => String(a ?? '') === String(b ?? '');
  function terapkan(indeks, mentah) {
    const hasil = olah(mentah, indeks.petaKelas);
    if (hasil.galat) return { status: 'galat', galat: hasil.galat, tulis: null, rambat: false, kelasBaru: false };
    const rec = hasil.rec, ada = indeks.petaNis.get(rec.nis);
    if (!ada) {
      return {
        status: 'baru', galat: '',
        tulis: { id: rec.nis, data: rec, lama: null, baru: rec, rambat: false, kelasBaru: !indeks.petaKelas.has(kunciKelas(rec.kelas)) },
        rambat: false,
        kelasBaru: !indeks.petaKelas.has(kunciKelas(rec.kelas))
      };
    }
    const beda = Object.keys(rec).filter(k => !samaNilai(ada.d[k], rec[k]));
    if (!beda.length) return { status: 'tetap', galat: '', tulis: null, rambat: false, kelasBaru: false };
    const sebagian = {};
    beda.forEach(k => { sebagian[k] = rec[k]; });
    if (sebagian.kelas && rapikan(ada.d.kelas) && rapikan(sebagian.kelas) !== rapikan(ada.d.kelas)) {
      sebagian.riwayatKelas = [...(Array.isArray(ada.d.riwayatKelas) ? ada.d.riwayatKelas : []), {
        kelas: rapikan(ada.d.kelas), kelasId: (typeof Rel !== 'undefined' && Rel.kelasId(ada.d.kelas)) || '',
        ta: TA(), sem: SEM(), sampai: hariIni()
      }];
    }
    const rambat = sebagian.nama !== undefined || sebagian.kelas !== undefined;
    const lama = { ...ada.d, nis: rec.nis };
    const baru = { ...ada.d, ...sebagian, nis: rec.nis };
    return {
      status: 'ubah', galat: '',
      tulis: { id: ada.id, data: sebagian, lama, baru, rambat: rambat ? { nis: rec.nis, baru: { nama: baru.nama, kelas: baru.kelas }, lama } : false, kelasBaru: !!(sebagian.kelas && !indeks.petaKelas.has(kunciKelas(sebagian.kelas))) },
      rambat: rambat ? { nis: rec.nis, baru: { nama: baru.nama, kelas: baru.kelas }, lama } : false,
      kelasBaru: !!(sebagian.kelas && !indeks.petaKelas.has(kunciKelas(sebagian.kelas)))
    };
  }

  function buangCache(kelas = []) {
    if (typeof Memo === 'undefined') return;
    ['siswa', 'kelas', 'opts:@kelas', 'opts:kelas', 'siswa:all'].forEach(k => Memo.buang(k));
    kelas.filter(Boolean).forEach(k => Memo.buang('siswa:k:' + k));
  }

  async function simpan(daftar) {
    daftar = (daftar || []).filter(x => x && x.id && x.data);
    if (!daftar.length) return { ditulis: 0, rambatGagal: 0, kelasBaru: false, kelasBerubah: false };
    const stamp = firebase.firestore.FieldValue.serverTimestamp();
    let kelasBaru = false, kelasBerubah = false;
    const kelasTerdampak = new Set();
    for (let i = 0; i < daftar.length; i += 150) {
      const bagian = daftar.slice(i, i + 150), batch = db().batch();
      bagian.forEach(x => {
        const data = { ...x.data, diperbaruiPada: stamp };
        batch.set(db().collection(KOLEKSI).doc(x.id), typeof Rel !== 'undefined' ? Rel.cap('siswa', data) : data, { merge: true });
        if (global.KKIndeks && typeof global.KKIndeks.sinkronKK === 'function') global.KKIndeks.sinkronKK(x.lama, x.baru, batch);
        if (x.lama && x.baru && x.lama.kelas !== x.baru.kelas) kelasBerubah = true;
        if (x.kelasBaru) kelasBaru = true;
        if (x.lama && x.lama.kelas) kelasTerdampak.add(x.lama.kelas);
        if (x.baru && x.baru.kelas) kelasTerdampak.add(x.baru.kelas);
      });
      await batch.commit();
    }
    let rambatGagal = 0;
    for (const x of daftar) {
      if (!x.rambat) continue;
      try { await rambatSiswa(String(x.rambat.nis || x.id), x.rambat.baru, x.rambat.lama); }
      catch (e) { rambatGagal++; console.error('Rambat siswa gagal:', x.id, e); }
    }
    if (kelasBaru && typeof global.sinkronKelas === 'function') await global.sinkronKelas().catch(e => console.warn('Sinkron kelas:', e));
    if (kelasBerubah && typeof global.syncAkses === 'function') await global.syncAkses().catch(e => console.warn('Sinkron akses:', e));
    buangCache([...kelasTerdampak]);
    return { ditulis: daftar.length, rambatGagal, kelasBaru, kelasBerubah };
  }

  /* Simpan biodata oleh siswa / orang tua.
     PERUBAHAN: semua penulisan (data siswa, akun pengguna, antrean sinkron)
     digabung dalam SATU batch, sehingga berhasil semua atau gagal semua
     dan tidak ada data yang tersimpan setengah-setengah.
     Hanya kolom yang benar-benar berubah yang ditulis, sesuai Firestore Rules. */
  async function sinkronProfil(me, nis, u) {
    if (!me || !me.uid) throw new Error('Identitas akun tidak ditemukan.');
    nis = String(nis || '').trim();
    if (!/^\d{4,20}$/.test(nis)) throw new Error('NIS tidak valid.');
    if (me.role === 'siswa' && String(me.nis || '') !== nis) throw new Error('Anda hanya dapat mengubah biodata dengan NIS milik sendiri.');
    if (me.role === 'wali_murid' && !(Array.isArray(me.anak) && me.anak.some(a => String(a.nis) === nis))) throw new Error('Anda hanya dapat mengubah biodata anak yang terhubung pada akun Anda.');
    if (!['siswa', 'wali_murid'].includes(me.role)) throw new Error('Peran ini tidak boleh menyimpan biodata siswa.');
    u = u || {};
    const ref = db().collection(KOLEKSI).doc(nis), snap = await ref.get();
    if (!snap.exists) throw new Error('Data siswa tidak ditemukan.');
    const lama = snap.data() || {};
    // nokk sengaja tidak divalidasi di sini: kolom ini tidak diubah lewat profil.
    const validasi = olah({
      nis, nama: u.nama ?? lama.nama, kelas: lama.kelas || '',
      jk: u.jk ?? lama.jk, agama: u.agama ?? lama.agama,
      hp: u.hp ?? lama.hp, nokk: ''
    }, new Map(), { parsial: true });
    if (validasi.galat) throw new Error(validasi.galat);
    const nama = validasi.rec.nama, jk = validasi.rec.jk;
    const agama = validasi.rec.agama || '', hp = validasi.rec.hp || '';
    const perubahan = {};
    [['nama', nama], ['jk', jk], ['agama', agama], ['hp', hp]].forEach(([k, v]) => {
      if (String(lama[k] ?? '') !== String(v ?? '')) perubahan[k] = v;
    });
    const adaUbah = Object.keys(perubahan).length > 0;
    const foto = u.foto === undefined ? undefined : String(u.foto || '').trim();
    const stamp = firebase.firestore.FieldValue.serverTimestamp();
    const batch = db().batch();
    let milik = {};

    if (adaUbah) batch.update(ref, { ...perubahan, diperbaruiPada: stamp });

    if (me.role === 'siswa') {
      // Hanya dokumen akun milik sendiri yang diperbarui.
      milik = { ...perubahan };
      if (foto !== undefined && String(me.foto || '') !== foto) milik.foto = foto;
      if (Object.keys(milik).length) batch.update(db().collection('sagu_users').doc(me.uid), milik);
    } else {
      // Orang tua hanya memperbarui salinan data anak pada akunnya sendiri.
      if (adaUbah) {
        const anak = (Array.isArray(me.anak) ? me.anak : []).map(a => String(a.nis) === nis
          ? { ...a, nama, jk, kelas: lama.kelas || a.kelas || '' } : a);
        batch.update(db().collection('sagu_users').doc(me.uid), { anak });
        milik = { anak };
      }
    }

    if (adaUbah) {
      batch.set(db().collection('sagu_sinkron').doc('siswa_' + nis), {
        jenis: 'siswa', nis, nama, kelas: String(lama.kelas || ''), lamaNama: lama.nama || '',
        oleh: me.uid, dibuat: stamp
      }, { merge: true });
    }

    if (adaUbah || Object.keys(milik).length) await batch.commit();
    Object.assign(me, milik);
    const namaBerubah = String(lama.nama || '') !== nama;
    if (adaUbah) buangCache([lama.kelas]);
    return { berubah: adaUbah || Object.keys(milik).length > 0, namaBerubah, lama, baru: { ...lama, ...perubahan } };
  }

  async function hapus(siswa) {
    if (!siswa) throw new Error('Data siswa tidak ditemukan.');
    const id = String(siswa.id || siswa.nis || '').trim();
    if (!id) throw new Error('ID/NIS siswa tidak ditemukan.');
    if (typeof Sinkron !== 'undefined' && Sinkron.dipakai) {
      const dipakai = await Sinkron.dipakai('siswa', { ...siswa, id, nis: siswa.nis || id });
      if (dipakai.length) throw new Error('Siswa tidak dapat dihapus karena masih dipakai di: ' + dipakai.join(', ') + '.');
    }
    const batch = db().batch();
    batch.delete(db().collection(KOLEKSI).doc(id));
    if (global.KKIndeks && typeof global.KKIndeks.sinkronKK === 'function') global.KKIndeks.sinkronKK({ ...siswa, id, nis: siswa.nis || id }, null, batch);
    await batch.commit();
    buangCache([siswa.kelas]);
    return true;
  }

  // Permintaan koreksi data identitas yang hanya boleh diputuskan admin.
  const FIELD_KOREKSI = new Set(['nis', 'kelas', 'nokk']);
  const escHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function ajukanKoreksi(me, nis, field, nilaiBaru, alasan) {
    if (!me || !me.uid || !['siswa', 'wali_murid'].includes(me.role)) throw new Error('Hanya siswa atau orang tua yang dapat mengajukan koreksi.');
    nis = String(nis || '').trim(); field = String(field || '').toLowerCase();
    if (!FIELD_KOREKSI.has(field)) throw new Error('Kolom koreksi tidak dikenal.');
    if (me.role === 'siswa' && String(me.nis || '') !== nis) throw new Error('Anda hanya dapat mengajukan koreksi untuk NIS sendiri.');
    if (me.role === 'wali_murid' && !(Array.isArray(me.anak) && me.anak.some(a => String(a.nis) === nis))) throw new Error('Anda hanya dapat mengajukan koreksi untuk anak yang terhubung pada akun Anda.');
    const nilai = rapikan(nilaiBaru);
    if (!nilai) throw new Error('Nilai koreksi wajib diisi.');
    if (field === 'nis' && !/^\d{4,20}$/.test(nilai)) throw new Error('NIS baru harus angka 4–20 digit.');
    if (field === 'nokk' && !/^\d{16}$/.test(normKk(nilai))) throw new Error('No. KK baru harus tepat 16 digit.');
    if (field === 'kelas' && nilai.length < 1) throw new Error('Kelas baru wajib diisi.');
    alasan = rapikan(alasan);
    if (alasan.length < 5) throw new Error('Alasan koreksi minimal 5 karakter.');
    const siswa = await db().collection(KOLEKSI).doc(nis).get();
    if (!siswa.exists) throw new Error('Data siswa tidak ditemukan.');
    const lama = siswa.data() || {};
    const nilaiLama = field === 'nokk' ? (lama.nokk || '') : (lama[field] || '');
    if (String(nilaiLama) === String(field === 'nokk' ? normKk(nilai) : nilai)) throw new Error('Nilai baru sama dengan data saat ini.');
    const id = nis + '_' + field;
    const ref = db().collection('sagu_koreksi').doc(id);
    await db().runTransaction(async tx => {
      const ada = await tx.get(ref);
      if (ada.exists && (ada.data() || {}).status === 'menunggu') throw new Error('Masih ada permintaan koreksi untuk kolom ini yang menunggu keputusan admin.');
      tx.set(ref, { oleh: me.uid, peran: me.role, nis, field, nilaiLama: String(nilaiLama), nilaiBaru: field === 'nokk' ? normKk(nilai) : nilai, alasan, status: 'menunggu', dibuat: firebase.firestore.FieldValue.serverTimestamp(), catatanAdmin: '' });
    });
    return { id, nis, field, status: 'menunggu' };
  }
  async function daftarKoreksiPemohon(me, nis) {
    if (!me || !me.uid) return [];
    const q = await db().collection('sagu_koreksi').where('oleh', '==', me.uid).get();
    return q.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !nis || String(x.nis) === String(nis)).sort((a, b) => {
      const ta = a.dibuat && a.dibuat.toMillis ? a.dibuat.toMillis() : 0, tb = b.dibuat && b.dibuat.toMillis ? b.dibuat.toMillis() : 0; return tb - ta;
    });
  }
  async function bukaFormKoreksi(me, nis, data = {}) {
    const lama = { nis: String(nis), kelas: data.kelas || '', nokk: data.nokk || '' };
    const d = document.createElement('dialog');
    d.style.cssText = 'width:min(460px,calc(100vw - 28px));border:0;border-radius:16px;padding:22px;box-shadow:0 18px 55px #0004;color:var(--nm-text,#172033);background:var(--nm-card,#fff)';
    d.innerHTML = `<h3 style="margin-top:0">Ajukan Koreksi Data Siswa</h3><form id="form-koreksi" style="display:grid;gap:12px">
      <label>Kolom yang dikoreksi<select name="field" required><option value="nis">NIS</option><option value="kelas">Kelas</option><option value="nokk">No. KK</option></select></label>
      <label>Nilai saat ini<input id="koreksi-lama" readonly></label>
      <label>Nilai yang benar<input name="nilaiBaru" required autocomplete="off"></label>
      <label>Alasan koreksi<textarea name="alasan" rows="3" required minlength="5" placeholder="Jelaskan alasan perubahan"></textarea></label>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn2" id="koreksi-batal">Batal</button><button class="btn" type="submit">Kirim permintaan</button></div>
      <small>Permintaan akan ditinjau admin. Data tidak berubah sebelum disetujui.</small></form>`;
    document.body.appendChild(d);
    const form = d.querySelector('form'), field = form.elements.field, old = d.querySelector('#koreksi-lama');
    const setLama = () => { old.value = String(lama[field.value] || ''); form.elements.nilaiBaru.value = ''; form.elements.nilaiBaru.placeholder = field.value === 'nokk' ? '16 digit angka' : field.value === 'nis' ? '4–20 digit angka' : 'Contoh: VII A'; };
    field.onchange = setLama; setLama();
    d.querySelector('#koreksi-batal').onclick = () => d.close();
    form.onsubmit = async e => {
      e.preventDefault(); const bt = form.querySelector('[type=submit]'); bt.disabled = true;
      try { await ajukanKoreksi(me, nis, field.value, form.elements.nilaiBaru.value, form.elements.alasan.value); d.close(); if (typeof toast === 'function') toast('Permintaan koreksi dikirim. Menunggu persetujuan admin.'); }
      catch (err) { if (typeof toast === 'function') toast('Gagal mengajukan koreksi: ' + err.message, false); else if (global.SAKTIUI) await global.SAKTIUI.alert('Gagal mengajukan koreksi: ' + err.message, { judul: 'Permintaan koreksi' }); else console.warn(err); }
      bt.disabled = false;
    };
    d.addEventListener('close', () => d.remove(), { once: true }); d.showModal();
  }
  async function tampilkanStatusKoreksi(el, me, nis) {
    if (!el) return;
    try {
      const a = await daftarKoreksiPemohon(me, nis); if (!a.length) { el.innerHTML = '<small>Belum ada permintaan koreksi.</small>'; return; }
      const label = { nis: 'NIS', kelas: 'Kelas', nokk: 'No. KK' }, status = { menunggu: 'Menunggu admin', disetujui: 'Disetujui', ditolak: 'Ditolak' };
      el.innerHTML = '<h4>Status permintaan koreksi</h4>' + a.map(x => `<div style="padding:8px 0;border-top:1px solid var(--nm-line)"><b>${label[x.field] || escHtml(x.field)}</b>: ${escHtml(x.nilaiLama || '-')} → ${escHtml(x.nilaiBaru || '-')}<br><small>${status[x.status] || escHtml(x.status)}${x.catatanAdmin ? ' · ' + escHtml(x.catatanAdmin) : ''}</small></div>`).join('');
    } catch (e) { el.innerHTML = '<small>Status permintaan belum dapat dimuat.</small>'; console.warn('Status koreksi:', e); }
  }

  // Migrasi NIS lintas koleksi. Semua target dibaca dahulu, dihitung, lalu ditulis per batch <= 400 operasi.
  async function rencanaGantiNis(lama, baru) {
    lama = String(lama || '').trim(); baru = String(baru || '').trim();
    if (!/^\d{4,20}$/.test(lama) || !/^\d{4,20}$/.test(baru) || lama === baru) throw new Error('NIS lama dan baru harus angka 4–20 digit dan tidak boleh sama.');
    const siswaRef = db().collection(KOLEKSI).doc(lama), [oldSnap, newSnap] = await Promise.all([siswaRef.get(), db().collection(KOLEKSI).doc(baru).get()]);
    if (!oldSnap.exists) { if (newSnap.exists && String((newSnap.data() || {}).nis || baru) === baru) return { sudah: true, lama, baru, ops: [], jumlah: 0 }; throw new Error('Data siswa dengan NIS lama tidak ditemukan.'); }
    if (newSnap.exists) throw new Error('NIS baru sudah digunakan siswa lain.');
    const old = { ...oldSnap.data(), nis: lama }, ops = [];
    const cols = ['presensi', 'nilai', 'catatan', 'pelanggaran', 'remedial', 'pengayaan', 'presensi_siswa'];
    const jobs = cols.map(async c => ({ c, s: await db().collection('sagu_' + c).where('nis', '==', lama).get() }));
    jobs.push((async () => ({ c: 'penugasan', s: await db().collection('sagu_penugasan').where('nis', '==', lama).get() }))());
    jobs.push((async () => ({ c: 'users-siswa', s: await db().collection('sagu_users').where('role', '==', 'siswa').where('nis', '==', lama).get() }))());
    jobs.push((async () => ({ c: 'users-wali', s: await db().collection('sagu_users').where('role', '==', 'wali_murid').get() }))());
    const hasil = await Promise.all(jobs), unik = new Set();
    hasil.forEach(({ c, s }) => s.docs.forEach(d => {
      if (c === 'users-wali') {
        const x = d.data() || {}, anak = Array.isArray(x.anak) ? x.anak : [], punya = anak.some(a => String(a.nis) === lama) || (Array.isArray(x.anakNis) && x.anakNis.map(String).includes(lama)); if (!punya) return;
        const anakBaru = anak.map(a => String(a.nis) === lama ? { ...a, nis: baru } : a), nisBaru = (x.anakNis || []).map(v => String(v) === lama ? baru : v);
        ops.push({ jenis: 'update', ref: d.ref, data: { anak: anakBaru, anakNis: nisBaru } }); unik.add('users/' + d.id); return;
      }
      if (c === 'users-siswa') { ops.push({ jenis: 'update', ref: d.ref, data: { nis: baru } }); unik.add('users/' + d.id); return; }
      const x = d.data() || {}; if (c === 'penugasan' && x.jenis !== 'wali_siswa') return;
      ops.push({ jenis: 'update', ref: d.ref, data: { nis: baru } }); unik.add(c + '/' + d.id);
    }));
    if (old.nokk && /^\d{16}$/.test(String(old.nokk))) {
      const kkRef = db().collection('sagu_kk').doc(String(old.nokk)), kkSnap = await kkRef.get();
      if (kkSnap.exists) { const kk = kkSnap.data() || {}, anak = { ...(kk.anak || {}) }; if (Object.prototype.hasOwnProperty.call(anak, lama)) { const nama = anak[lama]; delete anak[lama]; anak[baru] = nama; ops.push({ jenis: 'update', ref: kkRef, data: { anak } }); unik.add('kk/' + kkRef.id); } }
    }
    // Pindahkan dokumen master paling akhir. Jika batch referensi terputus, NIS lama tetap ada sehingga proses dapat diulang.
    ops.push({ jenis: 'set', ref: db().collection(KOLEKSI).doc(baru), data: { ...old, nis: baru, diperbaruiPada: firebase.firestore.FieldValue.serverTimestamp() } }, { jenis: 'delete', ref: siswaRef });
    return { sudah: false, lama, baru, old, ops, jumlah: unik.size + 1 };
  }
  async function gantiNis(lama, baru, opsi = {}) {
    const t = +(typeof LS !== 'undefined' && LS.get('cadangan_terakhir') || 0);
    if (!t || Date.now() - t > 60 * 60 * 1000) throw new Error('DITOLAK: wajib mengunduh cadangan data dalam 1 jam terakhir pada perangkat admin sebelum mengganti NIS.');
    const r = await rencanaGantiNis(lama, baru);
    if (r.sudah) return { sudah: true, jumlah: 0, ditulis: 0 };
    const pesan = `Ganti NIS ${r.lama} menjadi ${r.baru}?\n\nJumlah dokumen terdampak: ${r.jumlah}. Termasuk Data Siswa, presensi, nilai, catatan, pembinaan, penugasan wali siswa, akun siswa/orang tua, dan indeks KK bila ada.\n\nPastikan cadangan terbaru sudah diunduh.`;
    const setuju = opsi.konfirmasi === false ? true : (typeof dialogApp === 'function' ? await dialogApp(pesan, { bahaya: true }) : global.SAKTIUI ? await global.SAKTIUI.confirm(pesan, { judul: 'Konfirmasi penggantian NIS', bahaya: true, ok: 'Ganti NIS' }) : false);
    if (!setuju) return { dibatalkan: true, jumlah: r.jumlah, ditulis: 0 };
    let ditulis = 0;
    for (let i = 0; i < r.ops.length; i += 400) { const bagian = r.ops.slice(i, i + 400), b = db().batch(); bagian.forEach(o => { if (o.jenis === 'delete') b.delete(o.ref); else if (o.jenis === 'set') b.set(o.ref, o.data); else b.update(o.ref, o.data); }); try { await b.commit(); ditulis += bagian.length; } catch (e) { throw new Error('Migrasi NIS berhenti pada batch ' + (Math.floor(i / 400) + 1) + '. ' + e.message + '. Dokumen master siswa belum dipindahkan sampai seluruh referensi berhasil. Jalankan ulang persetujuan yang sama untuk melanjutkan; referensi yang sudah berubah tidak akan diproses ulang.'); } }
    buangCache([r.old.kelas]);
    if (typeof Memo !== 'undefined') { ['siswa', 'users', 'kelas', 'opts:@kelas', 'opts:kelas', 'siswa:all'].forEach(k => Memo.buang(k)); }
    return { sudah: false, jumlah: r.jumlah, ditulis, lama: r.lama, baru: r.baru };
  }

  global.SiswaUmum = { AGAMA, WAJIB_KK, kunciKelas, normJk, normAgama, normKk, normTgl, olah, muatIndeks, terapkan, simpan, hapus, sinkronProfil, buangCache, ajukanKoreksi, daftarKoreksiPemohon, bukaFormKoreksi, tampilkanStatusKoreksi, rencanaGantiNis, gantiNis };
})(window);