/* =====================================================
   GURU > WALI KELAS (muncul bila admin menetapkan guru sebagai wali kelas)
   Dashboard Kelas, Data Siswa & Orang Tua, Rekap Kehadiran, Rekap Nilai, Catatan Perkembangan,
   Kemajuan RCHK (hanya melihat — pengisian RCHK ada di Wali Siswa), Pengolahan & Cetak Rapor, Laporan Siswa.
   Nilai berasal dari guru mata pelajaran dan tidak bisa diubah dari sini.
===================================================== */
const GuruWaliKelas={

async dashboard(){
 SCOPE='wali';const kls=[...ME.waliKelas].sort(urutKelas);
 shell('Dashboard Kelas',`${sel('kl','Kelas',kls)}<button class=btn id=go>Tampilkan</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('hasil').className='';
 const tampil=async()=>{const kl=Q('kl').value;Q('hasil').innerHTML='<div class=card>Memuat data kelas...</div>';
  try{const [sis,nil0,pre0,pel0,cat0,jad,mi,lb]=await Promise.all([siswaKelas(kl),DB.list('nilai'),DB.list('presensi').then(ratakanPresensi),DB.list('pelanggaran'),DB.list('catatan'),DB.list('jadwal'),infoMapel(),hariLibur()]);
   const ink=x=>x.kelas==kl,d={nil:nil0.filter(ink),pre:pre0.filter(ink).filter(p=>!lb(p.tanggal)),pel:pel0.filter(ink),cat:cat0.filter(ink),mi},bh=AKTIF.batasHadir||75,bp=AKTIF.batasPoin||50;
   const R=sis.map(s=>({s,...ringkasSiswa(s,d)})),mapel=[...new Set([...jad.filter(j=>j.kelas==kl).map(j=>j.mapel),...d.nil.map(n=>n.mapel)])].filter(Boolean).sort();
   const K=mapel.map(mp=>{const n=new Set(d.nil.filter(x=>x.mapel==mp).map(x=>x.nama)).size,gr=[...new Set(d.nil.filter(x=>x.mapel==mp).map(x=>x.guru))].filter(Boolean).join(', ');
    return`<tr><td>${esc(mp)}</td><td>${esc(gr)||'-'}</td><td>${n} / ${sis.length}</td><td${n<sis.length?' class=low':''}>${n==0?'Belum ada nilai':n<sis.length?'Belum lengkap':'Lengkap'}</td></tr>`});
   const lengkap=mapel.filter(mp=>new Set(d.nil.filter(x=>x.mapel==mp).map(x=>x.nama)).size>=sis.length&&sis.length).length,hd=d.pre.filter(p=>p.status=='Hadir').length,perhatian=R.filter(r=>(r.hadir!=null&&r.hadir<bh)||r.belum.length||r.poin>=bp);
   const cd=[['Siswa',sis.length],['Kehadiran',d.pre.length?pct(hd,d.pre.length)+'%':'-'],['Rata-rata nilai',R.some(r=>r.rata!=null)?fx(avg(R.filter(r=>r.rata!=null).map(r=>r.rata))):'-'],['Nilai lengkap',lengkap+' / '+mapel.length+' mapel'],['Perlu perhatian',perhatian.length]];
   Q('hasil').innerHTML=`<div class=grid>${cd.map(([l,v])=>`<div class="card stat"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    <div class=card><h3>Kelengkapan nilai per mapel &mdash; ${esc(kl)}</h3>${tabel(['Mapel','Guru pengisi','Siswa dinilai','Status'],K)}</div>
    <div class=card><h3>Ringkasan siswa</h3>${tabel(['No','Nama','Kehadiran','Rata-rata nilai','Mapel belum tuntas','Poin pelanggaran','Catatan','Perhatian'],R.map((r,i)=>{const p=(r.hadir!=null&&r.hadir<bh)||r.belum.length||r.poin>=bp;
     return`<tr><td>${i+1}</td><td>${esc(r.s.nama)}</td><td${r.hadir!=null&&r.hadir<bh?' class=low':''}>${r.hadir==null?'-':r.hadir+'%'}</td><td>${r.rata==null?'-':fx(r.rata)}</td><td>${r.belum.length?esc(r.belum.join(', ')):'-'}</td><td${r.poin>=bp?' class=low':''}>${r.poin}</td><td>${r.catatan}</td><td${p?' class=low':''}>${p?'Ya':'-'}</td></tr>`}))}
    <p><small>Nilai berasal dari input seluruh guru mata pelajaran dan tidak bisa diubah dari halaman wali kelas. Batas kehadiran ${bh}%, batas poin pelanggaran ${bp}.</small></p></div>`}
  catch(e){Q('hasil').innerHTML='<div class=card>Gagal memuat data kelas.</div>';toast('Gagal memuat: '+e.message,false)}};
 Q('go').onclick=tampil;Q('kl').onchange=tampil;tampil()},

siswa(){SCOPE='wali';return Page({t:'Data Siswa & Orang Tua (Wali Kelas)',col:'siswa',f:[['nis','NIS/NISN','text'],['nama','Nama lengkap','text'],['kelas','Kelas','text'],['jk','L/P','text'],['agama','Agama','text'],['hp','No HP / WA orang tua','text']],ro:1,wa:1})},
presensi(){SCOPE='wali';return Rekap()},
nilai(){SCOPE='wali';return GuruLaporan.rekapNilai()},
catatan(){SCOPE='wali';return Page({t:'Catatan Perkembangan Siswa (Wali Kelas)',col:'catatan',f:[['tanggal','Tanggal','date'],['kelas','Kelas','select','@kelas'],['nama','Siswa','siswa'],['jenis','Jenis','select',['Positif','Perlu perbaikan','Prestasi','Kedisiplinan','Pembinaan','Perkembangan']],['catatan','Catatan','textarea'],['guru','Dicatat oleh','ro']]})},
rchk(){SCOPE='wali';return RchkLihat()},
laporanSiswa(){SCOPE='wali';return GuruLaporan.laporanSiswa()},

/* ---------- Pengolahan Rapor ---------- */
async rapor(){
 SCOPE='wali';const kls=[...ME.waliKelas].sort(urutKelas);let R=[];
 shell('Pengolahan Rapor',`${sel('kl','Kelas',kls)}<button class=btn id=sd>Susun / perbarui dari data</button><button class=btn2 id=sm>Simpan catatan</button><button class=btn2 id=pk>Tandai diperiksa</button><button class=btn2 id=kd>Kembalikan ke draf</button><button class=btn2 id=ct>Cetak semua</button>`);
 Q('hasil').className='';
 const muat=async()=>{const kl=Q('kl').value;R=(await DB.list('rapor')).filter(r=>r.kelas==kl).sort((a,b)=>a.nama>b.nama?1:-1);
  Q('hasil').innerHTML=`<div class=card>${R.length?tabel(['No','Nama','Rata-rata','Hadir','Sikap','Catatan wali kelas','Status',''],R.map((r,i)=>{const rt=r.nilai.filter(x=>x.nilai!=null),kunci=r.status=='terbit'?' disabled':'';
   return`<tr><td>${i+1}</td><td>${esc(r.nama)}</td><td>${rt.length?fx(avg(rt.map(x=>x.nilai))):'-'}</td><td>${r.hadir?.total?pct(r.hadir.H,r.hadir.total)+'%':'-'}</td><td><select data-s="${r.id}"${kunci}>${SIKAP.map(v=>`<option${v==r.sikap?' selected':''}>${v}</option>`).join('')}</select></td><td><input data-c="${r.id}" value="${esc(r.catatanWali)}" maxlength="300" style="min-width:260px"${kunci}></td><td${r.status=='draf'?' class=low':''}>${STATUS_R[r.status]}</td><td><button class=btn2 data-p="${r.id}">Cetak</button></td></tr>`}))
   +`<p><small>Alur: Susun dari data &rarr; isi sikap &amp; catatan &rarr; Tandai diperiksa &rarr; admin sekolah menerbitkan. Nilai disalin dari input guru mapel dan tidak bisa diubah di sini; susun ulang bila nilai berubah (rapor yang sudah terbit tidak ikut berubah).</small></p>`:'Belum ada rapor untuk kelas ini pada '+esc(TA())+' '+esc(SEM())+'. Klik "Susun / perbarui dari data".'}</div>`};
 const simpan=async status=>{const b=fs.batch();let n=0;
  R.filter(r=>r.status!='terbit').forEach(r=>{const s=Q('hasil').querySelector(`[data-s="${r.id}"]`).value,c=Q('hasil').querySelector(`[data-c="${r.id}"]`).value.trim(),u={sikap:s,catatanWali:c};
   if(status=='diperiksa'&&r.status=='draf'){if(!c)return;u.status='diperiksa'}
   if(status=='draf'&&r.status=='diperiksa')u.status='draf';
   b.update(fs.collection('rapor').doc(r.id),u);n++});
  if(!n)return toast('Tidak ada rapor yang bisa diubah.',false);await b.commit();await muat()};
 Q('sd').onclick=async()=>{try{const r=await susunRapor(Q('kl').value);toast(r.n+' rapor disusun'+(r.lewat?`, ${r.lewat} sudah terbit (tidak diubah)`:''));await muat()}catch(e){toast('Gagal menyusun: '+e.message,false)}};
 Q('sm').onclick=async()=>{try{await simpan();toast('Catatan tersimpan')}catch(e){toast('Gagal: '+e.message,false)}};
 Q('pk').onclick=async()=>{try{const kosong=R.filter(r=>r.status=='draf'&&!Q('hasil').querySelector(`[data-c="${r.id}"]`).value.trim()).length;await simpan('diperiksa');toast(kosong?`${kosong} rapor belum diisi catatan wali kelas (tidak ditandai diperiksa)`:'Rapor ditandai diperiksa',!kosong)}catch(e){toast('Gagal: '+e.message,false)}};
 Q('kd').onclick=async()=>{try{await simpan('draf');toast('Dikembalikan ke draf')}catch(e){toast('Gagal: '+e.message,false)}};
 Q('ct').onclick=()=>cetakRapor(R);Q('kl').onchange=muat;
 Q('hasil').onclick=e=>{const id=e.target.dataset.p;if(id)cetakRapor(R.filter(r=>r.id==id))};muat()}
};