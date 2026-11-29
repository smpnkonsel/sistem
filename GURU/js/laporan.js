/* =====================================================
   GURU > LAPORAN
   Leger Nilai (mapel yang diampu / semua mapel untuk wali kelas), Rekap Presensi, Rekap Nilai (wali kelas), Laporan Siswa, Grafik.
===================================================== */
const GuruLaporan={

async leger(){const [K]=await KM(),mi=await infoMapel();let H,R;
 shell('Leger Nilai',`${sel('kl','Kelas',K)}<button class=btn id=go>Tampilkan</button><button class=btn2 id=ex>Unduh CSV</button><button class=btn2 id=xl>Unduh Excel</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('go').onclick=async()=>{const kl=Q('kl').value,sis=await siswaKelas(kl),nl=(await DB.list('nilai')).filter(n=>n.kelas==kl),mp=[...new Set(nl.map(n=>n.mapel))].sort();
  const d=sis.map(s=>{const v=mp.map(m=>akhir(nl.filter(n=>samaSiswa(n,s)&&n.mapel==m),cfg(mi,m,kl))),a=v.filter(x=>x!=null);return{s,v,r:a.length?avg(a):null}});
  d.forEach(x=>x.k=x.r==null?'-':1+d.filter(y=>y.r!=null&&y.r>x.r).length);d.sort((a,b)=>(a.k=='-')-(b.k=='-')||a.k-b.k);
  H=['Peringkat','NIS','Nama',...mp,'Rata-rata'];R=d.map(x=>[x.k,x.s.nis||'',x.s.nama,...x.v.map(f=>f==null?'-':fx(f)),x.r==null?'-':fx(x.r)]);
  Q('hasil').innerHTML=tabel(H,R.map(r=>`<tr>${r.map((v,j)=>`<td${j>=3&&j<r.length-1&&v!='-'&&+v<kk(mi,mp[j-3],kl)?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))};
 Q('ex').onclick=()=>H&&exportCSV('leger-nilai',H,R);Q('xl').onclick=()=>H&&exportXLS('leger-nilai',H,R,'Leger Nilai '+TA()+' '+SEM())},

rekapPresensi(){return Rekap()},

async rekapNilai(){
 SCOPE='wali';const kls=[...ME.waliKelas].sort(urutKelas),mi=await infoMapel();let H,R;
 shell('Rekap Nilai',`${sel('kl','Kelas',kls)}<button class=btn id=go>Tampilkan</button><button class=btn2 id=ex>Unduh CSV</button><button class=btn2 id=xl>Unduh Excel</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('hasil').className='';
 /* ASUMSI: mapel reguler. Ubah sesuai struktur infoMapel() */
 const reguler=m=>{const o=mi?.[m]||{},k=String(o.kategori||o.jenis||o.kelompok||'').toLowerCase();return !k||k.includes('reguler')};
 Q('go').onclick=async()=>{const kl=Q('kl').value,sis=await siswaKelas(kl),nl=(await DB.list('nilai')).filter(n=>n.kelas==kl);
  const mp=[...new Set(nl.map(n=>n.mapel))].filter(Boolean).filter(reguler).sort();
  const d=sis.map(s=>{const v=mp.map(m=>akhir(nl.filter(n=>samaSiswa(n,s)&&n.mapel==m),cfg(mi,m,kl))),a=v.filter(x=>x!=null),r=a.length?avg(a):null;
   /* Naik: semua mapel reguler terisi dan tidak ada yang di bawah KKM */
   const naik=mp.length>0&&v.every((x,j)=>x!=null&&x>=kk(mi,mp[j],kl));
   return{s,v,r,naik}}).sort((a,b)=>a.s.nama>b.s.nama?1:-1);
  H=['No','Nama','NIS',...mp,'Rata-rata','Keterangan'];
  R=d.map((x,i)=>[i+1,x.s.nama,x.s.nis||'',...x.v.map(f=>f==null?'-':fx(f)),x.r==null?'-':fx(x.r),x.naik?'Naik':'Tidak Naik']);
  const info=[['Satuan Pendidikan','SMP NEGERI 20 KONAWE SELATAN'],['Kelas',kl],['Mata Pelajaran','Seluruh Mata Pelajaran Reguler'],['Semester',SEM()],['Tahun Pelajaran',TA()]];
  const th=`<tr><th rowspan=2>No</th><th rowspan=2>Nama</th><th rowspan=2>NIS</th><th colspan=${Math.max(mp.length,1)}>Nilai</th><th rowspan=2>Rata-rata</th><th rowspan=2>Keterangan</th></tr><tr>${mp.length?mp.map(m=>`<th>${esc(m)}</th>`).join(''):'<th>-</th>'}</tr>`;
  const tr=R.map(r=>`<tr>${r.map((v,j)=>{const nilai=j>=3&&j<r.length-2,low=nilai&&v!='-'&&+v<kk(mi,mp[j-3],kl),ket=j==r.length-1;
    return`<td${j==1?' style="text-align:left"':''}${low||(ket&&v!='Naik')?' class=low':''}>${ket||j==r.length-2?'<b>'+esc(v)+'</b>':esc(v)}</td>`}).join('')}</tr>`).join('');
  Q('hasil').innerHTML=`<div class=card>
   <table style="border:0;width:100%;margin-bottom:12px">${info.map(([a,b])=>`<tr><td style="border:0;font-weight:700;width:220px;text-align:left">${a}</td><td style="border:0;width:20px">:</td><td style="border:0;text-align:left">${esc(b)}</td></tr>`).join('')}</table>
   ${sis.length?`<div style="overflow-x:auto"><table><thead>${th}</thead><tbody>${tr}</tbody></table></div>`:'Belum ada siswa di kelas ini.'}
   <p><small>Nilai berasal dari guru mata pelajaran. Naik = semua mapel reguler terisi dan tidak ada yang di bawah KKM.</small></p></div>`};
 Q('ex').onclick=()=>H&&exportCSV('rekap-nilai',H,R);
 Q('xl').onclick=()=>H&&exportXLS('rekap-nilai',H,R,'Rekap Nilai '+TA()+' '+SEM());
 Q('go').onclick();Q('kl').onchange=()=>Q('go').onclick()},

/* ---------- Laporan Siswa ----------
   Data dibaca per NIS (presensiRingkas / bacaNis di util.js), karena aturan Firestore hanya mengizinkan
   pembacaan terfilter nis atau guruId. Kehadiran dari presensi_siswa. */
async laporanSiswa(){
 const qn=new URLSearchParams(location.search).get('nis');
 if(qn&&(ME.binaan||[]).some(b=>String(b.nis)==String(qn)))SCOPE='binaan';
 const [K]=await KM(),mi=await infoMapel(),all=await siswaSemua(),
  kunci=s=>String(s.nis||s.nama);
 shell('Laporan Siswa',`${sel('kl','Kelas',K)}<label>Siswa<select id=sw></select></label><button class=btn id=go>Tampilkan</button><button class=btn2 onclick=print()>Cetak</button>`);
 const isi=()=>{Q('sw').innerHTML=all.filter(s=>s.kelas==Q('kl').value).sort(byNama)
  .map(s=>`<option value="${esc(kunci(s))}">${esc(s.nama)}</option>`).join('')};
 Q('kl').onchange=isi;
 const awal=qn&&all.find(s=>String(s.nis)==qn);
 if(awal)Q('kl').value=awal.kelas;
 isi();
 if(awal)Q('sw').value=kunci(awal);

 Q('go').onclick=async()=>{
  const kl=Q('kl').value,
   s=all.find(x=>x.kelas==kl&&kunci(x)==Q('sw').value);
  if(!s){Q('hasil').innerHTML='Siswa tidak ditemukan.';return}
  const nm=s.nama;
  Q('hasil').innerHTML='Memuat...';
  const aman=async(f,nama)=>{try{return await f()}catch(e){console.warn('Gagal membaca '+nama+':',e);return null}};
  const [nl0,pr0,ct0,pl0]=await Promise.all([
   aman(()=>bacaNis('nilai',s.nis),'nilai'),aman(()=>presensiRingkas(s.nis),'presensi'),
   aman(()=>bacaNis('catatan',s.nis),'catatan'),aman(()=>bacaNis('pelanggaran',s.nis),'pelanggaran')]);
  const nl=nl0||[],pr=pr0||[],ct=ct0||[],pl=pl0||[],gagal=[['nilai',nl0],['kehadiran',pr0],['catatan',ct0],['pelanggaran',pl0]].filter(x=>x[1]===null).map(x=>x[0]);
  const mp=[...new Set(nl.map(n=>n.mapel))].sort(),
   c=t=>pr.filter(p=>p.status==t).length,
   poin=pl.reduce((a,p)=>a+ +p.poin,0);
  Q('hasil').innerHTML=
   (gagal.length?`<p class=bahaya>Tidak dapat dibaca (ditolak server): ${esc(gagal.join(', '))}.</p>`:'')+
   `<h3>${esc(nm)} — ${esc(kl)} ${s.nis?'(NIS '+esc(s.nis)+')':''}</h3>`+
   tabel(['Mapel','Nilai akhir','Predikat','Status'],mp.map(m=>{
    const cf=cfg(mi,m,kl),f=akhir(nl.filter(n=>n.mapel==m),cf);
    return f==null?'':`<tr><td>${esc(m)}</td><td>${fx(f)}</td><td>${pred(f,cf.kktp)}</td><td${f<cf.kktp?' class=low':''}>${f>=cf.kktp?'Tuntas':'Belum tuntas'}</td></tr>`}))+
   `<h3 style="margin-top:22px">Kehadiran: ${pr.length?pct(c('Hadir'),pr.length)+'%':'-'}</h3>`+
   `<p>${pr.length
     ?`Hadir ${c('Hadir')}, Izin ${c('Izin')}, Sakit ${c('Sakit')}, Alpa ${c('Alpa')} dari ${pr.length} pertemuan.`
     :'Belum ada data presensi untuk siswa ini.'}</p>`+
   `<h3>Catatan sikap</h3>`+
   tabel(['Tanggal','Jenis','Catatan'],ct.map(x=>`<tr><td>${esc(x.tanggal)}</td><td>${esc(x.jenis)}</td><td>${esc(x.catatan)}</td></tr>`))+
   `<h3 style="margin-top:22px">Pelanggaran (total ${poin} poin)</h3>`+
   tabel(['Tanggal','Jenis','Poin'],pl.map(x=>`<tr><td>${esc(x.tanggal)}</td><td>${esc(x.jenis)}</td><td>${esc(x.poin)}</td></tr>`))};
 if(awal)Q('go').click()},

grafik(){return Grafik()}
};