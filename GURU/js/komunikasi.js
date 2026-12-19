/* =====================================================
   GURU > KOMUNIKASI
   Notifikasi Orang Tua: pesan singkat untuk orang tua siswa pada kelas yang Anda ampu / wali / binaan.
   Disimpan di sagu_pesan; tampil di aplikasi orang tua dan di Admin > Komunikasi > Notifikasi.

   Optimasi Firestore:
   - Daftar siswa lewat DB.list (cache pusat Memo, memori + sessionStorage).
   - Daftar pesan dibaca sekali per 3 menit; berpindah halaman dan kembali
     tidak membaca ulang selama cache masih berlaku.
   - Hapus pesan: cukup 1 delete + pembaruan daftar lokal (tanpa baca ulang).
   - Kirim pesan: daftar dibaca ulang SEKALI (id dokumen baru dibuat oleh
     kirimPesanUI, jadi akurasi lebih penting daripada menebak).
   - Tombol "Muat Ulang" untuk pembaruan manual.
   - Pencarian/filter/tampilan bertahap hanya bekerja di memori (0 read).
===================================================== */

const GuruKomunikasi = {

  async notifikasi() {

    SCOPE = 'own';

    const HAL = 100;   // jumlah baris per tampilan

    const SA = [
      ...(await DB.list('siswa'))
    ].sort((a, b) =>
      urutKelas(a.kelas, b.kelas) || byNama(a, b)
    );

    const K = [...new Set(SA.map(s => s.kelas))].sort(urutKelas);

    let P = [];
    let batas = HAL;

    Q('main').innerHTML = `
      <h1>Notifikasi Orang Tua</h1>

      <p>
        <small>
          Pesan yang Anda kirim tampil di aplikasi orang tua dan dipantau admin.
          Tombol WA membuka WhatsApp bila nomor HP orang tua tersedia.
        </small>
      </p>

      <div class=alat>
        <label>Kelas
          <select id=fk>
            <option value="">Semua</option>
            ${K.map(k => `<option>${esc(k)}</option>`).join('')}
          </select>
        </label>

        <input id=q placeholder="Cari...">

        <span class=sp></span>

        <button class=btn2 id=mu>Muat Ulang</button>
        <button class=btn id=kr>Kirim notifikasi</button>
      </div>

      <div class=card id=hasil>Memuat...</div>
    `;

    // Teks pencarian dihitung sekali per pesan (tidak menyentuh cache).
    const teksCari = new WeakMap();

    const cari = x => {
      if (!teksCari.has(x)) {
        teksCari.set(x, JSON.stringify([x.nama, x.pesan]).toLowerCase());
      }
      return teksCari.get(x);
    };

    const gam = () => {

      const k = Q('fk').value,
        q = Q('q').value.toLowerCase();

      const L = P
        .filter(x =>
          (!k || x.kelas == k) &&
          (!q || cari(x).includes(q))
        )
        .sort((a, b) => (b.dibuat || 0) - (a.dibuat || 0));

      Q('hasil').innerHTML = tabel(
        ['Tanggal', 'Kelas', 'Siswa (orang tua)', 'Pesan', ''],

        L.slice(0, batas).map(x => `
          <tr>
            <td>${esc(tglID(x.tanggal, 1))}</td>
            <td>${esc(x.kelas)}</td>
            <td>${esc(x.nama)}</td>
            <td style="white-space:normal;min-width:240px">${esc(x.pesan)}</td>
            <td>
              ${
                x.hp
                  ? `<a class=btn2 target=_blank rel=noopener href="${esc(linkWA(x.hp, x.pesan))}">WA</a> `
                  : ''
              }
              <button class="btn2 bahaya" data-d="${x.id}">Hapus</button>
            </td>
          </tr>
        `)
      ) + (
        L.length > batas
          ? `<p>
               <button class=btn2 data-lagi=1>
                 Tampilkan lebih banyak (${L.length - batas} lagi)
               </button>
             </p>`
          : ''
      );
    };

    const muat = async (paksa = false) => {

      const tombol = Q('mu');
      tombol.disabled = true;

      try {

        P = await DB.list('pesan', { paksa });

        batas = HAL;
        gam();

      } catch (e) {

        Q('hasil').textContent = 'Gagal memuat.';
        toast(e.message, false);

      } finally {

        tombol.disabled = false;

      }
    };

    // Filter bekerja di memori; pencarian diberi jeda agar tidak
    // merender ulang di setiap ketikan.
    let jeda;

    Q('fk').onchange = () => { batas = HAL; gam(); };

    Q('q').oninput = () => {
      clearTimeout(jeda);
      jeda = setTimeout(() => { batas = HAL; gam(); }, 200);
    };

    Q('mu').onclick = () => muat(true);

    Q('hasil').onclick = async e => {

      if (e.target.dataset.lagi) {
        batas += HAL;
        gam();
        return;
      }

      const id = e.target.dataset.d;

      if (!id || !(await SAKTIUI.confirm('Hapus pesan ini?',{judul:'Hapus pesan',bahaya:true,ok:'Ya, hapus'}))) return;

      e.target.disabled = true;

      try {

        await DB.remove('pesan', id);

        // Perbarui daftar & cache secara lokal: tanpa baca ulang.
        P = P.filter(x => x.id != id);
        

        toast('Dihapus');
        gam();

      } catch (x) {

        e.target.disabled = false;
        toast(x.message, false);

      }
    };

    Q('kr').onclick = () => {

      if (!SA.length) {
        return toast('Belum ada siswa pada kelas Anda.', false);
      }

      kirimPesanUI({
        siswa: SA,
        dari: ME.nama,
        peran: 'guru',
        labelSemua: 'Semua siswa saya',
        onSent: () => muat(true)   // satu kali baca ulang setelah kirim
      });
    };

    muat();
  }

};