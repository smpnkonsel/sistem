/* =====================================================
   GURU > ANALISIS  (mesin analisis hasil belajar)

   Sumber data (semua milik guru, periode terpilih, per kelas + mapel):
     'nilai' (Input Nilai) · 'ujian' + 'hasilujian' (modul Ujian) · 'tugas' + 'kumpul' (modul Penugasan) · 'tp' (Pembelajaran)
   Ambang ketuntasan = KKTP mapel + tingkat (Pembelajaran > Mata Pelajaran), lewat cfg().

   MESIN (dipakai keempat halaman):
     muat(st)            : baca semua data satu kelas + mapel
     kejadian(D)         : daftar penilaian bertanggal (ujian + tugas) dengan skor 0-100 tiap siswa
     tren(seri)          : perubahan nilai (regresi linear) -> Naik | Stabil | Turun | Data kurang
     statSoal(u,hasil)   : tingkat kesulitan (p), daya pembeda (27% atas - 27% bawah), sebaran pengecoh, alfa Cronbach
     petaTP(D)           : penguasaan TP per siswa dan per kelas. Satu "bukti" = hasil satu ujian untuk soal-soal TP itu
                           (skor didapat / bobot) atau satu tugas yang dikaitkan ke TP; TP = rata-rata semua bukti.
     rekomendasi(D)      : tindak lanjut pembelajaran berbasis aturan (TP, remedial, pengayaan, soal, tugas)
   Batas penguasaan TP: >= KKTP tuntas | KKTP-15 s.d. <KKTP cukup | di bawahnya rendah.
===================================================== */
window.GuruAnalisis=(()=>{
const nOk=v=>v!==''&&v!=null&&!isNaN(v);
const kunc=r=>String(r.nis||r.nama);
const f1=v=>v==null?'-':fx(v);
const ringkas=a=>`<div class=ringkas>${a.map(([l,v])=>`<div class=stat><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const natural=(a,b)=>String(a).localeCompare(String(b),'id',{numeric:true});

/* ---------- pilihan kelas + mapel ---------- */
function pilihKM(wadah,cb){
 const pr=(ME.pairs||[]).map(p=>p.split('|')),kls=[...new Set(pr.map(p=>p[0]))].sort(urutKelas);
 if(!kls.length){Q('main').innerHTML+='<div class="card bahaya">Belum ada penugasan mengajar untuk akun ini. Hubungi admin sekolah.</div>';return null}
 let sv={};try{sv=JSON.parse(LS.get('km_modul'))||{}}catch(_){}
 const st={kelas:kls.includes(sv.kelas)?sv.kelas:kls[0],mapel:''};
 const draw=()=>{const mp=[...new Set(pr.filter(p=>p[0]==st.kelas).map(p=>p[1]))].sort();
  if(!mp.includes(st.mapel))st.mapel=mp.includes(sv.mapel)?sv.mapel:mp[0];
  wadah.innerHTML=`<label>Kelas<select id=pk>${opt(kls,st.kelas)}</select></label><label>Mata pelajaran<select id=pm>${opt(mp,st.mapel)}</select></label>`;
  LS.set('km_modul',JSON.stringify(st));
  Q('pk').onchange=e=>{st.kelas=e.target.value;sv={};draw();cb(st)};
  Q('pm').onchange=e=>{st.mapel=e.target.value;LS.set('km_modul',JSON.stringify(st));cb(st)}};
 draw();return st}

/* ---------- MESIN ---------- */
async function muat(st){
 let mi={};try{mi=await infoMapel()}catch(_){}
 const[S,N,U,HU,T,KU,TP]=await Promise.all([siswaKelas(st.kelas),DB.list('nilai'),DB.list('ujian'),DB.list('hasilujian'),DB.list('tugas'),DB.list('kumpul'),DB.list('tp').catch(()=>[])]);
 const km=x=>x.kelas==st.kelas&&x.mapel==st.mapel,c=cfg(mi,st.mapel,st.kelas),tk=tingkat(st.kelas);
 return{st,S,N:N.filter(km),U:U.filter(km),HU:HU.filter(km),T:T.filter(km),KU:KU.filter(km),TP:TP.filter(x=>x.mapel==st.mapel&&(!x.tingkat||x.tingkat==tk)),c,kt:c.kktp}}

function kejadian(D){const E=[];
 D.U.forEach(u=>{const h=D.HU.filter(x=>x.ujianId==u.id);if(h.length)E.push({id:'u:'+u.id,tipe:'Ujian',label:u.judul,tgl:u.tanggal||'',skor:new Map(h.map(x=>[kunc(x),+x.skor]))})});
 D.T.forEach(t=>{const k=D.KU.filter(x=>x.tugasId==t.id&&nOk(x.nilai)&&x.nilai!=='');if(k.length)E.push({id:'t:'+t.id,tipe:'Tugas',label:t.judul,tgl:t.tenggat||t.tglMulai||'',skor:new Map(k.map(x=>[kunc(x),Math.round(+x.nilai/(+t.skorMaks||100)*1000)/10]))})});
 return E.sort((a,b)=>String(a.tgl).localeCompare(String(b.tgl))||natural(a.label,b.label))}
const seriSiswa=(E,k)=>E.map(e=>e.skor.has(k)?e.skor.get(k):null);
const seriKelas=E=>E.map(e=>avg([...e.skor.values()]));

function tren(seri){const p=seri.map((v,i)=>[i,v]).filter(x=>x[1]!=null);
 if(p.length<3)return{arah:'Data kurang',delta:0,rata:p.length?avg(p.map(x=>x[1])):null};
 const n=p.length,mx=avg(p.map(x=>x[0])),my=avg(p.map(x=>x[1])),den=p.reduce((s,x)=>s+(x[0]-mx)**2,0),
  b=den?p.reduce((s,x)=>s+(x[0]-mx)*(x[1]-my),0)/den:0,delta=b*(p[n-1][0]-p[0][0]);
 return{arah:delta>=5?'Naik':delta<=-5?'Turun':'Stabil',delta,rata:my,terakhir:p[n-1][1]}}

function statSoal(u,hs){
 const n=hs.length,urut=[...hs].sort((a,b)=>b.skor-a.skor),g=Math.max(1,Math.round(n*.27)),atas=urut.slice(0,g),bawah=urut.slice(-g);
 const F=(h,q)=>{const d=h.detail&&h.detail[q.id];return d?d.p/(+q.bobot||1):0};
 const out=(u.soal||[]).map((q,i)=>{const p=avg(hs.map(h=>F(h,q))),D=n>=4?avg(atas.map(h=>F(h,q)))-avg(bawah.map(h=>F(h,q))):null;
  const dist={};if(q.jenis=='PG'){Object.keys(q.opsi||{}).forEach(k=>dist[k]=0);let kos=0;hs.forEach(h=>{const j=h.detail&&h.detail[q.id]&&h.detail[q.id].j;if(j&&dist[j]!=null)dist[j]++;else kos++});dist._kosong=kos}
  const kes=p>=.7?'Mudah':p>=.3?'Sedang':'Sulit',dp=D==null?'-':D>=.4?'Baik':D>=.3?'Cukup':D>=.2?'Perlu revisi':D>=0?'Buruk':'Negatif';
  const cat=[];
  if(D!=null&&D<0)cat.push('Daya pembeda negatif: periksa kunci jawaban atau redaksi soal.');
  else if(p<.3&&D!=null&&D<.2)cat.push('Terlalu sulit dan tidak membedakan: revisi atau ganti soal.');
  else if(D!=null&&D<.2&&p<.9)cat.push('Daya pembeda rendah: perbaiki redaksi atau pengecoh.');
  if(p>.9)cat.push('Terlalu mudah: kurang menguji pemahaman.');
  if(q.jenis=='PG'&&n>=5){const tot=n;Object.entries(dist).forEach(([k,v])=>{if(k=='_kosong'||k==q.kunci)return;
   if(v/tot<.05)cat.push(`Pengecoh ${k} jarang dipilih (${Math.round(v/tot*100)}%): kurang berfungsi.`);
   if(v>(dist[q.kunci]||0))cat.push(`Pengecoh ${k} lebih banyak dipilih daripada kunci: cek apakah soal ambigu.`)})}
  if(q.kesulitan&&q.kesulitan!=kes&&n>=5)cat.push(`Perkiraan guru "${q.kesulitan}", hasil menunjukkan "${kes}".`);
  return{q,i,p,D,dist,kes,dp,cat}});
 let alfa=null;const k=out.length;
 if(n>=5&&k>=2){const M=hs.map(h=>u.soal.map(q=>F(h,q))),tot=M.map(r=>r.reduce((s,v)=>s+v,0)),vr=a=>{const m=avg(a);return a.reduce((s,v)=>s+(v-m)**2,0)/a.length},vt=vr(tot);
  if(vt>0)alfa=k/(k-1)*(1-u.soal.reduce((s,q,j)=>s+vr(M.map(r=>r[j])),0)/vt)}
 return{butir:out,alfa,n}}

function bukti(D){const ev=[];
 D.U.forEach(u=>{const hs=D.HU.filter(h=>h.ujianId==u.id);[...new Set((u.soal||[]).map(q=>q.tpKode).filter(Boolean))].forEach(tp=>{
  const qs=u.soal.filter(q=>q.tpKode==tp),tb=qs.reduce((s,q)=>s+(+q.bobot||0),0);
  hs.forEach(h=>ev.push({tp,k:kunc(h),pct:tb?qs.reduce((s,q)=>s+((h.detail&&h.detail[q.id]&&h.detail[q.id].p)||0),0)/tb*100:0,sumber:'Ujian: '+u.judul}))})});
 D.T.forEach(t=>{if(!t.tpKode)return;D.KU.filter(x=>x.tugasId==t.id&&nOk(x.nilai)&&x.nilai!=='').forEach(x=>ev.push({tp:t.tpKode,k:kunc(x),pct:Math.min(100,+x.nilai/(+t.skorMaks||100)*100),sumber:'Tugas: '+t.judul}))});
 return ev}
function petaTP(D){const ev=bukti(D),kode=[...new Set(ev.map(e=>e.tp))].sort(natural);
 const nama={};D.TP.forEach(t=>{if(t.kode)nama[t.kode]=t.tujuan||''});
 D.U.forEach(u=>(u.soal||[]).forEach(q=>{if(q.tpKode&&!nama[q.tpKode])nama[q.tpKode]=q.tpTujuan||''}));D.T.forEach(t=>{if(t.tpKode&&!nama[t.tpKode])nama[t.tpKode]=t.tpTujuan||''});
 const sis=new Map(D.S.map(s=>[kunc(s),s])),mat=new Map();
 sis.forEach((s,k)=>{const m=new Map();kode.forEach(tp=>{const v=ev.filter(e=>e.k==k&&e.tp==tp).map(e=>e.pct);if(v.length)m.set(tp,avg(v))});mat.set(k,m)});
 const kelas=kode.map(tp=>{const v=[...mat.values()].map(m=>m.get(tp)).filter(x=>x!=null);return{tp,nama:nama[tp]||'',n:v.length,rata:v.length?avg(v):null,tuntas:v.filter(x=>x>=D.kt).length,tuntasPct:v.length?Math.round(v.filter(x=>x>=D.kt).length/v.length*100):null,bukti:new Set(ev.filter(e=>e.tp==tp).map(e=>e.sumber)).size}});
 return{kode,nama,sis,mat,kelas}}
const kelasTP=(v,kt)=>v==null?'t-kosong':v>=kt?'t-tuntas':v>=kt-15?'t-cukup':'t-rendah';

function rekomendasi(D){const R=[],P=petaTP(D),E=kejadian(D),kt=D.kt;
 if(!E.length&&!P.kode.length)return R;
 const lemah=P.kelas.filter(x=>x.rata!=null&&x.rata<kt),sebagian=P.kelas.filter(x=>x.rata!=null&&x.rata>=kt&&x.tuntasPct<85);
 const di=(tp,ambang)=>[...P.mat.entries()].filter(([k,m])=>m.has(tp)&&m.get(tp)<ambang).map(([k])=>P.sis.get(k).nama);
 if(lemah.length)R.push({p:'Tinggi',judul:'Ajarkan ulang TP yang belum dikuasai kelas',isi:lemah.map(x=>`${x.tp}${x.nama?' — '+x.nama:''}: rata-rata ${f1(x.rata)} (KKTP ${kt}), ${x.tuntasPct}% siswa tuntas.`),aksi:'Gunakan pendekatan atau media berbeda dari sebelumnya, lalu beri kuis singkat 3–5 soal pada TP itu untuk mengecek kemajuan.'});
 if(sebagian.length)R.push({p:'Sedang',judul:'TP dikuasai kelas, tetapi sebagian siswa tertinggal',isi:sebagian.map(x=>`${x.tp}: rata-rata ${f1(x.rata)}; belum tuntas: ${di(x.tp,kt).slice(0,8).join(', ')||'-'}.`),aksi:'Bentuk kelompok kecil atau tutor sebaya dan beri latihan terarah. Tidak perlu mengulang untuk seluruh kelas.'});
 const rem=[];P.sis.forEach((s,k)=>{const m=P.mat.get(k),bw=[...m.entries()].filter(([,v])=>v<kt).map(([tp])=>tp);if(bw.length)rem.push({nama:s.nama,bw})});
 rem.sort((a,b)=>b.bw.length-a.bw.length||a.nama.localeCompare(b.nama));
 if(rem.length)R.push({p:'Tinggi',judul:`Siswa yang perlu remedial (${rem.length} siswa)`,isi:rem.slice(0,25).map(r=>`${r.nama}: ${r.bw.join(', ')}`),aksi:'Susun remedial hanya pada TP yang belum tuntas. Catat hasilnya di Pembinaan > Remedial.',tautan:['../pembinaan/remedial.html','Buka Remedial']});
 const pen=[];P.sis.forEach((s,k)=>{const v=[...P.mat.get(k).values()];if(v.length>=2&&v.every(x=>x>=90))pen.push(s.nama)});
 if(pen.length)R.push({p:'Info',judul:`Siswa untuk pengayaan (${pen.length} siswa)`,isi:[pen.slice(0,30).join(', ')],aksi:'Beri tugas tingkat berpikir lebih tinggi, proyek kecil, atau peran tutor sebaya.',tautan:['../pembinaan/pengayaan.html','Buka Pengayaan']});
 const turun=[],rendah=[];D.S.forEach(s=>{const k=kunc(s),t=tren(seriSiswa(E,k));if(t.arah=='Turun')turun.push(`${s.nama} (${fx(t.delta)} poin)`);else if(t.rata!=null&&t.rata<kt&&t.arah!='Naik')rendah.push(s.nama)});
 if(turun.length)R.push({p:'Tinggi',judul:`Siswa dengan nilai cenderung menurun (${turun.length})`,isi:[turun.join('; ')],aksi:'Lakukan percakapan singkat untuk menggali kendala (pemahaman, kehadiran, motivasi) sebelum nilai semakin jatuh. Koordinasikan dengan wali kelas bila perlu.'});
 if(rendah.length)R.push({p:'Sedang',judul:`Siswa dengan rata-rata di bawah KKTP dan belum membaik (${rendah.length})`,isi:[rendah.join(', ')],aksi:'Pantau lebih rapat dan beri umpan balik tertulis pada setiap tugas.'});
 const ur=D.U.filter(u=>D.HU.some(h=>h.ujianId==u.id)).sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal)))[0];
 if(ur){const ss=statSoal(ur,D.HU.filter(h=>h.ujianId==ur.id)),bm=ss.butir.filter(b=>b.cat.some(c=>/negatif|Terlalu sulit|rendah/.test(c)));
  if(bm.length)R.push({p:'Sedang',judul:`Soal yang perlu ditinjau — ${ur.judul}`,isi:bm.map(b=>`No ${b.i+1} (${f1(b.p*100)}% benar): ${b.cat[0]}`),aksi:'Perbaiki atau ganti soal di Bank Soal sebelum dipakai lagi. Bila banyak siswa salah pada satu soal yang valid, bahas ulang materinya.',tautan:['analisis-soal.html','Lihat analisis soal']})}
 const lw=D.T.filter(t=>t.tenggat&&t.tenggat<hariIni());const abs=D.S.map(s=>({nama:s.nama,n:lw.filter(t=>{const r=D.KU.find(x=>x.tugasId==t.id&&kunc(x)==kunc(s));return!r||r.status=='Belum'}).length})).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n);
 if(abs.length)R.push({p:'Sedang',judul:`Siswa yang sering tidak mengumpulkan tugas (${abs.length})`,isi:abs.slice(0,20).map(x=>`${x.nama}: ${x.n} dari ${lw.length} tugas belum dikumpulkan`),aksi:'Hubungi siswa atau orang tua; beri kesempatan mengumpulkan dengan jadwal yang disepakati.'});
 const tanpaTP=D.TP.filter(t=>t.kode&&!P.kode.includes(t.kode));
 if(tanpaTP.length)R.push({p:'Info',judul:`TP yang belum punya data penilaian (${tanpaTP.length})`,isi:tanpaTP.slice(0,15).map(t=>`${t.kode}${t.tujuan?' — '+String(t.tujuan).slice(0,80):''}`),aksi:'Kaitkan soal atau tugas dengan TP ini supaya penguasaannya dapat dianalisis.'});
 const urut={Tinggi:0,Sedang:1,Info:2};return R.sort((a,b)=>urut[a.p]-urut[b.p])}

/* ---------- grafik garis SVG ---------- */
function garis(labels,series,kt){
 const W=640,H=310,L=38,Rr=14,T=14,B=66,n=labels.length;if(!n)return'<p>Belum ada penilaian bertanggal untuk digambar.</p>';
 const x=i=>n==1?L+(W-L-Rr)/2:L+i*(W-L-Rr)/(n-1),y=v=>T+(100-Math.max(0,Math.min(100,v)))/100*(H-T-B);let g='';
 for(let v=0;v<=100;v+=25)g+=`<line class="gr" x1="${L}" x2="${W-Rr}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
 if(kt)g+=`<line class="kk" x1="${L}" x2="${W-Rr}" y1="${y(kt)}" y2="${y(kt)}"/><text x="${W-Rr}" y="${y(kt)-5}" text-anchor="end" style="fill:var(--nm-warn)">KKTP ${kt}</text>`;
 labels.forEach((l,i)=>g+=`<text transform="translate(${x(i)},${H-B+14}) rotate(30)">${esc(String(l).slice(0,20))}</text>`);
 series.forEach(s=>{let d='',pen=false;s.data.forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1);pen=true});
  g+=`<path class="gl" d="${d}" style="stroke:${s.warna}"/>`+s.data.map((v,i)=>v==null?'':`<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" style="fill:${s.warna}"><title>${esc(s.nama)} — ${esc(labels[i])}: ${fx(v)}</title></circle>`).join('')});
 return`<svg class="grafik" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik perkembangan nilai">${g}</svg><div class="legenda">${series.map(s=>`<span style="border:2px solid ${s.warna}">${esc(s.nama)}</span>`).join('')}</div>`}
const bar=(v,w)=>`<div class="bar-h"><i style="width:${Math.max(0,Math.min(100,v))}%;background:${w}"></i></div>`;
const WARNA={a:'var(--nm-accent)',b:'var(--nm-ok)',c:'var(--nm-warn)'};
const kerangka=(judul,ket,alat='')=>{Q('main').innerHTML=`<h1>${judul}</h1><p><small>${ket}</small></p><div class=alat><span id=km style="display:contents"></span>${alat}</div><div id=ring></div><div class=card id=hasil>Memuat…</div>`};
const kosong=`Belum ada data penilaian. Isi dulu hasil di menu <a href="../ujian/hasil-ujian.html">Hasil Ujian</a> atau <a href="../penugasan/penilaian.html">Penilaian Tugas</a>.`;
const grupRata=(N,k,g)=>{const a=N.filter(r=>kunc(r)==k&&(GRUP[r.jenis]||r.jenis)==g&&nOk(r.nilai)).map(r=>r.nilai);return a.length?avg(a):null};

/* ===================== 1. PERKEMBANGAN SISWA ===================== */
async function perkembangan(){
 kerangka('Analisis — Perkembangan Siswa','Tren nilai tiap siswa dari ujian dan tugas (urut tanggal), dibandingkan dengan rata-rata kelas dan KKTP.','<label>Siswa<select id=ps></select></label>');
 let st,D,E;
 const gambar=async()=>{Q('hasil').textContent='Memuat…';
  try{D=await muat(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  E=kejadian(D);const p=Q('ps').value;
  Q('ps').innerHTML='<option value="">Seluruh kelas</option>'+D.S.map(s=>`<option value="${esc(kunc(s))}"${kunc(s)==p?' selected':''}>${esc(s.nama)}</option>`).join('');
  isi()};
 function isi(){const k=Q('ps').value,labels=E.map(e=>e.label),kls=seriKelas(E);
  const baris=D.S.map(s=>{const kk=kunc(s),sr=seriSiswa(E,kk),t=tren(sr),F=grupRata(D.N,kk,'Formatif'),Sm=grupRata(D.N,kk,'Sumatif'),Uj=grupRata(D.N,kk,'Ujian'),ak=D.N.some(r=>kunc(r)==kk)?akhir(D.N.filter(r=>kunc(r)==kk),D.c):null;
   const kon=t.rata==null&&ak==null?'Belum ada data':(ak??t.rata)<D.kt?(t.arah=='Naik'?'Membaik, belum tuntas':'Perlu perhatian'):(t.arah=='Turun'?'Tuntas, cenderung turun':'Baik');
   return{s,kk,sr,t,F,Sm,Uj,ak,kon,rata:t.rata}});
  const naik=baris.filter(b=>b.t.arah=='Naik').length,turun=baris.filter(b=>b.t.arah=='Turun').length,bw=baris.filter(b=>b.kon=='Perlu perhatian').length;
  Q('ring').innerHTML=ringkas([['Siswa',D.S.length],['Penilaian bertanggal',E.length],['Cenderung naik',naik],['Cenderung turun',turun],['Perlu perhatian',bw],['KKTP',D.kt]]);
  let grafik='';
  if(k){const b=baris.find(x=>x.kk==k);grafik=`<div class=card><h3>${esc(b.s.nama)} — perkembangan nilai</h3>${garis(labels,[{nama:b.s.nama,warna:WARNA.a,data:b.sr},{nama:'Rata-rata kelas',warna:WARNA.b,data:kls}],D.kt)}
   <p>Tren: <b>${b.t.arah}</b>${b.t.arah!='Data kurang'?` (${b.t.delta>=0?'+':''}${fx(b.t.delta)} poin)`:' — minimal 3 penilaian diperlukan'}. Nilai akhir sementara: <b>${f1(b.ak)}</b>.</p>
   ${tabel(['Penilaian','Jenis','Tanggal','Nilai siswa','Rata-rata kelas','Selisih'],E.map((e,i)=>{const v=b.sr[i];return`<tr><td>${esc(e.label)}</td><td>${e.tipe}</td><td>${esc(e.tgl?tglID(e.tgl,true):'-')}</td><td class="${v!=null&&v<D.kt?'low':''}">${f1(v)}</td><td>${f1(kls[i])}</td><td>${v==null?'-':(v-kls[i]>=0?'+':'')+fx(v-kls[i])}</td></tr>`}))}</div>`}
  else grafik=`<div class=card><h3>Rata-rata kelas per penilaian</h3>${garis(labels,[{nama:'Rata-rata kelas',warna:WARNA.b,data:kls}],D.kt)}</div>`;
  Q('hasil').innerHTML=(E.length||D.N.length?'':`<p>${kosong}</p>`)+tabel(['No','Nama','Formatif','Sumatif','STS/SAS','Nilai akhir','Rata-rata ujian+tugas','Tren','Kondisi'],baris.map((b,i)=>`<tr data-s="${esc(b.kk)}" style="cursor:pointer"><td>${i+1}</td><td>${esc(b.s.nama)}</td><td>${f1(b.F)}</td><td>${f1(b.Sm)}</td><td>${f1(b.Uj)}</td><td class="${b.ak!=null&&b.ak<D.kt?'low':''}"><b>${f1(b.ak)}</b></td><td>${f1(b.rata)}</td>
   <td>${b.t.arah=='Naik'?'▲ Naik':b.t.arah=='Turun'?'▼ Turun':b.t.arah=='Stabil'?'● Stabil':'—'}</td><td><span class="lencana ${b.kon=='Baik'?'ok':b.kon=='Perlu perhatian'?'warn':'kuning'}">${esc(b.kon)}</span></td></tr>`))
   +'<p><small>Klik nama siswa untuk melihat grafik individu.</small></p>';
  let g=Q('grafik-wadah');if(!g){g=document.createElement('div');g.id='grafik-wadah';Q('hasil').after(g)}g.innerHTML=grafik}
 Q('ps').onchange=isi;
 Q('hasil').onclick=e=>{const tr=e.target.closest('tr[data-s]');if(tr){Q('ps').value=tr.dataset.s;isi();Q('grafik-wadah').scrollIntoView({behavior:'smooth'})}};
 st=pilihKM(Q('km'),()=>{Q('ps').value='';gambar()});if(!st)return;gambar()}

/* ===================== 2. ANALISIS SOAL ===================== */
async function soal(){
 kerangka('Analisis — Analisis Soal','Tingkat kesulitan, daya pembeda, dan fungsi pengecoh setiap soal dari hasil ujian.','<label>Ujian<select id=pu></select></label>');
 let st,D;
 const gambar=async()=>{Q('hasil').textContent='Memuat…';
  try{D=await muat(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  const ok=D.U.filter(u=>D.HU.some(h=>h.ujianId==u.id)).sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal))),p=Q('pu').value;
  Q('pu').innerHTML=ok.length?ok.map(u=>`<option value="${esc(u.id)}"${u.id==p?' selected':''}>${esc(u.judul)}</option>`).join(''):'<option value="">(belum ada hasil ujian)</option>';isi(ok)};
 function isi(ok){const u=(ok||D.U).find(x=>x.id==Q('pu').value);
  if(!u){Q('ring').innerHTML='';Q('hasil').innerHTML=`<p>Belum ada ujian dengan hasil tersimpan. Isi dulu di <a href="../ujian/hasil-ujian.html">Hasil Ujian</a>.</p>`;return}
  const hs=D.HU.filter(h=>h.ujianId==u.id),A=statSoal(u,hs),b=A.butir,tp=A.alfa;
  Q('ring').innerHTML=ringkas([['Peserta',A.n],['Soal',b.length],['Mudah',b.filter(x=>x.kes=='Mudah').length],['Sedang',b.filter(x=>x.kes=='Sedang').length],['Sulit',b.filter(x=>x.kes=='Sulit').length],['Reliabilitas (α)',tp==null?'-':fx(tp)],['Perlu ditinjau',b.filter(x=>x.cat.length).length]]);
  Q('hasil').innerHTML=(A.n<10?`<p><small>Peserta ${A.n} orang: daya pembeda dan pengecoh kurang stabil bila peserta kurang dari 10.</small></p>`:'')+
   tabel(['No','Soal','TP','% benar','Kesulitan','Daya pembeda','Sebaran pilihan','Catatan'],b.map(x=>`<tr><td>${x.i+1}</td><td class=soal-teks style="max-width:300px">${esc(String(x.q.teks).slice(0,110))}${x.q.teks.length>110?'…':''}<br><small>${esc(x.q.jenis)} · bobot ${esc(x.q.bobot)}</small></td><td>${esc(x.q.tpKode||'-')}</td>
   <td>${bar(x.p*100,x.kes=='Mudah'?WARNA.b:x.kes=='Sedang'?WARNA.a:WARNA.c)}<small>${f1(x.p*100)}%</small></td><td><span class="lencana ${x.kes=='Sedang'?'ok':'kuning'}">${x.kes}</span></td>
   <td>${x.D==null?'-':fx(x.D)}<br><small>${x.dp}</small></td><td>${x.q.jenis=='PG'?Object.entries(x.dist).map(([k,v])=>k=='_kosong'?(v?`<small>kosong ${v}</small>`:''):`<span ${k==x.q.kunci?'class=ok-sel':''}>${k}: ${A.n?Math.round(v/A.n*100):0}%</span>`).join(' · '):'<small>—</small>'}</td>
   <td><small>${x.cat.length?x.cat.map(esc).join('<br>'):'Baik'}</small></td></tr>`));
  Q('hasil').innerHTML+=`<p><small>Kesulitan: % benar ≥70 mudah, 30–69 sedang, &lt;30 sulit. Daya pembeda = skor 27% atas − 27% bawah (≥0,40 baik; 0,30–0,39 cukup; 0,20–0,29 perlu revisi; &lt;0,20 buruk). α Cronbach ≥0,70 menunjukkan butir soal konsisten mengukur hal yang sama.</small></p>`}
 Q('pu').onchange=()=>isi();
 st=pilihKM(Q('km'),gambar);if(!st)return;gambar()}

/* ===================== 3. PENGUASAAN TP ===================== */
async function tp(){
 kerangka('Analisis — Penguasaan Tujuan Pembelajaran','Peta penguasaan TP tiap siswa dari soal ujian dan tugas yang dikaitkan dengan TP.');
 let st,D;
 const gambar=async()=>{Q('hasil').textContent='Memuat…';
  try{D=await muat(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  const P=petaTP(D);
  if(!P.kode.length){Q('ring').innerHTML='';Q('hasil').innerHTML=`<p>Belum ada data TP. Kaitkan soal di <a href="../ujian/bank-soal.html">Bank Soal</a> atau tugas di <a href="../penugasan/tugas.html">Daftar Tugas</a> dengan TP, lalu isi hasilnya.</p>`;return}
  const rendah=P.kelas.filter(x=>x.rata!=null&&x.rata<D.kt).length,tuntas=P.kelas.filter(x=>x.rata!=null&&x.rata>=D.kt).length;
  Q('ring').innerHTML=ringkas([['TP terpantau',P.kode.length],['TP tuntas (kelas)',tuntas],['TP di bawah KKTP',rendah],['KKTP',D.kt]]);
  Q('hasil').innerHTML=`<div class=legenda><span class=t-tuntas>≥ ${D.kt} tuntas</span><span class=t-cukup>${D.kt-15}–${D.kt-0.1} cukup</span><span class=t-rendah>&lt; ${D.kt-15} rendah</span><span class=t-kosong>belum ada data</span></div>
   <div style="overflow:auto"><table class=peta><thead><tr><th>Siswa</th>${P.kode.map(k=>`<th title="${esc(P.nama[k]||'')}">${esc(k)}</th>`).join('')}</tr></thead><tbody>
   ${[...P.sis.entries()].map(([k,s])=>`<tr><td style="white-space:nowrap;text-align:left">${esc(s.nama)}</td>${P.kode.map(tp=>{const v=P.mat.get(k).get(tp);return`<td class="${kelasTP(v,D.kt)}">${v==null?'·':Math.round(v)}</td>`}).join('')}</tr>`).join('')}
   <tr><td><b>Rata-rata kelas</b></td>${P.kelas.map(x=>`<td class="${kelasTP(x.rata,D.kt)}"><b>${x.rata==null?'·':Math.round(x.rata)}</b></td>`).join('')}</tr>
   <tr><td><b>% siswa tuntas</b></td>${P.kelas.map(x=>`<td>${x.tuntasPct==null?'·':x.tuntasPct+'%'}</td>`).join('')}</tr></tbody></table></div>
   <h3 style="margin-top:18px">Daftar TP</h3>${tabel(['Kode','Tujuan Pembelajaran','Bukti','Rata-rata','Tuntas'],P.kelas.map(x=>`<tr><td>${esc(x.tp)}</td><td>${esc(x.nama||'-')}</td><td>${x.bukti} penilaian</td><td class="${x.rata!=null&&x.rata<D.kt?'low':''}">${f1(x.rata)}</td><td>${x.tuntas}/${x.n} siswa</td></tr>`))}
   <p><small>Nilai sel = rata-rata persentase skor siswa pada soal/tugas yang terkait TP itu. Satu ujian atau satu tugas dihitung satu bukti.</small></p>`};
 st=pilihKM(Q('km'),gambar);if(!st)return;gambar()}

/* ===================== 4. TINDAK LANJUT ===================== */
async function tindak(){
 kerangka('Analisis — Tindak Lanjut Pembelajaran','Rekomendasi otomatis dari data ujian, tugas, dan penguasaan TP. Tetap gunakan pertimbangan guru.','<button class=btn2 id=sl>Salin rekomendasi</button>');
 let st,D,R=[];
 const gambar=async()=>{Q('hasil').textContent='Memuat…';
  try{D=await muat(st);R=rekomendasi(D)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  Q('ring').innerHTML=ringkas([['Rekomendasi',R.length],['Prioritas tinggi',R.filter(r=>r.p=='Tinggi').length],['Penilaian terpantau',kejadian(D).length],['KKTP',D.kt]]);
  Q('hasil').innerHTML=R.length?R.map(r=>`<div class=rek><h4><span class="lencana ${r.p=='Tinggi'?'warn':r.p=='Sedang'?'kuning':'ok'}">${r.p}</span> ${esc(r.judul)}</h4><ul>${r.isi.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p><b>Saran:</b> ${esc(r.aksi)}${r.tautan?` <a class=btn2 href="${esc(r.tautan[0])}">${esc(r.tautan[1])}</a>`:''}</p></div>`).join(''):`<p>Belum ada data yang cukup untuk memberi rekomendasi. ${kosong}</p>`};
 Q('sl').onclick=async()=>{if(!R.length)return toast('Belum ada rekomendasi',false);
  const t=`Tindak lanjut ${st.mapel} — ${st.kelas}\n\n`+R.map(r=>`[${r.p}] ${r.judul}\n${r.isi.map(x=>'- '+x).join('\n')}\nSaran: ${r.aksi}`).join('\n\n');
  try{await navigator.clipboard.writeText(t);toast('Rekomendasi disalin')}catch(_){toast('Browser menolak menyalin',false)}};
 st=pilihKM(Q('km'),gambar);if(!st)return;gambar()}

return{perkembangan,soal,tp,tindak,muat,kejadian,tren,statSoal,petaTP,rekomendasi}})();
