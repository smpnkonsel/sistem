/* =====================================================
   GURU > WALI SISWA (muncul bila admin menugaskan siswa binaan di Penugasan Terpadu bagian C)
   Siswa Binaan, Isi RCHK, Rekap Harian, Rekap Bulan, Rekap Tahun, Pembinaan & Konsultasi, Laporan Pendampingan.
   RCHK (Catatan Harian Kelas) = 7 Kebiasaan Anak Indonesia Hebat. DIISI DI SINI oleh wali siswa; wali kelas dan admin hanya melihat.
   Data per siswa per bulan: sagu_rchk, id rc_{ta}_{YYYY-MM}_{nis}, harian:{"03":["bpg","ibd"]}, hari:{bpg:n,...}
===================================================== */
const FV=()=>firebase.firestore.FieldValue;

// Daftar siswa binaan lengkap (NIS, nama, kelas, L/P) — memakai data siswa; cadangan dari data penugasan.
async function siswaBinaan(){SCOPE='binaan';const sis=await siswaSemua();
 return ME.binaan.map(b=>{const s=sis.find(x=>String(x.nis)==String(b.nis));return{nis:String(b.nis),nama:s?.nama||b.nama,kelas:s?.kelas||b.kelas,jk:s?.jk||''}}).sort((a,b)=>urutKelas(a.kelas,b.kelas)||byNama(a,b))}
const opsiBulan=(BT,def)=>BT.map(b=>`<option value=${b.v}${b.v==def?' selected':''}>${b.n}</option>`).join('');
function bulanAwal(BT){const v=hariIni().slice(0,7);return(BT.find(b=>b.v==v)||BT.find(b=>b.sem==SEM())||BT[0]).v}

const GuruWaliSiswa={

/* ---------- Siswa Binaan ----------
   PERBAIKAN: data dibaca PER NIS (bacaNis / presensiRingkas di util.js). Aturan Firestore menolak pembacaan
   seluruh koleksi oleh guru yang bukan pembuat datanya; DB.list lalu mengembalikan kosong tanpa galat. */
async binaan(){
 SCOPE='binaan';shell('Siswa Binaan','<button class=btn2 onclick=print()>Cetak</button>');Q('hasil').innerHTML='Memuat data siswa binaan...';
 try{const nisB=ME.binaan.map(b=>String(b.nis)),
   gab=async f=>(await Promise.all(nisB.map(n=>f(n).catch(e=>{console.warn('Gagal membaca data NIS '+n+':',e);return[]})))).flat();
  const [sis,nil,pre0,pel,cat,mi]=await Promise.all([siswaSemua(),gab(n=>bacaNis('nilai',n)),gab(presensiRingkas),gab(n=>bacaNis('pelanggaran',n)),gab(n=>bacaNis('catatan',n)),infoMapel()]);
  const d={nil,pre:pre0,pel,cat,mi},bh=AKTIF.batasHadir||75,bp=AKTIF.batasPoin||50;
  const daftar=ME.binaan.map(b=>sis.find(s=>String(s.nis)==b.nis)||{nis:b.nis,nama:b.nama,kelas:b.kelas});
  Q('hasil').innerHTML=tabel(['No','NIS','Nama','Kelas','Kehadiran','Rata-rata nilai','Mapel belum tuntas','Poin','Catatan',''],daftar.map((s,i)=>{const r=ringkasSiswa(s,d);
   return`<tr><td>${i+1}</td><td>${esc(s.nis)}</td><td>${esc(s.nama)}</td><td>${esc(s.kelas)}</td><td${r.hadir!=null&&r.hadir<bh?' class=low':''}>${r.hadir==null?'-':r.hadir+'%'}</td><td>${r.rata==null?'-':fx(r.rata)}</td><td>${r.belum.length?esc(r.belum.join(', ')):'-'}</td><td${r.poin>=bp?' class=low':''}>${r.poin}</td><td>${r.catatan}</td><td><a class=btn2 href="laporan.html?nis=${encodeURIComponent(s.nis)}">Laporan</a> <a class=btn2 href="pembinaan.html">Catatan</a></td></tr>`}))
   +'<p><small>Daftar siswa binaan mengikuti Penugasan Terpadu dari admin. Kehadiran dihitung dari ringkasan presensi per siswa. Isi RCHK harian di menu <a href="rchk-isi.html">Isi RCHK</a>.</small></p>'}
 catch(e){Q('hasil').innerHTML='Gagal memuat data.';toast('Gagal memuat: '+e.message,false)}},

pembinaan(){SCOPE='binaan';return Page({t:'Pembinaan & Konsultasi Siswa Binaan',col:'catatan',f:[['tanggal','Tanggal','date'],['nis','Siswa binaan','select','@binaan'],['jenis','Jenis','select',['Pembinaan','Konsultasi','Tindak lanjut','Perkembangan akademik','Perkembangan nonakademik']],['catatan','Catatan','textarea'],['guru','Dicatat oleh','ro']]})},
laporan(){SCOPE='binaan';return GuruLaporan.laporanSiswa()},

/* ---------- Isi RCHK: harian (centang 7 kebiasaan) atau jumlah hari bulanan ---------- */
async rchkIsi(){
 const BT=bulanTA(TA()),sis=await siswaBinaan();
 Q('main').innerHTML=`<h1>Isi RCHK (Catatan Harian Kelas)</h1>
  <div class=alat><label>Bulan<select id=bn>${opsiBulan(BT,bulanAwal(BT))}</select></label><label>Cara isi<select id=md><option value=harian>Harian (centang per tanggal)</option><option value=bulanan>Jumlah hari bulanan</option></select></label><label id=lt>Tanggal<input type=date id=tg></label><button class=btn id=go>Tampilkan</button></div>
  <div class=card id=hasil></div>`;
 if(!sis.length){Q('hasil').textContent='Belum ada siswa binaan. Admin menetapkannya di Penugasan Terpadu (bagian C).';return}
 const batasTgl=()=>{const bn=Q('bn').value,t=Q('tg');t.min=bn+'-01';t.max=bn+'-'+String(hariBulan(bn)).padStart(2,'0');if(!t.value||t.value.slice(0,7)!=bn)t.value=hariIni().slice(0,7)==bn?hariIni():bn+'-01'};
 Q('bn').onchange=()=>{batasTgl();tampil()};Q('md').onchange=()=>{Q('lt').hidden=Q('md').value!='harian';tampil()};Q('tg').onchange=tampil;Q('go').onclick=tampil;batasTgl();
 async function tampil(){const bn=Q('bn').value,md=Q('md').value,dd=Q('tg').value.slice(8);Q('hasil').innerHTML='Memuat...';
  const D={};(await bacaRchkNis(sis.map(s=>s.nis))).filter(x=>x.bulan==bn).forEach(x=>D[x.nis]=x);
  if(md=='harian'){
   Q('hasil').innerHTML=`<p><small>Centang kebiasaan yang <b>dilakukan siswa pada ${esc(tglID(Q('tg').value))}</b>. Rekap bulan dan tahun dihitung otomatis dari isian harian.</small></p><div class=alat><button class=btn2 id=sa>Centang semua</button><button class=btn id=sv>Simpan tanggal ini</button></div>`+
    tabel(['No','Nama','Kelas',...KAIH.map(k=>k[1]),'Semua'],sis.map((s,i)=>{const ada=(D[s.nis]?.harian||{})[dd]||[];
     return`<tr><td>${i+1}</td><td>${esc(s.nama)}</td><td>${esc(s.kelas)}</td>${KAIH.map(([k])=>`<td><input type=checkbox data-i=${i} data-k=${k}${ada.includes(k)?' checked':''}></td>`).join('')}<td><input type=checkbox data-all=${i}></td></tr>`}));
   Q('hasil').onchange=e=>{if(e.target.dataset.all!=null)Q('hasil').querySelectorAll(`[data-i="${e.target.dataset.all}"]`).forEach(c=>c.checked=e.target.checked)};
   Q('sa').onclick=()=>Q('hasil').querySelectorAll('[data-k]').forEach(c=>c.checked=true);
   Q('sv').onclick=async()=>{const b=fs.batch();
    sis.forEach((s,i)=>{const arr=KAIH.map(([k])=>k).filter(k=>Q('hasil').querySelector(`[data-i="${i}"][data-k=${k}]`).checked),h={...(D[s.nis]?.harian||{}),[dd]:arr},hari={};
     KAIH.forEach(([k])=>hari[k]=Object.values(h).filter(a=>(a||[]).includes(k)).length);
     b.set(fs.collection('rchk').doc(rchkId(bn,s.nis)),{nis:s.nis,nama:s.nama,kelas:s.kelas,jk:s.jk,ta:TA(),sem:BT.find(x=>x.v==bn).sem,bulan:bn,status:'Aktif',harian:{[dd]:arr},hari,guruId:ME.uid,guru:ME.nama,diperbarui:Date.now()},{merge:true})});
    try{await b.commit();toast('RCHK '+tglID(Q('tg').value,1)+' tersimpan');tampil()}catch(x){toast('Gagal menyimpan: '+x.message,false)}}}
  else{ // jumlah hari bulanan (tanpa isian harian)
   const mx=hariBulan(bn);
   Q('hasil').innerHTML=`<p><small>Isi jumlah hari (0-${mx}) siswa melakukan tiap kebiasaan selama bulan ini. Bila bulan ini sudah diisi harian, isian harian akan diganti oleh jumlah ini.</small></p><div class=alat><button class=btn id=sv>Simpan jumlah bulanan</button></div>`+
    tabel(['No','Nama','Status',...KAIH.map(k=>k[1])],sis.map((s,i)=>{const x=D[s.nis],h=hariDari(x);return`<tr><td>${i+1}</td><td>${esc(s.nama)}</td><td><select data-st=${i}><option${x?.status!='Tidak'?' selected':''}>Aktif</option><option${x?.status=='Tidak'?' selected':''}>Tidak</option></select></td>${KAIH.map(([k])=>`<td><input class="nl nl-rchk" type=number min=0 max=${mx} data-i=${i} data-k=${k} value="${h[k]??''}"></td>`).join('')}</tr>`}));
   Q('sv').onclick=async()=>{const b=fs.batch();let galat='';
    sis.forEach((s,i)=>{const hari={};KAIH.forEach(([k])=>{const v=Q('hasil').querySelector(`[data-i="${i}"][data-k=${k}]`).value;if(v!==''){if(+v<0||+v>mx)galat=`Nilai ${s.nama} harus 0-${mx}`;hari[k]=+v}});
     b.set(fs.collection('rchk').doc(rchkId(bn,s.nis)),{nis:s.nis,nama:s.nama,kelas:s.kelas,jk:s.jk,ta:TA(),sem:BT.find(x=>x.v==bn).sem,bulan:bn,status:Q('hasil').querySelector(`[data-st="${i}"]`).value,hari,harian:FV().delete(),guruId:ME.uid,guru:ME.nama,diperbarui:Date.now()},{merge:true})});
    if(galat)return toast(galat,false);
    try{await b.commit();toast('RCHK bulanan tersimpan');tampil()}catch(x){toast('Gagal menyimpan: '+x.message,false)}}}}
 tampil()},

/* ---------- Rekap Harian: kalender bulan + rincian per tanggal ---------- */
async rchkHarian(){
 const BT=bulanTA(TA()),sis=await siswaBinaan();
 Q('main').innerHTML=`<h1>Rekap Harian RCHK</h1><div class=alat><label>Bulan<select id=bn>${opsiBulan(BT,bulanAwal(BT))}</select></label><button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button></div><div class=card id=hasil></div><div class=card id=rc></div>`;
 if(!sis.length){Q('hasil').textContent='Belum ada siswa binaan.';return}
 let H,R;
 const tampil=async()=>{const bn=Q('bn').value,n=hariBulan(bn),D={};(await bacaRchkNis(sis.map(s=>s.nis))).filter(x=>x.bulan==bn).forEach(x=>D[x.nis]=x);
  const hari=[...Array(n)].map((_,i)=>String(i+1).padStart(2,'0'));
  H=['No','Nama',...hari.map(h=>+h),'Total centang'];
  R=sis.map((s,i)=>{const hr=D[s.nis]?.harian||{};return[i+1,s.nama,...hari.map(h=>hr[h]?hr[h].length:''),Object.values(hr).reduce((a,x)=>a+(x||[]).length,0)]});
  Q('hasil').innerHTML=`<h3>Jumlah kebiasaan yang dilakukan per hari (maks. 7) &mdash; ${esc(BT.find(b=>b.v==bn).n)}</h3>`+tabel(H,R.map(r=>`<tr>${r.map((v,j)=>`<td${j>=2&&j<r.length-1&&v!==''&&v<4?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))+'<p><small>Kotak kosong = hari belum diisi. Pilih tanggal di bawah untuk melihat rincian kebiasaan.</small></p>';
  Q('rc').innerHTML=`<h3>Rincian per tanggal</h3><div class=alat><label>Tanggal<input type=date id=tg value="${hariIni().slice(0,7)==bn?hariIni():bn+'-01'}" min="${bn}-01" max="${bn}-${n}"></label></div><div id=rd></div>`;
  const rinci=()=>{const dd=Q('tg').value.slice(8);Q('rd').innerHTML=tabel(['No','Nama',...KAIH.map(k=>k[1])],sis.map((s,i)=>{const a=(D[s.nis]?.harian||{})[dd];return`<tr><td>${i+1}</td><td>${esc(s.nama)}</td>${KAIH.map(([k])=>`<td${a&&!a.includes(k)?' class=low':''}>${a==null?'':a.includes(k)?'✔':'—'}</td>`).join('')}</tr>`}))};
  Q('tg').onchange=rinci;rinci()};
 Q('bn').onchange=tampil;Q('ex').onclick=()=>H&&exportCSV('rchk-harian',H,R);tampil()},

/* ---------- Rekap Bulan ---------- */
rchkBulan(){return GuruWaliSiswa._rekap('bulan')},
/* ---------- Rekap Tahun (semester & tahun pelajaran) ---------- */
rchkTahun(){return GuruWaliSiswa._rekap('thn')},
async _rekap(mode0){
 const BT=bulanTA(TA()),sis=await siswaBinaan(),thn=mode0=='thn';let H,R;
 Q('main').innerHTML=`<h1>Rekap ${thn?'Tahun':'Bulan'} RCHK</h1><div class=alat>${thn?`<label>Tampilan<select id=md><option value=thn>Tahun pelajaran ${esc(TA())}</option><option value=sem>Semester ${esc(SEM())}</option></select></label>`:`<label>Bulan<select id=bn>${opsiBulan(BT,bulanAwal(BT))}</select></label>`}<button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button></div><div class=card id=hasil>Memuat...</div>`;
 if(!sis.length){Q('hasil').textContent='Belum ada siswa binaan.';return}
 const data=await bacaRchkNis(sis.map(s=>s.nis));
 const tampil=()=>{const r=rchkRekapHtml(sis,data,BT,thn?Q('md').value:'bulan',thn?'':Q('bn').value);H=r.H;R=r.Rw;
  Q('hasil').innerHTML=r.html+(thn?rchkKelengkapan(sis,data,BT):'')};
 (thn?Q('md'):Q('bn')).onchange=tampil;Q('ex').onclick=()=>H&&exportCSV('rchk-'+(thn?'tahun':'bulan'),H,R);tampil()}
};