/* =====================================================
   SISWA > PERKEMBANGAN (Ringkasan, Kekurangan Belajar, Rekomendasi, Remedial)
   Kerangka sama dengan dashboard-siswa.html dan halaman Pembinaan: <main id="main"> + Boot().
   Global yang dipakai: ME, Q, esc, tglID, infoMapel, kk, fs. Hanya window.PerkembanganSiswa yang global.
   Nilai dan remedial dibaca lewat query nis milik sendiri. KKTP per mapel dan tingkat dari infoMapel/kk;
   bila tidak terbaca, batas tuntas 75. Gaya ada di SISWA/css/perkembangan.css.
===================================================== */
window.PerkembanganSiswa=(()=>{
 const SV=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
 const IK={
  cek:SV('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>'),
  buku:SV('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>'),
  papan:SV('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>'),
  grafik:SV('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'),
  panah:SV('<path d="M5 12h14M13 6l6 6-6 6"/>')};
 const chip=(t,k='')=>`<span class="pk-chip ${k}">${t}</span>`;
 const GAGAL='Data belum bisa dimuat. Coba muat ulang halaman.';
 const rata=a=>a.length?a.reduce((x,y)=>x+(+y||0),0)/a.length:0;
 const ada=v=>v!==undefined&&v!==null&&v!=='';
 const materi=n=>n.materi||n.tp||n.bab||n.mapel;
 const belum=r=>r.status!='Selesai';
 const f1=v=>(+v).toFixed(1).replace(/\.0$/,'');
 const kosong=(ikon,judul,teks,warna='')=>`<article class="pk-card pk-kosong"><div class="pk-ikon ${warna}">${IK[ikon]}</div><h3>${judul}</h3><p>${teks}</p></article>`;
 const skala=(r,b)=>`<div class="pk-skala ${r>=b?'':'low'}"><i style="width:${Math.max(0,Math.min(100,r))}%"></i><u style="left:${Math.max(0,Math.min(100,b))}%"></u></div>`;

 /* null = gagal dimuat (beda dengan daftar kosong) */
 const ambil=async kol=>{
  try{return await SiswaData.baca(kol,'nis',String(ME.nis))}
  catch(e){console.warn(kol,e.message);return null}};

 const kerangka=(judul,ket)=>{
  Q('main').innerHTML=`<header class="sd-head"><h1>${esc(judul)}</h1><p>${esc(ket)}</p></header><div id="isi"><p class="pk-ket">Memuat data belajarmu...</p></div>`;
  return Q('isi')};

 async function muat(){
  const[nil,rem,mi]=await Promise.all([ambil('nilai'),ambil('remedial'),infoMapel().catch(()=>null)]);
  const batas=n=>(mi&&+kk(mi,n.mapel,n.kelas||ME.kelas||''))||75;
  const per={};(nil||[]).forEach(n=>(per[n.mapel]=per[n.mapel]||[]).push(n));
  const mapel=Object.keys(per).sort((a,b)=>a.localeCompare(b,'id')).map(m=>{
   const it=per[m],b=batas(it[0]),r=rata(it.map(n=>n.nilai)),v=it.map(n=>+n.nilai||0);
   return{mapel:m,rata:r,batas:b,tuntas:r>=b,jumlah:it.length,min:Math.min(...v),max:Math.max(...v),
    low:it.filter(n=>+n.nilai<b).sort((x,y)=>(+x.nilai)-(+y.nilai))}});
  const perlu=mapel.filter(m=>!m.tuntas||m.low.length).sort((a,b)=>(b.batas-b.rata)-(a.batas-a.rata));
  return{nil,rem,mapel,perlu,tunggu:rem&&rem.filter(belum)}}

 const stat=(v,l,w)=>`<article class="pk-card pk-stat ${w}"><b>${v}</b><span>${l}</span></article>`;
 const strip=d=>`<section class="pk-strip">`
  +stat(d.nil&&d.nil.length?f1(rata(d.nil.map(n=>n.nilai))):'—','Rata-rata nilai','biru')
  +stat(d.nil&&d.nil.length?`${d.mapel.filter(m=>m.tuntas).length}/${d.mapel.length}`:'—','Mapel tuntas','hijau')
  +stat(d.nil&&d.nil.length?d.perlu.length:'—','Perlu ditingkatkan','kuning')
  +stat(d.tunggu?d.tunggu.length:'—','Remedial belum selesai','merah')+`</section>`;

 const tanpaNilai=()=>kosong('grafik','Belum ada nilai','Nilai akan muncul di sini setelah gurumu memasukkannya.');

 async function ringkasan(){
  const el=kerangka('Ringkasan nilai','Rata-rata nilai tiap mata pelajaran dibandingkan dengan KKTP.');
  const d=await muat();
  const nav=(href,ikon,j,s)=>`<a class="pk-card pk-nav" href="${href}"><div class="pk-ikon">${IK[ikon]}</div><div><b>${j}</b><small>${s}</small></div>${IK.panah}</a>`;
  el.innerHTML=strip(d)+(d.nil===null?kosong('papan','Nilai belum bisa dimuat',GAGAL)
   :!d.mapel.length?tanpaNilai()
   :`<section class="pk-grid">${d.mapel.map(m=>`<article class="pk-card pk-mapel"><div class="pk-ring ${m.tuntas?'':'low'}" style="--p:${Math.max(0,Math.min(100,m.rata))}"><span>${f1(m.rata)}</span></div>
     <div class="pk-info"><h3>${esc(m.mapel)}</h3><small>KKTP ${m.batas}, ${m.jumlah} nilai</small><small style="display:block">Terendah ${f1(m.min)}, tertinggi ${f1(m.max)}</small>${chip(m.tuntas?'Tuntas':'Belum tuntas',m.tuntas?'ok':'bad')}</div></article>`).join('')}</section>`)
   +`<p class="pk-sub">Lihat lebih lanjut</p><section class="pk-grid">`
   +nav('kekurangan.html','grafik','Kekurangan belajar',d.nil&&d.nil.length?(d.perlu.length?`${d.perlu.length} mapel perlu ditingkatkan`:'Semua mapel sudah tuntas'):'Muncul setelah ada nilai')
   +nav('rekomendasi.html','buku','Rekomendasi belajar','Saran belajar dari nilaimu')
   +nav('remedial.html','papan','Remedial',d.tunggu?(d.tunggu.length?`${d.tunggu.length} belum selesai`:'Tidak ada yang tertunda'):'Daftar remedial dari guru')
   +`</section>`}

 async function kekurangan(){
  const el=kerangka('Kekurangan belajar','Mata pelajaran dan materi yang nilainya masih di bawah KKTP.');
  const d=await muat();
  el.innerHTML=strip(d)+(d.nil===null?kosong('papan','Nilai belum bisa dimuat',GAGAL)
   :!d.mapel.length?tanpaNilai()
   :!d.perlu.length?kosong('cek','Semua mata pelajaran sudah tuntas','Tidak ada nilai di bawah KKTP. Pertahankan cara belajarmu.','hijau')
   :`<section class="pk-grid">${d.perlu.map(m=>`<article class="pk-card"><div class="pk-judul"><h3>${esc(m.mapel)}</h3>${m.tuntas?chip('Rata-rata tuntas','ok'):chip(`Kurang ${f1(m.batas-m.rata)} poin`,'bad')}</div>
     <small>Rata-rata ${f1(m.rata)}, KKTP ${m.batas}</small>${skala(m.rata,m.batas)}
     ${m.low.length?`<p class="pk-ket" style="margin:10px 0 2px">Nilai di bawah KKTP</p>`+m.low.slice(0,5).map(n=>`<div class="pk-baris"><span>${esc(materi(n))}</span>${chip(esc(n.nilai),'bad')}</div>`).join(''):''}</article>`).join('')}</section>`)}

 async function rekomendasi(){
  const el=kerangka('Rekomendasi belajar','Saran belajar berdasarkan nilai dan remedial kamu.');
  const d=await muat();
  const tunggu=m=>(d.tunggu||[]).filter(r=>r.mapel===m);
  el.innerHTML=strip(d)+(d.nil===null?kosong('papan','Nilai belum bisa dimuat',GAGAL)
   :!d.mapel.length?tanpaNilai()
   :!d.perlu.length?kosong('cek','Belajarmu sudah baik','Semua mata pelajaran sudah tuntas. Pertahankan, dan bantu temanmu yang masih kesulitan.','hijau')
   :`<section class="pk-grid">${d.perlu.map(m=>{
     const gap=m.batas-m.rata,pr=gap>=15?['Prioritas tinggi','bad']:gap>0?['Prioritas sedang','warn']:['Perlu diulang','']; 
     const bag=m.low.slice(0,4);
     return `<article class="pk-card"><div class="pk-judul"><h3>${esc(m.mapel)}</h3>${chip(pr[0],pr[1])}</div>
      <small>Rata-rata ${f1(m.rata)}, KKTP ${m.batas}</small>
      ${bag.length?`<div class="pk-materi">${bag.map(n=>chip(esc(materi(n))+' '+esc(n.nilai),'bad')).join('')}</div>`:''}
      <ol class="pk-langkah"><li>${bag.length?'Ulangi materi yang nilainya rendah.':'Ulangi materi yang belum kamu kuasai.'}</li><li>Kerjakan latihan soal sampai lancar.</li><li>Tanyakan bagian yang sulit kepada gurumu.</li></ol>
      ${tunggu(m.mapel).length?`<div class="pk-catatan">Kamu punya ${tunggu(m.mapel).length} remedial yang belum selesai di mapel ini. <a href="remedial.html">Lihat remedial</a></div>`:''}</article>`}).join('')}</section>`)}

 async function remedial(){
  const el=kerangka('Remedial','Daftar remedial dari gurumu.');
  const d=await muat();
  const r=(d.rem||[]).slice().sort((a,b)=>(belum(b)-belum(a))||String(b.jadwal||'').localeCompare(String(a.jadwal||'')));
  const kotak=(v,l)=>`<div class="pk-kotak"><b>${ada(v)?esc(v):'-'}</b><small>${l}</small></div>`;
  el.innerHTML=strip(d)+(d.rem===null?kosong('papan','Remedial belum bisa dimuat',GAGAL)
   :!r.length?kosong('cek','Tidak ada remedial','Kamu belum punya remedial. Kalau ada, jadwal dan nilainya akan muncul di sini.','hijau')
   :`<section class="pk-grid">${r.map(x=>`<article class="pk-card"><div class="pk-judul"><h3>${esc(x.mapel||'Remedial')}</h3>${chip(esc(x.status||'Belum'),belum(x)?'bad':'ok')}</div>
     <small>${esc(x.bab||'BAB belum dicatat')}</small>
     <div class="pk-nilai">${kotak(x.nilaiAwal,'Nilai awal')}${IK.panah}${kotak(x.nilai,'Setelah remedial')}</div>
     <div class="pk-foot">${x.jadwal?'Jadwal remedial: '+esc(tglID(x.jadwal,1)):'Jadwal belum ditentukan'}</div></article>`).join('')}</section>`)}

 return{ringkasan,kekurangan,rekomendasi,remedial};
})();