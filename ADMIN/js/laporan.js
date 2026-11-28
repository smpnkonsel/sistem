/* =====================================================
   ADMIN > LAPORAN
   Halaman: Leger Nilai (+keputusan naik/tidak naik), Rekap Presensi, Laporan Siswa (pelanggaran dari semua guru), Grafik Sekolah.

   OPTIMASI FIRESTORE:
   - Leger: 'nilai' dan presensi dibaca SEGAR satu kali per kunjungan halaman (akurasi keputusan naik/tidak naik),
     lalu dipakai ulang untuk semua kelas/tombol (Tampilkan, Rekap semua kelas). Tidak ada baca per klik.
   - Data siswa lewat cache pusat Memo; daftar siswa per kelas disaring di memori.
   - Laporan Siswa: siswa & pelanggaran lewat cache; filter hanya menyaring di memori.
   - Tombol "Muat ulang" memaksa baca ulang. Tidak ada onSnapshot.
   Penulisan ke koleksi apa pun otomatis membuat cache koleksi itu kedaluwarsa (kait di firebase-config.js).
===================================================== */

const AdmLaporan={

/* ---------- Leger Nilai ----------
   Rekap nilai akhir semua mapel per siswa. Keputusan: Tidak Naik bila jumlah mapel belum tuntas >= batas
   (Pengaturan Aplikasi > "Batas mapel belum tuntas", bawaan 3). Kelas IX: Lulus / Tidak Lulus. */
async leger(){
 const [K]=await KM(),mi=await infoMapel(),batas=+CTL('batasBelumTuntas',3);let H,R,JUDUL='';
 /* data dibaca segar sekali per kunjungan, lalu dipakai ulang */
 let segar=new Set(),PR={},PRALL=null;
 // Nilai dibaca per kelas (baca segar sekali per kunjungan untuk tiap kelas); 'Rekap semua kelas' membaca seluruhnya, hanya bila diminta.
 const nilaiKelas=kl=>{const k='nilai:'+kl,p=!segar.has(k);segar.add(k);return DB.list('nilai',{kelas:kl,paksa:p})},
  nilaiSemua=()=>{const p=!segar.has('nilai');segar.add('nilai');return Memo.ambil('nilai',p)};
 const presKelas=async kl=>PRALL?PRALL.filter(p=>p.kelas==kl):(PR[kl]||(PR[kl]=await presensiEfektif(p=>p.kelas==kl,kl)));
 const presSemua=async()=>PRALL||(PRALL=await presensiEfektif(()=>true));
 shell('Leger Nilai',`${sel('kl','Kelas',K)}<button class=btn id=go>Tampilkan</button><button class=btn2 id=sm>Rekap semua kelas</button><button class=btn2 id=ex>Unduh CSV</button><button class=btn2 id=xl>Unduh Excel</button><button class=btn2 onclick=print()>Cetak</button><button class="btn2 ghost" id=mu>Muat ulang</button>`);
 const hitung=(kl,sis,nl,pr)=>{const mp=[...new Set(nl.map(n=>n.mapel))].sort(),ix=tingkat(kl)=='IX';
  const d=sis.map(s=>{const v=mp.map(m=>akhir(nl.filter(n=>samaSiswa(n,s)&&n.mapel==m),cfg(mi,m,kl))),a=v.filter(x=>x!=null),belum=mp.filter((m,i)=>v[i]!=null&&v[i]<kk(mi,m,kl)),x=pr.filter(p=>p.nama==s.nama),h=pct(x.filter(p=>p.status=='Hadir').length,x.length);
   const ket=!a.length?'Belum ada nilai':belum.length>=batas?(ix?'Tidak Lulus':'Tidak Naik'):(ix?'Lulus':'Naik');
   return{s,v,jml:a.reduce((p,c)=>p+c,0),r:a.length?avg(a):null,belum,h:x.length?h:null,ket}});
  d.forEach(x=>x.k=x.r==null?'-':1+d.filter(y=>y.r!=null&&y.r>x.r).length);d.sort((a,b)=>(a.k=='-')-(b.k=='-')||a.k-b.k);return{mp,d,ix}};
 Q('go').onclick=async()=>{try{const kl=Q('kl').value,[sa,na]=await Promise.all([Memo.ambil('siswa'),nilaiKelas(kl)]),
   sis=sa.filter(s=>s.kelas==kl).sort(byNama),nl=na.filter(n=>n.kelas==kl),pr=await presKelas(kl),{mp,d,ix}=hitung(kl,sis,nl,pr);
  H=['Peringkat','NIS','Nama',...mp,'Jumlah','Rata-rata','Mapel belum tuntas','Kehadiran %','Keputusan'];
  R=d.map(x=>[x.k,x.s.nis||'',x.s.nama,...x.v.map(f=>f==null?'-':fx(f)),x.r==null?'-':fx(x.jml),x.r==null?'-':fx(x.r),x.belum.length,x.h==null?'-':x.h+'%',x.ket]);
  JUDUL=`Leger Nilai ${kl} — ${TA()} ${SEM()}`;
  const n=t=>d.filter(x=>x.ket==t).length,ya=ix?'Lulus':'Naik',tdk=ix?'Tidak Lulus':'Tidak Naik';
  Q('hasil').innerHTML=`<div class=grid><div class="card stat"><span>Siswa</span><b>${d.length}</b></div><div class="card stat"><span>${ya}</span><b>${n(ya)}</b></div><div class="card stat"><span>${tdk}</span><b>${n(tdk)}</b></div></div>`+
   tabel(H,R.map(r=>`<tr>${r.map((v,j)=>`<td${(j>=3&&j<3+mp.length&&v!='-'&&+v<kk(mi,mp[j-3],kl))||v==tdk?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))+
   `<p><small>Keputusan: <b>${tdk}</b> bila mapel belum tuntas (di bawah KKTP) berjumlah ${batas} atau lebih. Batas dapat diubah di Pengaturan Aplikasi. Nilai akhir dihitung dari bobot formatif, sumatif, dan ujian (STS/SAS) tiap mapel.</small></p>`}
  catch(e){toast('Gagal memuat data: '+e.message,false)}};
 Q('sm').onclick=async()=>{try{const [sa,na,pa]=await Promise.all([Memo.ambil('siswa'),nilaiSemua(),presSemua()]),baris=[];
  for(const k of K){const sis=sa.filter(s=>s.kelas==k).sort(byNama),{d,ix}=hitung(k,sis,na.filter(n=>n.kelas==k),pa.filter(p=>p.kelas==k)),c=t=>d.filter(x=>x.ket==t).length;
   baris.push([k,sis.length,d.filter(x=>x.r!=null).length,c(ix?'Lulus':'Naik'),c(ix?'Tidak Lulus':'Tidak Naik')])}
  H=['Kelas','Siswa','Sudah bernilai','Naik / Lulus','Tidak naik / Tidak lulus'];R=baris;JUDUL=`Rekap Kenaikan Kelas — ${TA()} ${SEM()}`;
  Q('hasil').innerHTML='<h3>Rekap semua kelas</h3>'+tabel(H,baris.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`))}
  catch(e){toast('Gagal memuat data: '+e.message,false)}};
 /* Muat ulang: kosongkan memori halaman; data dibaca lagi (segar) saat Tampilkan / Rekap ditekan */
 Q('mu').onclick=()=>{segar=new Set();PR={};PRALL=null;Memo.buang('siswa');H=R=null;Q('hasil').innerHTML='';toast('Data akan dibaca ulang saat Tampilkan ditekan.')};
 Q('ex').onclick=()=>H&&exportCSV('leger-nilai',H,R);
 Q('xl').onclick=()=>H&&exportXLS('leger-nilai',H,R,JUDUL)},

rekapPresensi(){return Rekap()},

/* ---------- Laporan Siswa: pelanggaran yang dicatat semua guru ---------- */
async laporanSiswa(){
 const [K]=await KM(),bp=AKTIF.batasPoin||50;let H,R,SA,PL;
 shell('Laporan Siswa — Pelanggaran',`${sel('kl','Kelas',K,1)}<label>Siswa<select id=sw><option value="">Semua</option></select></label><label>Dari<input type=date id=d1></label><label>Sampai<input type=date id=d2></label><button class=btn id=go>Tampilkan</button><button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button><button class="btn2 ghost" id=mu>Muat ulang</button>`);
 /* siswa & pelanggaran lewat cache bersama; paksa=true membaca ulang dari server */
 const muatData=async paksa=>{[SA,PL]=await Promise.all([Memo.ambil('siswa',paksa),Memo.ambil('pelanggaran',paksa)])};
 await muatData();
 const isi=()=>{const k=Q('kl').value;Q('sw').innerHTML='<option value="">Semua</option>'+SA.filter(s=>!k||s.kelas==k).sort(byNama).map(s=>`<option value="${esc(s.nis)}">${esc(s.nama)}</option>`).join('')};
 Q('kl').onchange=()=>{isi();Q('go').click()};isi();
 Q('go').onclick=()=>{const k=Q('kl').value,n=Q('sw').value,a=Q('d1').value,b=Q('d2').value;
  const L=PL.filter(p=>(!k||p.kelas==k)&&(!n||String(p.nis)==n)&&(!a||p.tanggal>=a)&&(!b||p.tanggal<=b)).sort((x,y)=>String(y.tanggal).localeCompare(String(x.tanggal)));
  const per={};L.forEach(p=>{const key=(p.nis||'')+'|'+p.nama,o=per[key]=per[key]||{nama:p.nama,kelas:p.kelas,n:0,poin:0};o.n++;o.poin+=+p.poin||0});
  const rk=Object.values(per).sort((x,y)=>y.poin-x.poin);
  H=['Tanggal','Kelas','Siswa','Jenis pelanggaran','Poin','Dicatat oleh'];R=L.map(p=>[tglID(p.tanggal,1),p.kelas,p.nama,p.jenis,p.poin,p.guru||'-']);
  Q('hasil').innerHTML=`<h3>Ringkasan per siswa</h3>`+tabel(['Siswa','Kelas','Jumlah pelanggaran','Total poin','Keterangan'],rk.map(o=>`<tr><td>${esc(o.nama)}</td><td>${esc(o.kelas)}</td><td>${o.n}</td><td${o.poin>=bp?' class=low':''}>${o.poin}</td><td${o.poin>=bp?' class=low':''}>${o.poin>=bp?'Melewati batas '+bp+' poin':'-'}</td></tr>`))+
   `<h3 style="margin-top:22px">Rincian pelanggaran (${L.length})</h3>`+tabel(H,R.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`))};
 Q('mu').onclick=async()=>{try{await muatData(true);isi();Q('go').click();toast('Data dimuat ulang.')}catch(e){toast('Gagal memuat ulang: '+e.message,false)}};
 Q('ex').onclick=()=>H&&exportCSV('laporan-pelanggaran',H,R);Q('go').click()},

grafik(){return Grafik()}
};