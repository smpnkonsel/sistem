/* =====================================================
   LAPORAN UMUM — dipakai admin, guru, dan wali kelas
   Rekap Presensi dan Grafik. (Leger & Laporan Siswa punya versi sendiri di ADMIN/js/laporan.js dan GURU/js/laporan.js.)
===================================================== */
async function Rekap(){const [K,M]=await KM();let H,R;
 shell('Rekap Presensi',`${sel('kl','Kelas',K)}${sel('mp','Mapel',M,1)}<label>Jenis<select id=jn><option value="reguler">Mapel Reguler</option><option value="kokurikuler">Kokurikuler</option><option value="">Keduanya (terpisah)</option></select></label><label>Bulan<input type=month id=bl value="${hariIni().slice(0,7)}"></label><button class=btn id=go>Tampilkan</button><button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('go').onclick=async()=>{const kl=Q('kl').value,mp=Q('mp').value,jn=Q('jn').value,bl=Q('bl').value,batas=AKTIF.batasHadir||75,sis=await siswaKelas(kl);
  const pr=await presensiEfektif(p=>p.kelas==kl&&(!mp||p.mapel==mp)&&String(p.tanggal).startsWith(bl));
  H=['No','NIS','Nama','Hadir','Izin','Sakit','Alpa','Total','%'];R=[];
  const bagian=(jn?[jn]:['reguler','kokurikuler']).map(j=>{
   const lb=j==='kokurikuler'?'Kokurikuler':'Mapel Reguler',pj=pr.filter(p=>(j==='kokurikuler')===!!p.kok);
   const rows=sis.map((s,i)=>{const x=pj.filter(p=>samaSiswa(p,s)),c=t=>x.filter(p=>p.status==t).length,p=pct(c('Hadir'),x.length);return[i+1,s.nis||'',s.nama,c('Hadir'),c('Izin'),c('Sakit'),c('Alpa'),x.length,x.length?p+'%':'-',x.length&&p<batas,lb]});
   R.push(...rows);
   return`<h3>${lb}</h3>`+tabel(H,rows.map(r=>`<tr>${r.slice(0,9).map((v,j)=>`<td${r[9]&&j==8?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))});
  Q('hasil').innerHTML=bagian.join('')+`<p><small>Persentase di bawah ${batas}% diberi warna peringatan.</small></p>`};
 Q('ex').onclick=()=>H&&exportCSV('rekap-presensi',[...H,'Jenis'],R.map(r=>[...r.slice(0,9),r[10]]))}
 
async function Grafik(){const [K]=await KM(),mi=await infoMapel();
 shell('Grafik',`${sel('kl','Kelas',K,1)}<button class=btn id=go>Tampilkan</button>`);
 Q('go').onclick=async()=>{const kl=Q('kl').value,f=x=>!kl||x.kelas==kl,nl=(await DB.list('nilai',{kelas:kl||undefined})).filter(f),pr=await presensiEfektif(f,kl||undefined);
  Q('hasil').innerHTML=`<div class="grid g2">${[1,2,3].map(i=>`<div class=card><canvas id=g${i}></canvas></div>`).join('')}</div>`;
  const mp=[...new Set(nl.map(n=>n.mapel))].sort(),bl=[...new Set(pr.map(p=>String(p.tanggal).slice(0,7)))].sort();
  const warna=getComputedStyle(document.documentElement).getPropertyValue('--nm-accent').trim()||'#2B86E8';
  const ch2=(id,type,t,lb,d)=>{Chart.getChart(id)?.destroy();new Chart(Q(id),{type,data:{labels:lb,datasets:[{label:t,data:d,backgroundColor:warna,borderColor:warna}]},options:{plugins:{title:{display:true,text:t}}}})};
  ch2('g1','bar','Rata-rata nilai per mapel',mp,mp.map(m=>fx(avg(nl.filter(n=>n.mapel==m).map(n=>n.nilai)))));
  ch2('g2','line','Kehadiran per bulan (%)',bl,bl.map(b=>{const x=pr.filter(p=>String(p.tanggal).startsWith(b));return pct(x.filter(p=>p.status=='Hadir').length,x.length)}));
  ch2('g3','bar','Nilai di atas KKTP per mapel (%)',mp,mp.map(m=>{const x=nl.filter(n=>n.mapel==m);return pct(x.filter(n=>+n.nilai>=kk(mi,m,n.kelas)).length,x.length)}))}}
