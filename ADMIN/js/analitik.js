/* =====================================================
   ANALITIK SEKOLAH — khusus admin.
   Sumber: master siswa/kelas, presensi, nilai, tugas_online/pengumpulan,
   ujian/jawaban, dan rapor. Data mengikuti TA/semester aktif SAKTI.
   Pembacaan subkoleksi tugas/ujian dilakukan saat tombol Muat Analitik ditekan.
===================================================== */
const AdmAnalitik={
 charts:[],
 h(v){return esc(String(v??''))},
 destroy(){this.charts.forEach(c=>{try{c.destroy()}catch(_){}});this.charts=[]},
 chart(id,type,title,labels,data,label){const el=document.getElementById(id);if(!el||typeof Chart==='undefined')return;const c=new Chart(el,{type,data:{labels,datasets:[{label,data,backgroundColor:['#2563eb','#0d9488','#f59e0b','#dc2626','#8b5cf6','#64748b'],borderColor:'#2563eb',borderWidth:1,tension:.25}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type==='doughnut'||type==='pie'},title:{display:false}},scales:type==='doughnut'||type==='pie'?{}:{y:{beginAtZero:true}}}});this.charts.push(c)},
 async render(){
  if(!ADM())throw Error('Halaman ini khusus Admin Sekolah.');
  const kelas=(await DB.list('kelas',{all:true})).map(x=>x.nama).filter(Boolean).sort(urutKelas);
  const opt=['<option value="">Semua kelas</option>',...kelas.map(k=>`<option value="${this.h(k)}">${this.h(k)}</option>`)].join('');
  Q('main').innerHTML=`<div class="an-wrap"><div class="an-head"><div><h1>Dashboard Analitik Sekolah</h1><div class="an-muted">Ringkasan akademik dan aktivitas sekolah · ${this.h(TA())} · Semester ${this.h(SEM())}</div></div><div class="an-actions"><button class="btn2" id="an-print">Cetak Ringkasan</button><button class="btn2" id="an-refresh">Muat Ulang</button></div></div>
  <div class="card an-filter"><label>Kelas<select id="an-kelas">${opt}</select></label><button class="btn" id="an-load">Muat Analitik</button><span class="an-muted" id="an-info">Pilih kelas bila diperlukan, lalu muat data.</span></div>
  <div id="an-kpi" class="an-kpis"><div class="an-kpi"><span>Status</span><b style="font-size:16px">Menunggu</b></div></div>
  <div class="an-grid"><section class="an-card"><h3>Komposisi Kehadiran</h3><div class="an-chart"><canvas id="an-att"></canvas></div></section><section class="an-card"><h3>Rata-rata Nilai per Kelas</h3><div class="an-chart"><canvas id="an-score"></canvas></div></section><section class="an-card"><h3>Partisipasi Penugasan Online</h3><div class="an-chart"><canvas id="an-task"></canvas></div></section><section class="an-card"><h3>Partisipasi Ujian Online</h3><div class="an-chart"><canvas id="an-exam"></canvas></div></section></div>
  <section class="an-card" style="margin-top:14px"><h3>Monitoring per Kelas</h3><div class="an-scroll" id="an-table"><div class="an-empty">Belum ada data. Tekan Muat Analitik.</div></div><p class="an-note">Persentase kehadiran dihitung dari catatan presensi yang tersedia pada periode aktif dan tidak termasuk tanggal libur sekolah. Partisipasi tugas/ujian dihitung dari jumlah pengumpulan dibanding jumlah siswa pada kelas tugas/ujian tersebut.</p></section>
  <section class="an-card" style="margin-top:14px"><h3>Status Penerbitan Rapor</h3><div id="an-rapor" class="an-scroll"><div class="an-empty">Belum dimuat.</div></div></section></div>`;
  Q('an-load').onclick=()=>this.load();Q('an-refresh').onclick=()=>{['siswa','kelas','presensi','nilai','rapor','tugas_online','ujian'].forEach(c=>Memo.buang(c));this.load()};Q('an-print').onclick=()=>window.print();
 },
 async load(){
  const btn=Q('an-load'),kl=Q('an-kelas').value;btn.disabled=true;btn.textContent='Memuat...';this.destroy();
  try{
   const [siswa0,nilai0,pres0,rapor0,tugas0,ujian0,mi]=await Promise.all([
    DB.list('siswa',{all:true}),DB.list('nilai',{all:true}),DB.list('presensi',{all:true}),DB.list('rapor',{all:true}),
    Memo.ambilTTL('analitik:tugas-online',5*6e4,async()=>(await fs.collection('tugas_online').get()).docs.map(d=>({id:d.id,...d.data()})),false,{deps:['tugas_online']}),Memo.ambilTTL('analitik:ujian-online',5*6e4,async()=>(await fs.collection('ujian').get()).docs.map(d=>({id:d.id,...d.data()})),false,{deps:['ujian']}),infoMapel()
   ]);
   const filt=x=>(!kl||x.kelas===kl),siswa=siswa0.filter(filt),nilai=nilai0.filter(filt),pres=ratakanPresensi(pres0).filter(filt),rapor=rapor0.filter(x=>filt(x)&&x.ta===TA()&&x.sem===SEM());
   const tugas=tugas0.filter(x=>filt(x)&&(!x.ta||x.ta===TA())&&(!x.sem||x.sem===SEM()));
   const ujian=ujian0.filter(x=>filt(x)&&(!x.ta||x.ta===TA())&&(!x.sem||x.sem===SEM()));
   const libur=await hariLibur();const presValid=pres.filter(p=>!libur(p.tanggal));
   const stat={Hadir:0,Izin:0,Sakit:0,Alpa:0};presValid.forEach(p=>{if(stat[p.status]!=null)stat[p.status]++});
   const kelasList=kl?[kl]:[...new Set(siswa.map(s=>s.kelas).filter(Boolean))].sort(urutKelas);
   // Baca subkoleksi hanya untuk tugas/ujian periode dan kelas terpilih.
   const [taskSubs,examSubs]=await Promise.all([
    Promise.all(tugas.map(t=>Memo.ambilTTL(`analitik:tugas:${t.id}`,5*6e4,async()=>{const s=await fs.collection('tugas_online').doc(t.id).collection('pengumpulan').get();return{id:t.id,kelas:t.kelas,total:s.size,rows:s.docs.map(d=>d.data())}},false,{deps:['tugas_online'],persist:false}))),
    Promise.all(ujian.map(u=>Memo.ambilTTL(`analitik:ujian:${u.id}`,5*6e4,async()=>{const s=await fs.collection('ujian').doc(u.id).collection('jawaban').get();return{id:u.id,kelas:u.kelas,total:s.size,rows:s.docs.map(d=>d.data())}},false,{deps:['ujian'],persist:false})))
   ]);
   const totalSiswa=siswa.length,hadirPct=presValid.length?Math.round(stat.Hadir/presValid.length*100):0;
   const avgNilai=nilai.length?avg(nilai.map(n=>+n.nilai).filter(Number.isFinite)):null;
   const tTerkumpul=taskSubs.reduce((a,x)=>a+x.total,0),tDinilai=taskSubs.reduce((a,x)=>a+x.rows.filter(r=>r.status==='dinilai').length,0);
   const eTerkumpul=examSubs.reduce((a,x)=>a+x.total,0),eDinilai=examSubs.reduce((a,x)=>a+x.rows.filter(r=>r.status==='dinilai').length,0);
   const rTerbit=rapor.filter(r=>r.status==='terbit').length,rPeriksa=rapor.filter(r=>r.status==='diperiksa').length,rDraf=rapor.filter(r=>r.status==='draf').length;
   const kpis=[['Jumlah Siswa',totalSiswa],['Jumlah Kelas',kelasList.length],['Kehadiran',hadirPct+'%'],['Rata-rata Nilai',avgNilai==null?'—':Number(avgNilai).toFixed(1)],['Pengumpulan Tugas',tTerkumpul],['Jawaban Ujian',eTerkumpul],['Rapor Terbit',rTerbit]];
   Q('an-kpi').innerHTML=kpis.map(([a,b])=>`<div class="an-kpi"><span>${this.h(a)}</span><b>${this.h(b)}</b></div>`).join('');
   this.chart('an-att','doughnut','Kehadiran',Object.keys(stat),Object.values(stat),'Catatan');
   this.chart('an-score','bar','Rata-rata Nilai per Kelas',kelasList,kelasList.map(k=>{const a=nilai.filter(n=>n.kelas===k).map(n=>+n.nilai).filter(Number.isFinite);return a.length?Number(avg(a).toFixed(1)):0}),'Rata-rata');
   this.chart('an-task','bar','Pengumpulan Tugas',['Terkumpul','Sudah dinilai','Belum dinilai'],[tTerkumpul,tDinilai,Math.max(0,tTerkumpul-tDinilai)],'Pengumpulan');
   this.chart('an-exam','bar','Pengumpulan Ujian',['Terkumpul','Sudah dinilai','Belum dinilai'],[eTerkumpul,eDinilai,Math.max(0,eTerkumpul-eDinilai)],'Jawaban');
   const rows=kelasList.map(k=>{const ss=siswa.filter(s=>s.kelas===k),pp=presValid.filter(p=>p.kelas===k),nn=nilai.filter(n=>n.kelas===k).map(n=>+n.nilai).filter(Number.isFinite),tt=taskSubs.filter(t=>t.kelas===k).reduce((a,x)=>a+x.total,0),ee=examSubs.filter(t=>t.kelas===k).reduce((a,x)=>a+x.total,0),rr=rapor.filter(r=>r.kelas===k);return{k,n:ss.length,h:pp.length?Math.round(pp.filter(p=>p.status==='Hadir').length/pp.length*100):null,nilai:nn.length?avg(nn).toFixed(1):'—',t:tt,e:ee,r:rr.filter(x=>x.status==='terbit').length,rt:rr.length}});
   Q('an-table').innerHTML=`<table class="an-table"><thead><tr><th>Kelas</th><th>Siswa</th><th>Kehadiran</th><th>Rata-rata nilai</th><th>Tugas terkumpul</th><th>Ujian terkumpul</th><th>Rapor terbit</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${this.h(x.k)}</td><td>${x.n}</td><td>${x.h==null?'—':x.h+'%'}</td><td>${this.h(x.nilai)}</td><td>${x.t}</td><td>${x.e}</td><td>${x.r} / ${x.rt}</td></tr>`).join('')||'<tr><td colspan="7">Belum ada data kelas.</td></tr>'}</tbody></table>`;
   Q('an-rapor').innerHTML=`<div class="an-kpis"><div class="an-kpi"><span>Draf</span><b>${rDraf}</b></div><div class="an-kpi"><span>Diperiksa</span><b>${rPeriksa}</b></div><div class="an-kpi"><span>Diterbitkan</span><b>${rTerbit}</b></div><div class="an-kpi"><span>Total rapor</span><b>${rapor.length}</b></div></div>`;
   Q('an-info').textContent=`Data periode ${TA()} · ${SEM()} berhasil dimuat${kl?' untuk '+kl:' untuk seluruh sekolah'}.`;
  }catch(e){toast('Gagal memuat analitik: '+e.message,false);Q('an-info').textContent='Pemuatan gagal. Periksa koneksi dan izin Firestore.'}
  finally{btn.disabled=false;btn.textContent='Muat Analitik'}
 }
};
