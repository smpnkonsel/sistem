/* MONITORING GURU — admin sekolah.
   Menggabungkan data akun guru, penugasan, jurnal, tugas/ujian, dan presensi guru.
   Presensi guru dicatat manual oleh admin; aplikasi tidak mengklaim sebagai absensi GPS.
*/
const AdmMonitoringGuru={
 rows:[],attendance:[],assignments:[],journals:[],tasks:[],exams:[],
 h(v){return esc(String(v??''))},
 today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},
 id(uid,date){return `${uid}_${date}`},
 async render(){
  if(!ADM())throw Error('Halaman ini khusus Admin Sekolah.');
  const t=this.today();
  Q('main').innerHTML=`<div class="mg-wrap"><header class="mg-head"><div><h1>Monitoring Guru</h1><div class="mg-muted">Kinerja pembelajaran, penugasan, jurnal, dan presensi guru · ${this.h(TA())} · Semester ${this.h(SEM())}</div></div><div class="mg-tools"><button class="btn2" id="mg-print">Cetak</button><button class="btn2" id="mg-refresh">Muat Ulang</button></div></header>
  <section class="mg-card mg-section"><div class="mg-filters"><label>Dari tanggal<input type="date" id="mg-from" value="${t.slice(0,8)}01"></label><label>Sampai tanggal<input type="date" id="mg-to" value="${t}"></label><label>Cari guru<input class="mg-search" id="mg-search" placeholder="Nama / NIP"></label><button class="btn" id="mg-apply">Tampilkan</button></div></section>
  <div id="mg-kpis" class="mg-kpis"><div class="mg-kpi"><span>Status</span><b>Memuat…</b></div></div>
  <div class="mg-grid"><section class="mg-card"><h3>Ringkasan Aktivitas Guru</h3><div class="mg-scroll" id="mg-table"><div class="mg-empty">Memuat data…</div></div><p class="mg-note">Jumlah jurnal dihitung dari catatan jurnal pada rentang tanggal. Penugasan dihitung dari data penugasan aktif yang tersedia. Tugas dan ujian dihitung dari jumlah dokumen yang dibuat guru.</p></section>
  <section class="mg-card"><h3>Catat Presensi Guru</h3><form id="mg-form" class="mg-form"><label>Guru<select id="mg-teacher" required></select></label><label>Tanggal<input type="date" id="mg-date" value="${t}" required></label><label>Status<select id="mg-status"><option>Hadir</option><option>Izin</option><option>Sakit</option><option>Alpa</option></select></label><label>Catatan (opsional)<textarea id="mg-note" maxlength="300" placeholder="Keterangan presensi"></textarea></label><button class="btn" type="submit">Simpan Presensi</button><div class="mg-note">Pencatatan dilakukan admin sekolah. Ini bukan pelacakan lokasi atau absensi otomatis.</div></form></section></div>
  <section class="mg-card mg-section"><h3>Riwayat Presensi Guru</h3><div class="mg-scroll" id="mg-attendance"><div class="mg-empty">Belum dimuat.</div></div></section></div>`;
  Q('mg-print').onclick=()=>window.print();Q('mg-refresh').onclick=()=>this.load(true);Q('mg-apply').onclick=()=>this.draw();Q('mg-search').oninput=()=>this.draw();Q('mg-form').onsubmit=e=>{e.preventDefault();this.saveAttendance()};await this.load(false);
 },
 async load(force){
  const btn=Q('mg-refresh');if(btn){btn.disabled=true;btn.textContent='Memuat…'}
  try{
   const opt=force?{all:true,paksa:true}:{all:true};
   const [users,assign,journal,tasks,exams,att]=await Promise.all([
    DB.list('users',{all:true,paksa:!!force}),DB.list('penugasan',opt),DB.list('jurnal',opt),
    Memo.ambilTTL('monitoring:tugas-online',3*6e4,async()=>(await fs.collection('tugas_online').get()).docs.map(d=>({id:d.id,...d.data()})),!!force,{deps:['tugas_online']}),
    Memo.ambilTTL('monitoring:ujian-online',3*6e4,async()=>(await fs.collection('ujian').get()).docs.map(d=>({id:d.id,...d.data()})),!!force,{deps:['ujian']}),
    Memo.ambilTTL('monitoring:presensi-guru:'+TA(),3*6e4,async()=>(await fs.collection('presensiguru').where('ta','==',TA()).get()).docs.map(d=>({id:d.id,...d.data()})),!!force,{deps:['presensiguru']})
   ]);
   this.rows=users.filter(u=>u.role==='guru').sort((a,b)=>(a.nama||'').localeCompare(b.nama||'','id'));
   this.assignments=assign;this.journals=journal;this.tasks=tasks;this.exams=exams;this.attendance=att;
   Q('mg-teacher').innerHTML=this.rows.map(g=>`<option value="${this.h(g.uid||g.id)}">${this.h(g.nama||g.nip||g.uid)}${g.nip?' · '+this.h(g.nip):''}</option>`).join('')||'<option value="">Belum ada akun guru</option>';
   this.draw();
  }catch(e){toast('Gagal memuat monitoring guru: '+e.message,false);Q('mg-table').innerHTML='<div class="mg-empty">Data tidak dapat dimuat. Periksa koneksi dan izin Firestore.</div>'}
  finally{if(btn){btn.disabled=false;btn.textContent='Muat Ulang'}}
 },
 range(x){const a=Q('mg-from').value,b=Q('mg-to').value,d=String(x.tanggal||x.tgl||'').slice(0,10);return (!a||d>=a)&&(!b||d<=b)},
 draw(){
  const q=(Q('mg-search')?.value||'').toLowerCase(),from=Q('mg-from').value,to=Q('mg-to').value;
  const list=this.rows.filter(g=>(`${g.nama||''} ${g.nip||''}`).toLowerCase().includes(q));
  const inRange=x=>{const d=String(x.tanggal||'').slice(0,10);return(!from||d>=from)&&(!to||d<=to)};
  const perGuru=list.map(g=>{const uid=g.uid||g.id;const j=this.journals.filter(x=>x.guruId===uid&&inRange(x));const p=this.assignments.filter(x=>x.guruId===uid&&pnBerlaku(x)&&x.jenis!=='wali_siswa');const t=this.tasks.filter(x=>x.guruId===uid&&(!x.ta||x.ta===TA())&&(!x.sem||x.sem===SEM()));const u=this.exams.filter(x=>x.guruId===uid&&(!x.ta||x.ta===TA())&&(!x.sem||x.sem===SEM()));const a=this.attendance.filter(x=>x.guruId===uid&&inRange(x));return{g,uid,j,p,t,u,a}});
  const count=(s)=>s.reduce((n,x)=>n+x.length,0),hadir=this.attendance.filter(x=>inRange(x)&&x.status==='Hadir').length,allAtt=this.attendance.filter(inRange).length;
  Q('mg-kpis').innerHTML=[['Akun Guru',list.length],['Penugasan Mengajar',count(perGuru.map(x=>x.p))],['Jurnal Terisi',count(perGuru.map(x=>x.j))],['Tugas Dibuat',count(perGuru.map(x=>x.t))],['Ujian Dibuat',count(perGuru.map(x=>x.u))],['Kehadiran Guru',allAtt?`${Math.round(hadir/allAtt*100)}%`:'—']].map(([a,b])=>`<div class="mg-kpi"><span>${this.h(a)}</span><b>${this.h(b)}</b></div>`).join('');
  Q('mg-table').innerHTML=perGuru.length?`<table class="mg-table"><thead><tr><th>Guru</th><th>NIP</th><th>Penugasan</th><th>Jurnal</th><th>Tugas</th><th>Ujian</th><th>Presensi</th></tr></thead><tbody>${perGuru.map(x=>`<tr><td><b>${this.h(x.g.nama||'—')}</b></td><td>${this.h(x.g.nip||'—')}</td><td>${x.p.length}</td><td>${x.j.length}</td><td>${x.t.length}</td><td>${x.u.length}</td><td>${x.a.length?`${x.a.filter(a=>a.status==='Hadir').length} hadir / ${x.a.length}`:'—'}</td></tr>`).join('')}</tbody></table>`:'<div class="mg-empty">Tidak ada guru sesuai pencarian.</div>';
  const recent=this.attendance.filter(inRange).sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal))).slice(0,200);
  const byId=new Map(this.rows.map(g=>[g.uid||g.id,g]));
  Q('mg-attendance').innerHTML=recent.length?`<table class="mg-table"><thead><tr><th>Tanggal</th><th>Guru</th><th>Status</th><th>Catatan</th><th>Dicatat oleh</th></tr></thead><tbody>${recent.map(a=>{const g=byId.get(a.guruId);const c=a.status==='Hadir'?'ok':a.status==='Alpa'?'bad':'warn';return`<tr><td>${this.h(a.tanggal)}</td><td>${this.h(a.nama||g?.nama||a.guruId)}</td><td><span class="mg-pill ${c}">${this.h(a.status)}</span></td><td>${this.h(a.catatan||'—')}</td><td>${this.h(a.dicatatOleh||'Admin')}</td></tr>`}).join('')}</tbody></table>`:'<div class="mg-empty">Belum ada catatan presensi pada rentang tanggal ini.</div>';
 },
 async saveAttendance(){
  const uid=Q('mg-teacher').value,g=this.rows.find(x=>(x.uid||x.id)===uid),date=Q('mg-date').value,status=Q('mg-status').value,catatan=Q('mg-note').value.trim();
  if(!g||!date){toast('Pilih guru dan tanggal.',false);return}
  const id=this.id(uid,date),payload={guruId:uid,nama:g.nama||'',nip:g.nip||'',tanggal:date,status,catatan,dicatatOleh:ME.nama||'Admin',dicatatOlehId:ME.uid,ta:TA(),sem:SEM(),diperbarui:firebase.firestore.FieldValue.serverTimestamp()};
  try{await fs.collection('presensiguru').doc(id).set(payload,{merge:true});const i=this.attendance.findIndex(x=>x.id===id);if(i>=0)this.attendance[i]={id,...payload};else this.attendance.push({id,...payload});Q('mg-note').value='';this.draw();toast('Presensi guru berhasil disimpan.')}catch(e){toast('Gagal menyimpan presensi: '+e.message,false)}
 }
};
