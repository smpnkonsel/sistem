# Sidebar & Hybrid SPA (assets/js/sidebar.js, assets/css/sidebar.css)

- Menu hanya diubah di `MENU` (sidebar.js). Alamat tetap alamat asli; `npm run cek` memvalidasinya.
- Identitas: sekolah (`SEKOLAH` -> `isiHeaderSidebar`), aplikasi SAKTI (`buatModalTentang`), pengguna (`isiProfilSidebar`).
- Halaman yang memasang listener global/timer/observer HARUS memakai `SAKTIPage` agar dibersihkan saat pindah halaman:
  `SAKTIPage.listen(target,type,fn)`, `.interval(fn,ms)`, `.timeout`, `.observer(o)`, `.onLeave(fn)`,
  `.cegah(()=>'pesan'|'')` (tanya sebelum meninggalkan halaman, mis. ujian berlangsung).
- Skrip file halaman dimuat sekali; yang perlu inisialisasi tiap kunjungan dengarkan `sakti:route-scripts-ready`
  atau letakkan dalam `Boot(...)` inline. Event: `sakti:page-leave {from,to}`, `sakti:route-scripts-ready {url,from}`, `sakti:page-ready`.
- Halaman masuk/publik (login, index, dst.) tidak dicegat router: dimuat penuh.
