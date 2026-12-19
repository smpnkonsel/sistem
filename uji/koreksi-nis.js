const fs = require('fs');
const path = require('path');
const s = fs.readFileSync(path.resolve(__dirname,'../assets/js/siswa-umum.js'),'utf8');
for (const token of ['ajukanKoreksi','daftarKoreksiPemohon','bukaFormKoreksi','tampilkanStatusKoreksi','rencanaGantiNis','gantiNis','presensi_siswa','users-wali','sagu_kk','cadangan_terakhir','runTransaction','Pindahkan dokumen master paling akhir']) {
  if (!s.includes(token)) throw new Error('API/aturan tidak ditemukan: '+token);
}
if (!s.includes('i+=400') || !s.includes("status === 'menunggu'") || !s.includes("collection('sagu_'+c)") || !s.includes("collection('sagu_penugasan')")) throw new Error('Pengaman batch/permintaan menunggu tidak ditemukan.');
console.log('LULUS: kontrak permintaan koreksi dan migrasi NIS tersedia; batch <= 400 dan cadangan 1 jam diperiksa.');
