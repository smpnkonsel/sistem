/* Kompatibilitas nama lama.
   Implementasi tunggal kini berada di ../../assets/js/nilai-online.js.
   Jangan mendefinisikan ulang window.SAGUNilaiOnline di file ini. */
if (typeof window !== 'undefined' && !window.SAGUNilaiOnline) {
  console.error('SAGUNilaiOnline belum dimuat. Muat assets/js/nilai-online.js sebelum modul tugas/ujian.');
}
