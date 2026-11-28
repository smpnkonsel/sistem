/* =====================================================
   ADMIN > KOMUNIKASI
   Notifikasi : tabel pesan (kiriman guru dan admin) disaring per kelas + admin kirim sebagai Kepala Sekolah.
   Surat      : surat resmi untuk banyak siswa sekaligus. Dua kategori:
                - Surat untuk Orang Tua (panggilan, undangan, pemberitahuan, persetujuan, dll.) -> koleksi 'surat'
                - Surat untuk Siswa (keterangan aktif/lulus/pindah/berkelakuan baik, panggilan, dll.) -> koleksi 'surat_siswa'
                Cetak, kirim WA, atau kirim/simpan ke arsip. Nomor surat otomatis dari arsip.
   NOMOR SURAT: format Permendagri 83/2022 -> KodeArsip/NoUrut/SMPN.20.KONSEL/BulanRomawi/Tahun
                contoh: 400.3.5.02/012/SMPN.20.KONSEL/XI/2026

   OPTIMASI FIRESTORE:
   - 'siswa' lewat cache bersama window.AdmCache (5 menit); filter/cari/ganti kelas hanya dari memori.
   - Notifikasi: 'pesan' dibaca SEGAR satu kali saat halaman dibuka (kotak masuk harus mutakhir);
     hapus pesan memperbarui data lokal (tanpa baca ulang). Setelah kirim notifikasi baru dibaca ulang
     satu kali (isi dokumen baru dibuat oleh kirimPesanUI).
   - Surat: nilai / presensi / pelanggaran / info mapel hanya dibaca bila jenis surat yang dibuat memerlukannya,
     dibaca segar sekali per kunjungan lalu dipakai ulang untuk "Buat surat" berikutnya.
   - Arsip surat: hanya 60 terbaru dibaca (limit), bukan seluruh koleksi; kirim/hapus memperbarui arsip lokal.
     Kunci cache terpisah: 'surat:60' (orang tua) dan 'suratS:60' (siswa).
   - Tombol kirim/simpan dikunci setelah diklik agar tidak terkirim ganda. Tidak ada onSnapshot.
   CATATAN: halaman lain yang menulis ke 'siswa', 'pesan', 'surat', 'surat_siswa', 'nilai', 'pelanggaran'
   sebaiknya memanggil Memo.buang('nama') setelah berhasil.
===================================================== */

/* ---------- Pembantu surat ---------- */
/* data kepala sekolah (cadangan bila SEKOLAH belum memuat kolomnya) */
const KEPSEK=sk=>({nama:sk.kepala||sk.namaKepala||sk.kepsek||'I Nyoman Sukanada, S.Pd',nip:sk.nipKepala||sk.nip_kepala||sk.nipKepsek||'197007181995031002'});
const baris=(l,n,w=14)=>`${l.padEnd(w)}: ${n||'............'}\n`;
const ISI_KET=(sk,s,tambah='')=>`Yang bertanda tangan di bawah ini, Kepala ${sk}, menerangkan dengan sebenarnya bahwa:\n\n${baris('Nama',s.nama,10)}${baris('NIS / NISN',(s.nis||'-')+' / '+(s.nisn||'-'),10)}${baris('Kelas',s.kelas,10)}${tambah}`;
const sisipTambah=(isi,t)=>{t=(t||'').trim();if(!t)return isi;let i=isi.lastIndexOf('\n\nDemikian');if(i<0)i=isi.indexOf('\n\n- - - -');return i<0?isi+'\n\n'+t:isi.slice(0,i)+'\n\n'+t+isi.slice(i)};
/* ---------- Tata letak isi surat: rata kiri-kanan + titik dua sejajar ----------
   Teks polos dari template diubah menjadi HTML: paragraf (justify), baris "Label : isi" (tabel tanpa garis,
   titik dua satu kolom), dan baris dua kolom (blok tanda tangan). jadiTeks() mengembalikannya ke teks polos
   untuk WA dan arsip. */
const formatIsi=t=>{
 const KV=/^(\s*-\s+)?([^:\n.]{1,30}?)\s*:\s+(\S.*)$/,DUA=/\S {3,}\S/;
 const jenisBaris=l=>KV.test(l)?'kv':DUA.test(l)?'dua':'p';
 let out='';
 String(t).replace(/\r/g,'').split(/(\n[ \t]*\n(?:[ \t]*\n)*)/).forEach((b,i)=>{
  if(i%2){if((b.match(/\n/g)||[]).length>2)out+='<div style="height:34px"></div>';return}
  const L=b.split('\n').filter(l=>l.trim()!=='');
  for(let j=0;j<L.length;){
   const k=jenisBaris(L[j]);let g=[];
   while(j<L.length&&jenisBaris(L[j])===k)g.push(L[j++]);
   if(k==='kv')out+='<div class="kvb" style="display:grid;grid-template-columns:max-content 1.1em 1fr;margin:2px 0 8px 18px;text-align:justify">'+g.map(l=>{const m=KV.exec(l);return'<div class="kv" style="display:contents"><span class="k">'+esc(((m[1]||'')+m[2]).trim())+'</span><span class="c">:</span><span class="v">'+esc(m[3].trim())+'</span></div>'}).join('')+'</div>';
   else if(k==='dua')out+='<div class="dua" style="margin:0 0 4px">'+g.map(l=>{const c=l.trim().split(/ {3,}/);return'<div class="duar" style="display:grid;grid-template-columns:repeat('+c.length+',1fr);text-align:center">'+c.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'}).join('')+'</div>';
   else out+='<p style="margin:0 0 8px;text-align:justify;text-justify:inter-word">'+g.map(l=>esc(l.trim())).join('<br>')+'</p>';
  }});
 return out};
const jadiTeks=el=>[...el.children].map(n=>n.classList.contains('kvb')?[...n.querySelectorAll('.kv')].map(r=>r.querySelector('.k').textContent.trim()+' : '+r.querySelector('.v').textContent.trim()).join('\n'):n.classList.contains('dua')?[...n.children].map(r=>[...r.children].map(c=>c.textContent.trim()).join('          ')).join('\n'):(n.innerText??n.textContent).trim()).filter(Boolean).join('\n\n').trim()||(el.innerText??el.textContent).trim();
const SURAT_PENUTUP='<p style="margin-top:14px;text-align:justify">Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>';

/* ---------- Kode klasifikasi arsip (Permendagri 83/2022, kode arsip 400.3) ----------
   Peta jenis surat -> kode. Jenis yang tidak ada di peta memakai cadangan 400.3.5.02.
   Sesuaikan bila ada ketentuan khusus dari dinas. */
const ROMAWI=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const KODE_SURAT={
 'Panggilan Orang Tua':'400.3.5.02','Undangan Rapat Orang Tua':'400.3.5.02',
 'Pemberitahuan Nilai':'400.3.11.1','Pemberitahuan Hasil Belajar':'400.3.11.1','Pemberitahuan Ujian':'400.3.11.1',
 'Persetujuan Orang Tua':'400.3.5.06','Pemberitahuan Siswa Dikeluarkan':'400.3.5.09',
 'Peringatan Kehadiran':'400.3.5.02','Pemberitahuan Pelanggaran':'400.3.5.02','Pemberitahuan Umum':'400.3.5.02',
 'Pemberitahuan Kegiatan':'400.3.5.02','Permohonan Izin Orang Tua':'400.3.5.02'
};
const KODE_SISWA={
 'Keterangan Aktif Sekolah':'400.3.5.09','Keterangan Lulus':'400.3.11.1','Keterangan Pindah':'400.3.5.09',
 'Keterangan Diterima (Lolos Butuh)':'400.3.5.09','Izin Tidak Masuk Sekolah':'400.3.5.06',
 'Panggilan Siswa':'400.3.5.02','Peringatan Siswa':'400.3.5.06','Pernyataan Siswa':'400.3.5.06',
 'Rekomendasi Beasiswa':'400.3.5.10','Keterangan Berkelakuan Baik':'400.3.5.10','Pengantar Kegiatan':'400.3.5.15'
};
const kodeJenis=(mode,j)=>((mode==='siswa'?KODE_SISWA:KODE_SURAT)[j])||'400.3.5.02';
/* daftar kode yang bisa dipilih manual di form (12 kode dari daftar Permendagri 83/2022) */
const DAFTAR_KODE=[
 ['400.3.5.01','SK Pengangkatan PTK'],['400.3.5.02','Surat Undangan'],['400.3.5.03','Pelatihan, Bimtek, Sosialisasi'],
 ['400.3.5.06','Surat Pernyataan'],['400.3.5.08','Surat Tugas'],['400.3.5.09','Ket. Pindah / Mutasi / Titip Belajar Siswa'],
 ['400.3.5.10','Surat Rekomendasi'],['400.3.5.12','SPPD'],['400.3.5.15','Surat Pengantar'],
 ['400.3.11.1','Penilaian Akademik (Semester & Ujian)'],['400.3.11.2','Penilaian Non Akademik'],['400.3.11.3','Analisis dan Sistem Penilaian']
];

/* ---------- Surat untuk Orang Tua ----------
   gaya 'ortu' (bawaan) = "Yth. Bapak/Ibu...". acara:true = kolom hari/pukul/tempat tampil. */
const JENIS_SURAT={
 'Panggilan Orang Tua':{contoh:'Membahas ketidakhadiran siswa tanpa keterangan / Membahas penurunan hasil belajar / Membahas pelanggaran tata tertib sekolah / Membahas perkembangan perilaku siswa / Membahas masalah kedisiplinan siswa',perihal:'Panggilan Orang Tua/Wali',acara:true,tutup:'Demikian surat panggilan ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',isi:d=>`Dengan hormat,\n\nSehubungan dengan perlunya komunikasi dan kerja sama antara pihak sekolah dengan orang tua/wali peserta didik, kami mengundang Bapak/Ibu untuk hadir di sekolah guna membicarakan perkembangan dan kondisi peserta didik atas nama ${d.s.nama} (kelas ${d.s.kelas}).\n\nAdapun pertemuan tersebut dilaksanakan pada:\n\n${d.acara}${d.perlu?'Keperluan    : '+d.perlu+'\n':''}`},
 'Undangan Rapat Orang Tua':{contoh:'Rapat pembahasan program sekolah / Sosialisasi kegiatan pembelajaran / Pembahasan persiapan ujian / Pertemuan evaluasi hasil belajar siswa / Sosialisasi kegiatan perpisahan kelas IX',perihal:'Undangan Rapat Orang Tua/Wali',acara:true,tutup:'Demikian undangan ini kami sampaikan. Atas kehadiran dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',isi:d=>`Dengan hormat,\n\nDalam rangka meningkatkan komunikasi dan kerja sama antara pihak sekolah dengan orang tua/wali peserta didik, kami mengundang Bapak/Ibu orang tua/wali dari ananda ${d.s.nama} (kelas ${d.s.kelas}) untuk menghadiri pertemuan yang akan dilaksanakan pada:\n\n${d.acara}${d.perlu?'Agenda       : '+d.perlu+'\n':''}`},
 'Pemberitahuan Nilai':{contoh:'Pemberitahuan hasil evaluasi belajar / Pemberitahuan nilai yang belum mencapai KKTP / Perlunya peningkatan prestasi akademik',perihal:'Pemberitahuan Hasil Belajar',isi:d=>`Dengan hormat,\n\nKami menyampaikan informasi perkembangan hasil belajar ananda ${d.s.nama} (kelas ${d.s.kelas}) pada ${d.ta} semester ${d.sem} selama mengikuti kegiatan pembelajaran di sekolah.\n\nBerikut hasil belajar peserta didik:\n\n${d.mp.map(([m,f,k])=>`- ${m}: ${fx(f)} (${pred(f,k)})${f<k?' — belum mencapai KKTP':''}`).join('\n')||'- Belum ada nilai.'}\n\nRata-rata: ${d.mp.length?fx(avg(d.mp.map(x=>x[1]))):'-'}${d.perlu?'\n\nKeperluan: '+d.perlu:''}\n\nKami mengharapkan dukungan Bapak/Ibu untuk mendampingi dan memotivasi putra/putri dalam meningkatkan hasil belajar.`},
 'Peringatan Kehadiran':{contoh:'Sering tidak masuk sekolah tanpa keterangan / Jumlah ketidakhadiran meningkat / Perlu pendampingan orang tua untuk meningkatkan kehadiran',perihal:'Pemberitahuan Kehadiran Siswa',isi:d=>`Dengan hormat,\n\nBerdasarkan catatan kehadiran sekolah, kami menyampaikan bahwa kehadiran ananda ${d.s.nama} (kelas ${d.s.kelas}) perlu mendapatkan perhatian.\n\nBerikut rekapitulasi kehadiran:\n- Hadir: ${d.c.H}\n- Sakit: ${d.c.S}\n- Izin: ${d.c.I}\n- Tanpa keterangan: ${d.c.A}\nTingkat kehadiran ${d.h}% dari ${d.c.T} pertemuan${d.h<d.batas?`, di bawah batas ${d.batas}%`:''}.${d.perlu?'\n\nKeperluan: '+d.perlu:''}\n\nKami mengharapkan perhatian dan kerja sama Bapak/Ibu untuk meningkatkan kedisiplinan kehadiran peserta didik.`},
 'Pemberitahuan Pelanggaran':{contoh:'Terlambat datang ke sekolah berulang kali / Tidak mengikuti pembelajaran tanpa keterangan / Melanggar tata tertib berpakaian / Mengganggu ketertiban selama pembelajaran / Melakukan tindakan yang tidak sesuai dengan tata tertib sekolah',perihal:'Pemberitahuan Pelanggaran Tata Tertib',tutup:'Demikian pemberitahuan ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',isi:d=>`Dengan hormat,\n\nMelalui surat ini, kami memberitahukan kepada Bapak/Ibu bahwa berdasarkan pemantauan pihak sekolah, ananda ${d.s.nama} (kelas ${d.s.kelas}) perlu mendapatkan perhatian dan pembinaan terkait kedisiplinan serta tata tertib sekolah.\n\nAdapun kejadian yang menjadi perhatian sekolah adalah:\n\n${d.perlu||'............................'}${d.pl.length?`\n\nCatatan pelanggaran (total ${d.poin} poin):\n${d.pl.map(p=>`- ${tglID(p.tanggal,1)}: ${p.jenis} (${p.poin} poin)`).join('\n')}`:''}\n\nKami mengharapkan kerja sama Bapak/Ibu untuk memberikan bimbingan dan pembinaan kepada putra/putri agar kejadian serupa tidak terulang kembali.`},
 'Pemberitahuan Umum':{perihal:'Pemberitahuan',isi:d=>`Dengan hormat,\n\n${d.perlu||'Bersama surat ini kami menyampaikan pemberitahuan kepada Bapak/Ibu orang tua/wali dari '+d.s.nama+' (kelas '+d.s.kelas+').'}`},

 /* ---- tambahan ---- */
 'Pemberitahuan Kegiatan':{contoh:'Kunjungan edukasi / Pekan olahraga dan seni / Peringatan hari besar nasional / Lomba antar sekolah / Kegiatan pramuka',perihal:'Pemberitahuan Kegiatan Sekolah',acara:true,isi:d=>`Dengan hormat,\n\nSehubungan dengan program ${d.sk}, kami memberitahukan bahwa ananda ${d.s.nama} (kelas ${d.s.kelas}) akan mengikuti kegiatan ${d.perlu||'............'} yang dilaksanakan pada:\n\n${d.acara}\nKami mohon dukungan Bapak/Ibu agar ananda dapat mengikuti kegiatan tersebut.`},
 'Permohonan Izin Orang Tua':{contoh:'lomba mewakili sekolah / kegiatan perkemahan / kunjungan edukasi di luar sekolah / kegiatan ekstrakurikuler di luar jam sekolah',perihal:'Permohonan Izin Orang Tua/Wali',acara:true,isi:d=>`Dengan hormat,\n\nKami memohon izin Bapak/Ibu agar ananda ${d.s.nama} (kelas ${d.s.kelas}) diperkenankan mengikuti ${d.perlu||'kegiatan sekolah'} pada:\n\n${d.acara}`},
 'Persetujuan Orang Tua':{contoh:'kegiatan kunjungan edukasi / kegiatan perkemahan / pengambilan dan penggunaan dokumentasi foto siswa / kegiatan ekstrakurikuler',perihal:'Persetujuan Orang Tua/Wali',acara:true,isi:d=>`Dengan hormat,\n\nSehubungan dengan ${d.perlu||'kegiatan sekolah'} yang akan dilaksanakan pada:\n\n${d.acara}\nkami mohon persetujuan Bapak/Ibu. Mohon bagian di bawah ini diisi dan dikembalikan kepada wali kelas.\n\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nSURAT PERSETUJUAN\nYang bertanda tangan di bawah ini, orang tua/wali dari ${d.s.nama} (kelas ${d.s.kelas}), menyatakan  SETUJU / TIDAK SETUJU*  ananda mengikuti kegiatan tersebut.\n\nNama orang tua/wali : ............................\nTanda tangan        : ............................\n(*coret yang tidak perlu)`},
 'Pemberitahuan Ujian':{contoh:'Penilaian Tengah Semester / Penilaian Akhir Semester / Ujian Sekolah / Ujian Praktik',perihal:'Pemberitahuan Ujian',acara:true,isi:d=>`Dengan hormat,\n\nKami memberitahukan bahwa ananda ${d.s.nama} (kelas ${d.s.kelas}) akan mengikuti ${d.perlu||'ujian'} Tahun Pelajaran ${d.ta} Semester ${d.sem} yang dilaksanakan pada:\n\n${d.acara}\nMohon Bapak/Ibu membantu ananda mempersiapkan diri dan memastikan hadir tepat waktu.`},
 'Pemberitahuan Hasil Belajar':{contoh:'Pemberitahuan hasil belajar semester / Pemberitahuan nilai yang belum mencapai KKTP / Perlunya peningkatan prestasi akademik',perihal:'Pemberitahuan Hasil Belajar dan Kehadiran',isi:d=>`Dengan hormat,\n\nBerikut kami sampaikan hasil belajar ananda ${d.s.nama} (kelas ${d.s.kelas}) Tahun Pelajaran ${d.ta} Semester ${d.sem}:\n\n${d.mp.map(([m,f,k])=>`- ${m}: ${fx(f)} (${pred(f,k)})${f<k?' — belum tuntas':''}`).join('\n')||'- Nilai belum tersedia.'}\n\nKehadiran: ${d.c.T?d.h+'%':'-'} (Hadir ${d.c.H}, Izin ${d.c.I}, Sakit ${d.c.S}, Alpa ${d.c.A}).${d.perlu?'\n\nKeperluan: '+d.perlu:''}\n\nMohon Bapak/Ibu terus mendampingi dan memotivasi ananda.`},
 'Pemberitahuan Siswa Dikeluarkan':{contoh:'dikarenakan sudah tidak mengikuti pembelajaran selama satu semester di kelas / dikarenakan melakukan pelanggaran berat terhadap tata tertib sekolah / atas permintaan orang tua/wali',perihal:'Pemberitahuan',isi:d=>`Dengan hormat,\n\nBerdasarkan rapat sekolah berkaitan dengan tindak lanjut peraturan sekolah dan tata tertib siswa, dinyatakan bahwa putra/putri Bapak/Ibu:\n\n${baris('Nama',d.s.nama,8)}${baris('Kelas',d.s.kelas,8)}${baris('Alamat',d.s.alamat,8)}\ntelah dikeluarkan dari sekolah dan dikembalikan kepada orang tua/wali ${d.perlu||'dikarenakan sudah tidak mengikuti pembelajaran selama satu semester di kelas'}. Segala daya upaya telah dilakukan sekolah agar yang bersangkutan tetap masuk sekolah, namun tidak berhasil.\n\nOleh karena itu, sejak diterbitkannya surat ini, yang bersangkutan dihilangkan hak dan kewajibannya selaku siswa ${d.sk}.`}
};

/* ---------- Surat untuk Siswa ----------
   gaya 'ket'   = surat keterangan (judul + nomor di tengah, tanpa "Yth.", tanpa kalimat penutup umum)
   gaya 'siswa' = "Kepada Yth. Ananda ..." ; tanpaTtd:true = tanda tangan sudah ada di isi surat */
const JENIS_SURAT_SISWA={
 'Keterangan Aktif Sekolah':{contoh:'Persyaratan pengajuan beasiswa / Persyaratan administrasi bantuan pendidikan / Persyaratan pendaftaran kegiatan / Persyaratan administrasi lainnya',gaya:'ket',perihal:'SURAT KETERANGAN AKTIF SEKOLAH',isi:d=>`Yang bertanda tangan di bawah ini, Kepala ${d.sk}, menerangkan bahwa:\n\n${baris('Nama',d.s.nama,16)}${baris('NIS',d.s.nis,16)}${baris('Kelas',d.s.kelas,16)}${baris('Tahun Pelajaran',d.ta,16)}\nAdalah benar peserta didik aktif pada ${d.sk}.\n\nSurat keterangan ini dibuat untuk keperluan ${d.perlu||'............................'}.\n\nDemikian surat keterangan ini dibuat agar dapat dipergunakan sebagaimana mestinya.`},
 'Keterangan Lulus':{contoh:'Persyaratan pendaftaran sekolah lanjutan / Persyaratan administrasi / Persyaratan beasiswa',gaya:'ket',perihal:'SURAT KETERANGAN LULUS',isi:d=>ISI_KET(d.sk,d.s)+`\nBerdasarkan keputusan rapat dewan guru, yang bersangkutan dinyatakan LULUS dari ${d.sk} pada Tahun Pelajaran ${d.ta}.${d.perlu?'\n\nSurat keterangan ini dibuat untuk keperluan '+d.perlu+'.':''}\n\nSurat keterangan ini berlaku sementara sampai ijazah diterbitkan dan dapat dipergunakan sebagaimana mestinya.`},
 'Keterangan Pindah':{labelPerlu:'Sekolah tujuan',gaya:'ket',perihal:'SURAT KETERANGAN PINDAH SEKOLAH',isi:d=>ISI_KET(d.sk,d.s)+`\nAdalah benar siswa ${d.sk} yang mengajukan pindah ke ${d.perlu||'............................'}.\n\nDemikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`},
 'Izin Tidak Masuk Sekolah':{contoh:'sakit / ada keperluan keluarga / mengikuti acara keluarga',gaya:'sekolah',acara:true,hanyaTgl:true,tanpaTtd:true,tutup:'',perihal:'Izin Tidak Masuk Sekolah',isi:d=>`Dengan hormat,\n\nDengan ini saya memberitahukan bahwa anak saya:\n\n${baris('Nama',d.s.nama,8)}${baris('Kelas',d.s.kelas,8)}\nTidak dapat mengikuti kegiatan pembelajaran pada tanggal ${d.tglA} karena ${d.perlu||'............................'}.\n\nDemikian pemberitahuan ini disampaikan. Atas perhatian Bapak/Ibu Guru, saya ucapkan terima kasih.\n\nHormat saya,\nOrang Tua/Wali\n\n\n(............................)`},
 'Panggilan Siswa':{contoh:'Pembinaan kedisiplinan / Konsultasi hasil belajar / Klarifikasi ketidakhadiran',gaya:'siswa',acara:true,tutup:'',perihal:'Panggilan Siswa',isi:d=>`Dengan hormat,\n\nSehubungan dengan perlunya pembinaan dan pengarahan kepada peserta didik, kami meminta kepada:\n\n${baris('Nama',d.s.nama,8)}${baris('Kelas',d.s.kelas,8)}\nUntuk hadir menghadap wali kelas/guru BK pada:\n\n${d.acara}\nUntuk keperluan ${d.perlu||'............................'}.\n\nDemikian surat ini disampaikan agar dapat dilaksanakan sebagaimana mestinya.`},
 'Peringatan Siswa':{contoh:'terlambat datang ke sekolah berulang kali / tidak mengikuti pembelajaran tanpa keterangan / melanggar tata tertib berpakaian / mengganggu ketertiban selama pembelajaran',gaya:'siswa',perihal:'Peringatan Siswa',isi:d=>`Dengan hormat,\n\nBerdasarkan catatan kesiswaan, ananda ${d.s.nama} (kelas ${d.s.kelas}) telah melakukan pelanggaran tata tertib ${d.sk}${d.pl&&d.pl.length?` dengan total ${d.poin} poin`:''}: ${d.perlu||'............................'}.\n\nDengan surat ini ananda diberi PERINGATAN agar tidak mengulangi perbuatan tersebut. Apabila diulangi, sekolah akan mengambil tindakan sesuai ketentuan yang berlaku.`},
 'Pernyataan Siswa':{contoh:'terlambat datang ke sekolah berulang kali / tidak masuk sekolah tanpa keterangan / melanggar tata tertib berpakaian',kosongAwal:true,gaya:'ket',tanpaTtd:true,perihal:'SURAT PERNYATAAN SISWA',isi:d=>`Saya yang bertanda tangan di bawah ini:\n\n${baris('Nama',d.s.nama,8)}${baris('NIS',d.s.nis,8)}${baris('Kelas',d.s.kelas,8)}\nDengan ini menyatakan bahwa saya bersedia menaati seluruh tata tertib sekolah, mengikuti kegiatan pembelajaran dengan baik, serta tidak mengulangi pelanggaran yang telah dilakukan${d.perlu?' yaitu '+d.perlu:''}.\n\nApabila saya melanggar pernyataan ini, saya bersedia mengikuti pembinaan sesuai ketentuan sekolah.\n\nDemikian surat pernyataan ini dibuat dengan sebenarnya tanpa adanya paksaan dari pihak mana pun.\n\nMengetahui,                                   Yang membuat pernyataan,\nOrang Tua/Wali                                Siswa\n\n\n(........................)                    (${d.s.nama})`},
 'Rekomendasi Beasiswa':{contoh:'Program Indonesia Pintar (PIP) / beasiswa prestasi / beasiswa siswa berprestasi tingkat kabupaten',gaya:'ket',perihal:'SURAT REKOMENDASI BEASISWA',isi:d=>ISI_KET(d.sk,d.s)+`\nAdalah benar siswa ${d.sk} yang berkelakuan baik dan layak direkomendasikan untuk mengikuti seleksi ${d.perlu||'beasiswa'}.\n\nDemikian surat rekomendasi ini dibuat untuk dipergunakan sebagaimana mestinya.`},
 'Keterangan Berkelakuan Baik':{contoh:'Persyaratan beasiswa / Persyaratan melanjutkan sekolah / Persyaratan administrasi lainnya',gaya:'ket',perihal:'SURAT KETERANGAN BERKELAKUAN BAIK',isi:d=>ISI_KET(d.sk,d.s)+`\nAdalah benar siswa ${d.sk} dan selama menjadi siswa di sekolah ini yang bersangkutan berkelakuan baik serta tidak pernah terlibat pelanggaran berat maupun tindak pidana.${d.perlu?'\n\nSurat keterangan ini dibuat untuk keperluan '+d.perlu+'.':''}\n\nDemikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`},
 'Pengantar Kegiatan':{contoh:'lomba tingkat kecamatan / kunjungan ke instansi / observasi dan penelitian',gaya:'ket',acara:true,perihal:'SURAT PENGANTAR KEGIATAN',isi:d=>ISI_KET(d.sk,d.s)+`\nDiberi tugas mengikuti kegiatan ${d.perlu||'............................'} yang dilaksanakan pada:\n\n${d.acara}\nMohon kiranya yang bersangkutan dapat diterima dan dibantu seperlunya. Terima kasih.`},
 'Keterangan Diterima (Lolos Butuh)':{labelPerlu:'Asal sekolah',gaya:'ket',perihal:'SURAT KETERANGAN LOLOS BUTUH',isi:d=>`Yang bertanda tangan di bawah ini, Kepala ${d.sk}, memberikan surat keterangan kepada:\n\n${baris('Nama',d.s.nama,14)}${baris('Kelas',d.s.kelas,14)}${baris('NISN',d.s.nisn,14)}${baris('Jenis kelamin',d.s.jk,14)}${baris('Asal sekolah',d.perlu,14)}\nBahwa yang bersangkutan benar-benar diterima di ${d.sk}.\n\nDemikian surat keterangan ini diberikan untuk dipergunakan sebagaimana mestinya.`}
};

const AdmKomunikasi={

/* ---------- Notifikasi ---------- */
async notifikasi(){
 const [[K],SA0]=await Promise.all([KM(),Memo.ambil('siswa')]),SA=[...SA0].sort(byNama);let P=[];
 Q('main').innerHTML=`<h1>Notifikasi</h1><p><small>Pesan yang dikirim guru kepada orang tua siswa tampil di sini. Anda juga dapat mengirim notifikasi sebagai Kepala Sekolah.</small></p>
  <div class=alat><label>Kelas<select id=fk><option value="">Semua kelas</option>${K.map(k=>`<option>${esc(k)}</option>`).join('')}</select></label><label>Pengirim<select id=fp><option value="">Semua</option><option value="admin">Admin / Kepala Sekolah</option><option value="guru">Guru</option></select></label><input id=q placeholder="Cari siswa / pesan..."><span class=sp></span><button class=btn id=kr>Kirim notifikasi</button><button class=btn2 id=ex>Ekspor Excel</button><button class="btn2 ghost" id=mu>Muat ulang</button></div>
  <div class=card id=hasil>Memuat...</div>`;
 let H,R;
 const gam=()=>{const k=Q('fk').value,p=Q('fp').value,q=Q('q').value.toLowerCase();
  const L=P.filter(x=>(!k||x.kelas==k)&&(!p||(x.peran||'guru')==p)&&(!q||JSON.stringify([x.nama,x.pesan,x.dari,x.guru]).toLowerCase().includes(q))).sort((a,b)=>(b.dibuat||0)-(a.dibuat||0));
  H=['Tanggal','Kelas','Siswa (orang tua)','Pengirim','Pesan'];R=L.map(x=>[tglID(x.tanggal,1),x.kelas,x.nama,(x.peran=='admin'?'Kepala Sekolah':x.guru||x.dari||'Guru'),x.pesan]);
  Q('hasil').innerHTML=`<p><small>${L.length} pesan.</small></p>`+tabel([...H,''],L.map((x,i)=>`<tr>${R[i].map((v,j)=>`<td${j==4?' style="white-space:normal;min-width:240px"':''}>${esc(v)}</td>`).join('')}<td>${x.hp?`<a class=btn2 target=_blank rel=noopener href="${esc(linkWA(x.hp,x.pesan))}">WA</a> `:''}<button class="btn2 bahaya" data-d="${x.id}">Hapus</button></td></tr>`))};
 /* paksa=true membaca segar dari server; tanpa paksa memakai cache bila masih valid */
 const muat=async paksa=>{try{P=await Memo.ambil('pesan',paksa);gam()}catch(e){Q('hasil').textContent='Gagal memuat.';toast(e.message,false)}};
 ['fk','fp'].forEach(i=>Q(i).onchange=gam);Q('q').oninput=gam;
 Q('hasil').onclick=async e=>{const id=e.target.dataset.d;if(!id||!confirm('Hapus pesan ini?'))return;
  try{await DB.remove('pesan',id);
   const c=Memo.lihat('pesan');if(c){const i=c.findIndex(z=>z.id===id);if(i>=0){c.splice(i,1);Memo.sahkan('pesan')}}   // perbarui cache lokal
   P=P.filter(z=>z.id!==id);gam();toast('Pesan dihapus')}catch(x){toast('Gagal: '+x.message,false)}};
 Q('kr').onclick=()=>kirimPesanUI({siswa:SA,dari:'Kepala Sekolah',peran:'admin',labelSemua:'Semua orang tua siswa',onSent:()=>muat(true)});
 Q('mu').onclick=()=>muat(true);
 Q('ex').onclick=()=>H&&exportCSV('notifikasi',H,R);muat(true)},

/* ---------- Pintasan menu ---------- */

/* ---------- Surat untuk banyak siswa (mode: 'ortu' | 'siswa') ---------- */
async surat(paksa=false,mode='ortu'){
 const SIS=mode==='siswa',SET=SIS?JENIS_SURAT_SISWA:JENIS_SURAT,KOL=SIS?'surat_siswa':'surat',KUNCI=(SIS?'suratS':'surat')+':60';
 if(paksa)['siswa',KUNCI,KOL,'nilai','pelanggaran'].forEach(n=>Memo.buang(n));
 const [[K],SA]=await Promise.all([KM(),Memo.ambil('siswa')]),sk=SEKOLAH;let arsip=[],HASIL=[];
 /* data berat dibaca hanya bila perlu, segar sekali per kunjungan lalu dipakai ulang */
 let mi=null,PA=null;const segar=new Set(),baca=n=>{const p=!segar.has(n);segar.add(n);return Memo.ambil(n,p)};
 const presSemua=async()=>PA||(PA=await presensiEfektif(()=>true));
 Q('main').innerHTML=`<h1>${SIS?'Surat untuk Siswa':'Surat untuk Orang Tua'}</h1>
  <div class=alat><button class="btn2${SIS?'':' aktif'}" id=m1>Surat Orang Tua</button><button class="btn2${SIS?' aktif':''}" id=m2>Surat Siswa</button></div>
  <div class=card><h3>1. Pilih jenis surat dan siswa</h3>
   <div class=alat><label>Jenis surat<select id=js>${Object.keys(SET).map(j=>`<option>${j}</option>`).join('')}</select></label><label>Kelas<select id=kl><option value="">Semua kelas</option>${K.map(k=>`<option>${esc(k)}</option>`).join('')}</select></label><input id=cq placeholder="Cari nama / NIS..."><button class=btn2 id=pa>Pilih semua yang tampil</button><button class=btn2 id=pb>Kosongkan</button><button class="btn2 ghost" id=mu>Muat ulang data</button></div>
   <p><small>Terpilih: <b id=jp>0</b> siswa (boleh dari beberapa kelas; daftar menampilkan maksimal 80).</small></p><div class=daftar-centang id=ds></div></div>
  <div class=card><h3>2. Isi surat</h3><form class=fm id=fs style="max-width:none;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
   <label>Tanggal surat<input type=date name=tgl value="${hariIni()}" required></label><label>Kode surat <small>(menyesuaikan jenis surat, boleh diganti)</small><select name=kode id=kode>${DAFTAR_KODE.map(([k,n])=>`<option value="${k}">${k} — ${esc(n)}</option>`).join('')}</select></label><label>Nomor urut <small>(isi manual)</small><input name=urut id=urut autocomplete=off placeholder="mis. 012"></label><label style="grid-column:1/-1"><small>Nomor surat yang tercetak:</small> <b id=nopv></b></label><label>Lampiran<input name=lamp value="-"></label>
   <label>Perihal<input name=perihal id=ph></label><label id=l1>Hari/tanggal<input type=date name=tglAcara></label><label id=l2>Pukul<input name=pukul placeholder="mis. 08.00 WITA - selesai"></label><label id=l3>Tempat<input name=tempat value="${esc(sk.nama||'Sekolah')}"></label>
   <label id=lpo style="grid-column:1/-1">Keperluan <small>(pilih sesuai jenis surat)</small><select id=po></select></label>
   <label id=lpr style="grid-column:1/-1"><span id=lbl>Keperluan (tulis sendiri)</span><input name=perlu id=pr></label>
   <label style="grid-column:1/-1">Keterangan tambahan <small>(opsional, diisi guru)</small><textarea name=tambah rows=2 placeholder="Informasi khusus kondisi siswa, akan disisipkan di badan surat"></textarea></label>
   <div class=alat style="grid-column:1/-1"><button class=btn>Buat surat</button></div></form></div>
  <div id=hs></div>
  <div class=card><h3>${SIS?'Arsip surat siswa':'Arsip surat terkirim ke orang tua'}</h3><p><small>Menampilkan 60 surat terbaru.</small></p><div id=ar>Memuat...</div></div>`;
 Q('m1').onclick=()=>AdmKomunikasi.surat(false,'ortu');Q('m2').onclick=()=>AdmKomunikasi.surat(false,'siswa');
 const pil=new Set(),jenis=()=>SET[Q('js').value];
 const gamDaftar=()=>{const k=Q('kl').value,q=Q('cq').value.toLowerCase(),L=SA.filter(s=>(!k||s.kelas==k)&&(!q||(s.nama+' '+s.nis).toLowerCase().includes(q))).sort((a,b)=>urutKelas(a.kelas,b.kelas)||byNama(a,b)).slice(0,80);
  Q('ds').innerHTML=L.map(s=>`<label class=ck><input type=checkbox value="${esc(s.nis)}"${pil.has(String(s.nis))?' checked':''}>${esc(s.nama)} <small>(${esc(s.kelas)} · ${esc(s.nis)})</small></label>`).join('')||'Tidak ada siswa.';Q('jp').textContent=pil.size;return L};
 const opsi=J=>(J.contoh||'').split(' / ').map(x=>x.trim()).filter(Boolean);
 const sinkron=()=>{const J=jenis(),O=opsi(J),v=Q('po').value;
  if(!O.length){Q('lpr').hidden=!J.labelPerlu;return}
  Q('lpr').hidden=v!=='__s';Q('pr').value=v==='__s'?'':v;if(v==='__s')Q('pr').focus()};
 const gantiJenis=()=>{const J=jenis(),O=opsi(J);Q('ph').value=J.perihal;
  Q('lpo').hidden=!O.length;
  Q('po').innerHTML=(J.kosongAwal?'<option value="">(Tanpa keterangan khusus)</option>':'')+O.map(o=>`<option>${esc(o)}</option>`).join('')+'<option value="__s">Lainnya (tulis sendiri)...</option>';
  Q('lbl').textContent=J.labelPerlu||'Keperluan (tulis sendiri)';Q('pr').value='';sinkron();
  ['l1','l2','l3'].forEach(i=>Q(i).hidden=!J.acara||(J.hanyaTgl&&i!=='l1'))};
 /* ganti jenis surat -> kode surat menyesuaikan; ganti kode / nomor urut / tanggal -> pratinjau nomor diperbarui (isiNo didefinisikan di bawah) */
 Q('js').onchange=()=>{gantiJenis();setKode();isiNo()};['kode','urut'].forEach(i=>Q(i).oninput=()=>isiNo());Q('fs').tgl.onchange=()=>isiNo();
 Q('po').onchange=sinkron;Q('kl').onchange=gamDaftar;Q('cq').oninput=gamDaftar;
 Q('ds').onchange=e=>{e.target.checked?pil.add(e.target.value):pil.delete(e.target.value);Q('jp').textContent=pil.size};
 Q('pa').onclick=()=>{gamDaftar().forEach(s=>pil.add(String(s.nis)));gamDaftar()};Q('pb').onclick=()=>{pil.clear();gamDaftar()};
 Q('mu').onclick=()=>{if(pil.size&&!confirm('Muat ulang data dari server? Pilihan siswa dan surat yang belum dikirim akan hilang.'))return;AdmKomunikasi.surat(true,mode)};
 gantiJenis();gamDaftar();

 /* nomor surat otomatis (format Permendagri 83/2022): KodeArsip/NoUrut/SMPN.20.KONSEL/BulanRomawi/Tahun.
    Urutan dilanjutkan dari nomor tertinggi tahun itu di arsip (60 terbaru); cocok untuk format lama maupun baru. */
 const SING=sk.singkatan||'SMPN.20.KONSEL';
 /* kode surat menyesuaikan jenis surat (siswa / orang tua) tetapi boleh dipilih ulang */
 const setKode=()=>{Q('kode').value=kodeJenis(mode,Q('js').value)};
 /* nomor urut TIDAK terisi sendiri; arsip hanya dipakai untuk saran di placeholder */
 const urutSaran=()=>{const f=Q('fs'),th=new Date((f.tgl.value||hariIni())+'T00:00:00').getFullYear(),re=new RegExp('^[\\d.]+/(\\d+)/(?:.*/)?'+th+'$');
  return String(arsip.reduce((m,x)=>{const r=re.exec(x.nomor||'');return r?Math.max(m,+r[1]):m},0)+1).padStart(3,'0')};
 /* nomor jadi = Kode/NoUrut/SMPN.20.KONSEL/BulanRomawi/Tahun. Bila nomor urut kosong -> nomor kosong (ditulis tangan).
    Bila nomor urut diisi lengkap dengan garis miring (mis. 400.3.5.02/012/...), dipakai apa adanya. */
 const nomorJadi=()=>{const f=Q('fs'),u=(f.urut.value||'').trim();if(!u)return'';if(u.includes('/'))return u;
  const d=new Date((f.tgl.value||hariIni())+'T00:00:00');return `${f.kode.value}/${u}/${SING}/${ROMAWI[d.getMonth()]}/${d.getFullYear()}`};
 const isiNo=()=>{const f=Q('fs');if(!f)return;f.urut.placeholder='saran: '+urutSaran();Q('nopv').textContent=nomorJadi()||'(kosong, ditulis tangan setelah dicetak)'};
 setKode();isiNo();

 /* arsip: hanya 60 terbaru (limit). Bila query terbatas kosong/gagal, jatuh ke DB.list agar hasil tetap benar. */
 const pemuatArsip=async()=>{
  try{const s=await firebase.firestore().collection('sagu_'+KOL).orderBy('dibuat','desc').limit(60).get();
   if(s.docs.length)return s.docs.map(d=>({...d.data(),id:d.id}))}catch(_){}
  return(await DB.list(KOL)).sort((a,b)=>(b.dibuat||0)-(a.dibuat||0)).slice(0,60)};
 const gamArsip=()=>{Q('ar').innerHTML=tabel(['Tanggal','Nomor','Siswa','Kelas','Jenis','Perihal',''],[...arsip].sort((a,b)=>(b.dibuat||0)-(a.dibuat||0)).slice(0,60).map(x=>`<tr><td>${esc(tglID(x.tanggal,1))}</td><td>${esc(x.nomor||'-')}</td><td>${esc(x.nama)}</td><td>${esc(x.kelas)}</td><td>${esc(x.jenis)}</td><td>${esc(x.perihal)}</td><td><button class="btn2 bahaya" data-d="${x.id}">Hapus</button></td></tr>`))};
 const muatArsip=async p=>{try{arsip=await Memo.ambil(KUNCI,p,pemuatArsip);gamArsip();isiNo()}catch(e){Q('ar').textContent='Gagal memuat arsip.'}};
 Q('ar').onclick=async e=>{const id=e.target.dataset.d;if(!id||!confirm('Hapus surat dari arsip'+(SIS?'?':' (orang tua tidak lagi melihatnya)?')))return;
  try{await DB.remove(KOL,id);
   const c=Memo.lihat(KUNCI);if(c){const i=c.findIndex(z=>z.id===id);if(i>=0){c.splice(i,1);Memo.sahkan(KUNCI)}}   // perbarui lokal, tanpa baca ulang
   arsip=arsip.filter(z=>z.id!==id);gamArsip()}catch(x){toast(x.message,false)}};
 muatArsip();

 Q('fs').onsubmit=async e=>{e.preventDefault();const T=SA.filter(s=>pil.has(String(s.nis))).sort((a,b)=>urutKelas(a.kelas,b.kelas)||byNama(a,b));
  if(!T.length)return toast('Pilih minimal satu siswa pada langkah 1.',false);
  const v=Object.fromEntries(new FormData(e.target)),J=jenis(),jn=Q('js').value,gaya=J.gaya||'ortu';v.no=nomorJadi();
  /* baca hanya yang dibutuhkan jenis surat ini */
  const perluNilai=jn==='Pemberitahuan Nilai'||jn==='Pemberitahuan Hasil Belajar',perluPres=jn==='Peringatan Kehadiran'||jn==='Pemberitahuan Hasil Belajar',perluPel=jn==='Pemberitahuan Pelanggaran'||jn==='Peringatan Siswa';
  let na=[],pa=[],pla=[];
  try{if(perluNilai&&!mi)mi=await infoMapel();
   [na,pa,pla]=await Promise.all([perluNilai?baca('nilai'):[],perluPres?presSemua():[],perluPel?baca('pelanggaran'):[]])}
  catch(x){return toast('Gagal memuat data: '+x.message,false)}
  const tg=new Date(v.tgl+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),kota=sk.tempatSurat||sk.desa||sk.kelurahan||sk.kota||'Sabulakoa',kep=KEPSEK(sk);
  const tglA=v.tglAcara?tglID(v.tglAcara):'............';
  const acara=`Hari/tanggal : ${tglA}\nPukul        : ${v.pukul||'............'}\nTempat       : ${v.tempat||'............'}\n`;
  HASIL=T.map(s=>{const me=x=>String(x.nis)==String(s.nis)||(x.nama==s.nama&&x.kelas==s.kelas),nl=na.filter(me),pr=pa.filter(me),pl=pla.filter(me);
   const c={H:0,I:0,S:0,A:0,T:pr.length};pr.forEach(p=>c[{Hadir:'H',Izin:'I',Sakit:'S',Alpa:'A'}[p.status]]++);
   const mp=[...new Set(nl.map(x=>x.mapel))].sort().map(m=>[m,akhir(nl.filter(x=>x.mapel==m),cfg(mi,m,s.kelas)),kk(mi,m,s.kelas)]).filter(x=>x[1]!=null);
   const isi0=J.isi({s,sk:sk.nama||'sekolah',ta:TA(),sem:SEM(),mp,c,h:pct(c.H,c.T),batas:AKTIF.batasHadir||75,pl,poin:pl.reduce((a,p)=>a+ +p.poin,0),acara,tglA,perlu:v.perlu||''});
   const isi=sisipTambah(isi0,v.tambah);
   const kepala=gaya==='ket'
    ?`<h3 style="text-align:center;text-decoration:underline;margin:16px 0 2px">${esc((v.perihal||'').toUpperCase())}</h3><p style="text-align:center;margin:0 0 14px">Nomor: ${esc(v.no||'............')}</p>`
    :`<table style="border:0;width:100%;font-size:13px"><tr><td style="border:0;padding:2px 0;width:90px">Nomor</td><td style="border:0;padding:2px 0">: ${esc(v.no||'-')}</td><td style="border:0;padding:2px 0"></td></tr><tr><td style="border:0;padding:2px 0">Lampiran</td><td style="border:0;padding:2px 0" colspan=2>: ${esc(v.lamp||'-')}</td></tr><tr><td style="border:0;padding:2px 0">Perihal</td><td style="border:0;padding:2px 0" colspan=2>: <b>${esc(v.perihal)}</b></td></tr></table>`
     +(gaya==='siswa'
       ?`<p style="margin:14px 0 4px">Kepada Yth.<br>Ananda <b>${esc(s.nama)}</b> (Kelas ${esc(s.kelas)})<br>di Tempat</p>`
       :gaya==='sekolah'?`<p style="margin:14px 0 4px">Kepada Yth.<br>Wali Kelas ${esc(s.kelas)}<br>${esc(sk.nama||'Sekolah')}<br>di Tempat</p>`
       :`<p style="margin:14px 0 4px">Yth. ${(w=>w?'Bapak/Ibu <b>'+esc(w)+'</b><br>Orang Tua/Wali dari':'Bapak/Ibu Orang Tua/Wali dari')(s.wali||s.namaWali||s.ortu||s.namaOrtu)}<br><b>${esc(s.nama)}</b> (Kelas ${esc(s.kelas)})<br>di Tempat</p>`);
   const penutup=J.tutup!==undefined?(J.tutup?`<p style="margin-top:14px;text-align:justify">${esc(J.tutup)}</p>`:''):gaya==='ket'?'':gaya==='siswa'?'<p style="margin-top:14px;text-align:justify">Atas perhatian ananda, kami ucapkan terima kasih.</p>':SURAT_PENUTUP;
   const ttdBlok=J.tanpaTtd?'':`<div style="display:table;margin:18px 0 0 auto;text-align:left;line-height:1.4;break-inside:avoid;page-break-inside:avoid"><div>${esc(kota)}, ${esc(tg)}</div><div>Kepala ${esc(sk.nama||'Sekolah')}</div><div style="height:66px"></div><div style="font-weight:bold">${esc(kep.nama.toUpperCase())}</div><div>NIP. ${esc(kep.nip)}</div></div>`;
   return{s,isi,html:`<div class="surat" data-nis="${esc(s.nis)}" style="width:210mm;max-width:100%;min-height:297mm;margin:0 auto 18px;padding:20mm 20mm 20mm 25mm;box-sizing:border-box;background:#fff;color:#000;box-shadow:0 0 6px rgba(0,0,0,.25)">${kopHtml()}${kepala}
    <div class="isi" contenteditable="true" style="white-space:normal;line-height:1.55;text-align:justify;text-justify:inter-word">${formatIsi(isi)}</div>${penutup}
    ${ttdBlok}<div class="alat tak-cetak" style="margin-top:12px"><button class=btn2 data-wa="${esc(s.nis)}">Kirim WA</button></div></div>`}});
  Q('hs').innerHTML=`<div class=card><h3>3. Hasil &mdash; ${HASIL.length} surat</h3><p><small>Isi surat dapat diedit langsung (klik pada teks) sebelum dicetak atau dikirim.</small></p><div class=alat><button class=btn id=cp>Cetak semua</button><button class=btn2 id=kk>${SIS?'Simpan ke arsip':'Kirim ke orang tua (aplikasi)'}</button></div></div><div id=hl>${HASIL.map(x=>x.html).join('')}</div>`;
  Q('hs').scrollIntoView({behavior:'smooth'});
  const ambil=()=>[...Q('hl').querySelectorAll('.surat')].map(d=>({nis:d.dataset.nis,isi:jadiTeks(d.querySelector('.isi'))}));
  Q('cp').onclick=()=>{const c=Q('hl').cloneNode(true);c.querySelectorAll('.tak-cetak').forEach(x=>x.remove());c.querySelectorAll('[contenteditable]').forEach(x=>x.removeAttribute('contenteditable'));
   c.querySelectorAll('.surat').forEach((x,i,a)=>x.setAttribute('style','color:#000;'+(i<a.length-1?'break-after:page;page-break-after:always':'')));
   cetakHtml('<style>@page{size:A4 portrait;margin:20mm 20mm 20mm 25mm}html,body{margin:0;background:#fff}.surat{box-sizing:border-box;width:100%}</style>'+c.innerHTML)};
  Q('hl').onclick=e=>{const n=e.target.dataset.wa;if(!n)return;const s=SA.find(x=>String(x.nis)==n),t=ambil().find(x=>x.nis==n);
   if(!s.hp)return toast('Siswa ini belum punya nomor HP.',false);
   open(linkWA(s.hp,`*${(sk.nama||'').toUpperCase()}*\n${v.perihal}\n\n${SIS?`Kepada Ananda ${s.nama} (${s.kelas})`:`Yth. Orang Tua/Wali ${s.nama} (${s.kelas})`}\n\n${t.isi}`))};
  Q('kk').onclick=async()=>{if(!confirm(SIS?`Simpan ${HASIL.length} surat ke arsip?`:`Kirim ${HASIL.length} surat ke akun orang tua masing-masing?`))return;
   const btn=Q('kk');btn.disabled=true;   // cegah klik ganda (surat terkirim dua kali)
   const isi=ambil(),baru=[];
   try{for(let i=0;i<isi.length;i+=400){const b=fs.batch();isi.slice(i,i+400).forEach((x,j)=>{const s=SA.find(z=>String(z.nis)==x.nis),
      ref=fs.collection(KOL).doc(),d={nis:String(s.nis),nama:s.nama,kelas:s.kelas,jenis:jn,perihal:v.perihal,nomor:v.no||'',lampiran:v.lamp||'-',tanggal:v.tgl,isi:x.isi,keperluan:v.perlu||'',tambahan:v.tambah||'',dari:ME.nama,ta:TA(),sem:SEM(),dibuat:Date.now()+j};
     b.set(ref,d);baru.push({id:ref.id,...d})});await b.commit()}
    /* arsip diperbarui lokal: surat baru di depan, tetap maksimal 60 */
    const c=Memo.lihat(KUNCI);
    if(c){c.unshift(...baru);c.sort((a,b)=>(b.dibuat||0)-(a.dibuat||0));c.length=Math.min(c.length,60);arsip=c;Memo.sahkan(KUNCI);gamArsip()}else muatArsip(true);
    toast(SIS?`${isi.length} surat tersimpan di arsip`:`${isi.length} surat terkirim ke orang tua`)}
   catch(x){btn.disabled=false;Memo.buang(KUNCI);Memo.buang(KOL);toast('Gagal menyimpan: '+x.message,false)}}}}
};