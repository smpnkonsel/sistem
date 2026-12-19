/* =====================================================
   GURU > PEMBINAAN  (versi mengikuti pola Admin > Pembinaan Siswa)
   Pelanggaran (terlihat admin dan orang tua), Catatan Sikap, Remedial, Pengayaan.
   Remedial & Pengayaan berdasarkan nilai per BAB / LM (LM 1 = BAB 1, dst.), bukan kode TP.
   Nilai BAB = (rata-rata TG x bobot formatif + UH x bobot sumatif) / (bobot formatif + bobot sumatif)
   KKTP & bobot per tingkat diambil dari menu Mata Pelajaran (cfg). Nilai yang belum diinput tidak dianggap nol.
   Data nilai dibaca sama seperti halaman Penilaian: koleksi 'nilai' { kelas, mapel, jenis, tp, nis, nama, nilai },
   Formatif tp "LM n - TG m", Sumatif tp "UH n"; konfigurasi LM/TG dari localStorage gn:kolom:... dan data nilai.
   Nilai remedial yang berstatus Selesai dipakai di Nilai Akhir (halaman Penilaian) sebagai pengganti UH BAB itu,
   paling tinggi KKTP; nilai asli di koleksi 'nilai' tidak diubah.
   PERBAIKAN: dokumen yang disimpan dari formulir bertipe siswa kini membawa field `nis` (selain siswaId, nama, kelas)
   agar guru wali dapat membacanya lewat query terfilter nis (aturan Firestore tidak mengizinkan baca seluruh koleksi).
   MANDIRI: tidak bergantung pada pembelajaran.js. Dibungkus IIFE, hanya window.GuruPembinaan yang global.
   Memakai global dari file bersama: Q, DB, ME, esc, tabel, toast, tingkat, urutKelas, tglID, hariIni, exportCSV, cfg, infoMapel, samaSiswa.
===================================================== */
window.GuruPembinaan=(()=>{

/* ---------- helper bersama (TINGKAT_URUT, urutTk, opt, mapelDariKelas, dasarGuru) ada di assets/js/util.js ---------- */
const KLsaya=k=>ME.kelas.includes(k);

/* Catatan sikap: jenis 1 (positif) dan 2 (perlu ditingkatkan); catatan dipilih sesuai jenis */
const SIKAP={
 '1. Sikap Positif':['Disiplin mengikuti pembelajaran','Aktif bertanya dan menjawab','Bertanggung jawab mengerjakan tugas','Membantu teman yang mengalami kesulitan','Menghargai pendapat teman','Sopan terhadap guru','Menjaga kebersihan kelas','Bekerja sama dalam kelompok','Mandiri dalam mengerjakan tugas','Menunjukkan kejujuran'],
 '2. Sikap yang Perlu Ditingkatkan':['Kurang memperhatikan penjelasan guru','Kurang aktif dalam pembelajaran','Kurang disiplin mengumpulkan tugas','Sering mengobrol saat pembelajaran','Kurang bekerja sama dalam kelompok','Kurang menghargai pendapat teman','Kurang bertanggung jawab terhadap tugas','Perlu meningkatkan kedisiplinan','Perlu meningkatkan kemandirian belajar','Perlu meningkatkan kesantunan dalam berkomunikasi']
};

/* Jenis pelanggaran (1-6); tiap keterangan punya poin bawaan, diurutkan dari poin terendah ke tertinggi.
   Poin bisa diubah di sini atau langsung di formulir. */
const PEL={
 "1. Pelanggaran Kedisiplinan Pembelajaran":[["Terlambat masuk kelas",2],["Tidak membawa perlengkapan belajar",2],["Keluar kelas tanpa izin",5],["Meninggalkan kelas sebelum pembelajaran selesai",7],["Tidak mengikuti pembelajaran",8],["Tidak masuk kelas tanpa keterangan",10]],
 "2. Pelanggaran Ketertiban Kelas":[["Berjalan-jalan di kelas tanpa izin",2],["Tidak memperhatikan penjelasan guru",2],["Mengobrol ketika guru menjelaskan",3],["Bermain saat pembelajaran berlangsung",3],["Mengganggu teman belajar",5],["Membuat keributan saat pembelajaran",5]],
 "3. Pelanggaran Tanggung Jawab Belajar":[["Tidak membawa buku pelajaran",2],["Tidak mencatat materi pelajaran",3],["Tidak mengikuti kegiatan diskusi",4],["Tidak mengerjakan tugas",5],["Tidak mengumpulkan tugas",5],["Tidak menyelesaikan pekerjaan kelompok",5]],
 "4. Pelanggaran Sikap terhadap Guru":[["Memotong penjelasan guru secara tidak sopan",5],["Mengganggu guru saat mengajar",8],["Tidak mengindahkan instruksi guru",8],["Menolak mengikuti kegiatan pembelajaran tanpa alasan yang jelas",10],["Berkata tidak sopan kepada guru",15]],
 "5. Pelanggaran Etika dan Interaksi":[["Tidak menghargai pendapat teman",3],["Menggunakan bahasa yang tidak pantas",5],["Mengganggu presentasi teman",5],["Mengejek teman saat pembelajaran",8],["Menghina teman",10],["Melakukan perundungan",25]],
 "6. Pelanggaran Penggunaan Teknologi":[["Bermain HP saat pembelajaran tanpa izin",5],["Membuka media sosial saat pembelajaran",7],["Bermain game saat pembelajaran",8],["Menggunakan perangkat elektronik untuk kegiatan di luar pembelajaran",10]]
};

/* ---------- nilai & rekap per BAB ---------- */
const _angka=v=>{if(v==null||v==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null};

/* Konfigurasi LM/TG: gabungan (1) pengaturan kolom di Input Nilai (localStorage gn:kolom:UID:MAPELID:TINGKAT,
   berisi lm:[2,3,1] = jumlah TG tiap LM) dan (2) kolom yang sudah berisi nilai di data (agar benar di perangkat lain). */
const _konfigBab=(mapel,tk,nilai)=>{
 const lm=[],mid=(typeof Rel!=='undefined'&&Rel.mapelId&&Rel.mapelId(mapel))||mapel,uid=(ME&&ME.uid)||'x';
 for(const key of [`gn:kolom:${uid}:${encodeURIComponent(mid)}:${encodeURIComponent(tk)}`,`gn:kolom:${uid}:${encodeURIComponent(mapel)}:${encodeURIComponent(tk)}`]){
  try{const raw=localStorage.getItem(key);if(!raw)continue;const d=JSON.parse(raw);
   if(d&&Array.isArray(d.lm)){d.lm.forEach((n,i)=>{lm[i]=Math.max(lm[i]||0,Math.max(0,parseInt(n,10)||0))});break}}
  catch(e){console.warn('Gagal membaca konfigurasi LM:',e)}}
 nilai.forEach(n=>{if(n.mapel!==mapel||n.jenis!=='Formatif'||tingkat(n.kelas)!==tk)return;
  const m=String(n.tp||'').match(/^LM (\d+) - TG (\d+)$/);
  if(m){const l=+m[1],t=+m[2];if(l>=1&&l<=20)lm[l-1]=Math.max(lm[l-1]||0,t)}});
 return Array.from(lm,(x,i)=>({bab:i+1,jumlahTG:x||0})).filter(x=>x.jumlahTG>0)};

/* Nilai satu BAB untuk satu siswa; null bila data belum lengkap */
const _nilaiBab=(s,mapel,lm,c,nilai)=>{
 const mine=nilai.filter(x=>x.mapel===mapel&&x.kelas===s.kelas&&samaSiswa(x,s)),tugas=[];
 for(let tg=1;tg<=lm.jumlahTG;tg++){const rec=mine.find(x=>x.jenis==='Formatif'&&x.tp===`LM ${lm.bab} - TG ${tg}`),n=_angka(rec&&rec.nilai);if(n!==null)tugas.push(n)}
 const uh=_angka((mine.find(x=>x.jenis==='Sumatif'&&x.tp===`UH ${lm.bab}`)||{}).nilai),kom=[];
 if(c.bf>0){if(!tugas.length)return null;kom.push({n:tugas.reduce((a,b)=>a+b,0)/tugas.length,b:c.bf})}
 if(c.bs>0){if(uh===null)return null;kom.push({n:uh,b:c.bs})}
 const tb=kom.reduce((a,b)=>a+b.b,0);if(!tb)return null;
 return{nilai:kom.reduce((a,b)=>a+b.n*b.b,0)/tb,rataTG:tugas.length?tugas.reduce((a,b)=>a+b,0)/tugas.length:null,nilaiUH:uh}};

/* Rekap seluruh siswa di kelas yang diampu, per mapel dan BAB. KKTP/bobot/jumlah TG dihitung per tingkat.
   Dua list (siswa, nilai) lewat DB.list ber-cache; tidak ada baca tambahan. */
async function rekapBab(){
 const mi=await infoMapel(),[sis,nilai]=await Promise.all([DB.list('siswa'),DB.list('nilai')]),hasil=[],konf={};
 ME.pairs.forEach(p=>{const[k,m]=p.split('|'),tk=tingkat(k),c=cfg(mi,m,tk),kf=_konfigBab(m,tk,nilai);
  konf[m+'|'+tk]={mapel:m,tingkat:tk,kktp:+c.kktp||75,bf:+c.bf||0,bs:+c.bs||0,konfigurasi:kf};
  sis.filter(s=>s.kelas==k).forEach(s=>kf.forEach(lm=>{const r=_nilaiBab(s,m,lm,{bf:+c.bf||0,bs:+c.bs||0},nilai);
   if(r)hasil.push({s,mapel:m,kelas:k,tingkat:tk,bab:lm.bab,kktp:+c.kktp||75,...r})}))});
 return{hasil,konf,sis}}
const _nomorBab=v=>{const m=String(v||'').match(/\d+/);return m?+m[0]:null};

/* ---------- mesin halaman Pembinaan ----------
   o: {t,ket,col,f:[{k,l,t,o,r,d}],cols:[[k,label,fn]],sort,before,rekap}
   tipe field: date | kelas | siswa | mapel | bab | text | number | select | textarea */
function crudGuru(o){
 const KL=[...ME.kelas].sort(urutKelas);let RA=[],R=[],S=[],RK=null,kf='',q='',edit=null;
 Q('main').innerHTML=`<h1>${esc(o.t)}</h1>${o.ket?`<p><small>${esc(o.ket)}</small></p>`:''}<div class=alat><label>Kelas<select id=fk><option value="">Semua</option>${opt(KL)}</select></label><input id=q placeholder="Cari..."><span class=sp></span><button class=btn id=tb>Tambah</button><button class=btn2 id=ex>Ekspor Excel</button></div><div id=bf></div><div class=card id=fm style="display:none;margin-bottom:14px"></div><div class=card id=hasil>Memuat...</div>`;
 if(!KL.length){Q('hasil').textContent='Belum ada penugasan mengajar.';return}
 const cols=o.cols||o.f.filter(f=>f.t!=='kelas'||true).map(f=>[f.k,f.l]);
 const cellv=(r,c)=>c[2]?c[2](r):esc(r[c[0]]??'');
 const tampil=()=>R.filter(r=>(!kf||r.kelas===kf)&&JSON.stringify(Object.values(r)).toLowerCase().includes(q)).sort(o.sort||((a,b)=>String(b.tanggal||b.dibuat||'').localeCompare(String(a.tanggal||a.dibuat||''))));
 const gam=()=>{const L=tampil();Q('hasil').innerHTML=tabel([...cols.map(c=>c[1]),''],L.map(r=>`<tr>${cols.map(c=>`<td style="white-space:normal">${cellv(r,c)}</td>`).join('')}<td><button class=btn2 data-e="${r.id}">Ubah</button> <button class="btn2 bahaya" data-d="${r.id}">Hapus</button></td></tr>`));
  if(!L.length)Q('hasil').innerHTML+='<p>Belum ada data.</p>'};
 const muat=async()=>{[RA,S]=await Promise.all([DB.list(o.col),DB.list('siswa')]);
  S=S.filter(s=>KL.includes(s.kelas));R=RA.filter(r=>r.guruId===ME.uid);
  if(o.rekap)try{RK=await rekapBab()}catch(x){RK=null;console.warn(x)}
  gam();if(o.before)try{Q('bf').innerHTML=await o.before({RA,R,S,RK,isi:isi})}catch(x){Q('bf').innerHTML=''}};

 /* ---- formulir */
 const siswaDi=k=>S.filter(s=>s.kelas===k).sort((a,b)=>String(a.nama).localeCompare(String(b.nama),'id'));
 const babOpsi=(k,m)=>{const x=RK&&RK.konf[m+'|'+tingkat(k)];return x?x.konfigurasi.map(l=>'BAB '+l.bab):[]};
 const form=(r,pre)=>{const fm=Q('fm'),v0=f=>r&&r[f.k]!=null?r[f.k]:(pre&&pre[f.k]!=null?pre[f.k]:(f.d?f.d():''));
  const k0=r?r.kelas:(pre&&pre.kelas)||KL[0];
  const fld=f=>{const id='f_'+f.k,v=v0(f),req=f.r?' *':'';
   const w=h=>`<label>${esc(f.l)}${req}${h}</label>`;
   if(f.t==='kelas')return w(`<select id="${id}">${opt(KL,k0)}</select>`);
   if(f.t==='siswa')return w(`<select id="${id}"></select>`);
   if(f.t==='mapel')return w(`<select id="${id}"></select>`);
   if(f.t==='bab')return w(`<select id="${id}"></select>`);
   if(f.t==='kat')return w(`<select id="${id}">${opt(Object.keys(f.map||PEL),v||Object.keys(f.map||PEL)[0])}</select>`);
   if(f.t==='item')return w(`<select id="${id}"></select>`);
   if(f.t==='select')return w(`<select id="${id}">${opt(f.o,v||f.o[0])}</select>`);
   if(f.t==='textarea')return`<label style="display:block">${esc(f.l)}${req}<textarea id="${id}" rows=3 style="width:100%">${esc(v)}</textarea></label>`;
   return w(`<input id="${id}" type="${f.t||'text'}" ${f.t==='number'?'step=any ':''}value="${esc(v)}" style="width:100%">`)};
  fm.style.display='';
  fm.innerHTML=`<h3>${r?'Ubah':'Tambah'} ${esc(o.t.toLowerCase())}</h3><div class=alat style="align-items:flex-end;flex-wrap:wrap">${o.f.map(fld).join('')}</div><div class=alat style="margin-top:12px"><button class=btn id=sv>Simpan</button><button class=btn2 id=cn>Batal</button></div>`;
  const el=k=>fm.querySelector('#f_'+k),has=t=>o.f.find(f=>f.t===t);
  const isiSiswa=()=>{const e=el(has('siswa').k);if(!e)return;const cur=e.dataset.v||(r&&r.siswaId)||(pre&&pre.siswaId)||e.value;
   const L=siswaDi(el(has('kelas').k).value);e.innerHTML=L.map(s=>`<option value="${esc(s.id)}"${String(s.id)===String(cur)?' selected':''}>${esc(s.nama)}</option>`).join('')||'<option value="">(belum ada siswa)</option>';e.dataset.v=''};
  const isiMapel=()=>{const f=has('mapel');if(!f)return;const e=el(f.k),ms=mapelDariKelas(el(has('kelas').k).value),cur=e.dataset.v||(r&&r.mapel)||(pre&&pre.mapel)||e.value;
   e.innerHTML=opt(ms,ms.includes(cur)?cur:ms[0]);e.dataset.v=''};
  const isiBab=()=>{const f=has('bab');if(!f)return;const e=el(f.k),L=babOpsi(el(has('kelas').k).value,el(has('mapel').k).value),cur=e.dataset.v||(r&&r.bab)||(pre&&pre.bab)||e.value;
   e.innerHTML=L.length?opt(L,L.includes(cur)?cur:L[0]):'<option value="">(belum ada konfigurasi BAB di Input Nilai)</option>';e.dataset.v=''};
  const isiAwal=()=>{const na=el('nilaiAwal');if(!na||!RK||na.dataset.man)return;const sid=el(has('siswa').k).value,b=_nomorBab(el(has('bab').k).value),m=el(has('mapel').k).value;
   const h=RK.hasil.find(x=>String(x.s.id)===String(sid)&&x.mapel===m&&x.bab===b);if(h)na.value=h.nilai.toFixed(1)};
  const rantai=()=>{isiSiswa();isiMapel();isiBab();isiAwal()};
  if(has('kelas')){const kk=el(has('kelas').k);kk.value=k0;kk.onchange=rantai;
   if(has('mapel'))el(has('mapel').k).onchange=()=>{isiBab();isiAwal()};
   if(has('siswa'))el(has('siswa').k).onchange=isiAwal;if(has('bab'))el(has('bab').k).onchange=isiAwal;
   if(el('nilaiAwal'))el('nilaiAwal').oninput=e=>{e.target.dataset.man=1};
   rantai()}
  const lst=(fk,k)=>((fk.map||PEL)[k]||[]).map(z=>Array.isArray(z)?z:[z,null]);
  const setPoin=()=>{const fk=has('kat'),fi=has('item'),pe=el('poin');if(!fk||!fi||!pe)return;
   const x=lst(fk,el(fk.k).value).find(z=>z[0]===el(fi.k).value);if(x&&x[1]!=null)pe.value=x[1]};
  const isiItem=auto=>{const fk=has('kat'),fi=has('item');if(!fk||!fi)return;const e=el(fi.k),L=lst(fk,el(fk.k).value),cur=(r&&r[fi.k])||e.value,
    pilih=L.some(z=>z[0]===cur)?cur:(L[0]?L[0][0]:'');
   e.innerHTML=L.map(z=>`<option value="${esc(z[0])}"${z[0]===pilih?' selected':''}>${esc(z[0])}${z[1]!=null?` (${z[1]} poin)`:''}</option>`).join('');
   if(auto)setPoin()};
  if(has('kat')){el(has('kat').k).onchange=()=>isiItem(1);el(has('item').k).onchange=setPoin;isiItem(!r)}
  Q('cn').onclick=()=>{fm.style.display='none'};
  Q('sv').onclick=async()=>{const d={};
   for(const f of o.f){const e=el(f.k);if(!e)continue;let v=e.value;if(f.t==='number')v=v===''?'':+v;else v=String(v).trim();
    if(f.r&&(v===''||v==null))return toast(`${f.l} wajib diisi.`,false);d[f.k]=v}
   if(has('siswa')){const s=S.find(x=>String(x.id)===String(el(has('siswa').k).value));if(!s)return toast('Pilih siswa.',false);d.siswaId=s.id;d.nama=s.nama;d.kelas=s.kelas;d.nis=String(s.nis||'')}   // nis: agar guru wali bisa membaca lewat query terfilter nis
   if(o.valid){const m=o.valid(d);if(m)return toast(m,false)}
   const bt=Q('sv');bt.disabled=true;
   try{if(r)await DB.update(o.col,r.id,d);else await DB.add(o.col,{...d,...dasarGuru(),dibuat:Date.now()});fm.style.display='none';toast('Tersimpan');muat()}
   catch(x){bt.disabled=false;toast('Gagal menyimpan: '+x.message,false)}};
  fm.scrollIntoView({block:'nearest'})};
 const isi=(pre)=>form(null,pre);
 Q('tb').onclick=()=>form();Q('fk').onchange=e=>{kf=e.target.value;gam()};Q('q').oninput=e=>{q=e.target.value.toLowerCase();gam()};
 Q('hasil').onclick=async e=>{const id=e.target.dataset.e||e.target.dataset.d;if(!id)return;const r=R.find(x=>x.id==id);
  if(e.target.dataset.e)form(r);else if(await SAKTIUI.confirm('Hapus data ini?',{judul:'Hapus data',bahaya:true,ok:'Ya, hapus'}))try{await DB.remove(o.col,id);toast('Dihapus');muat()}catch(x){toast(x.message,false)}};
 Q('bf').onclick=e=>{const b=e.target.closest('[data-pre]');if(!b)return;const[sid,m,bab]=b.dataset.pre.split('|'),s=S.find(x=>String(x.id)===sid);
  if(s)form(null,{kelas:s.kelas,siswaId:s.id,mapel:m,bab:'BAB '+bab,nilaiAwal:b.dataset.n?+b.dataset.n:undefined})};
 Q('ex').onclick=()=>exportCSV(o.col,cols.map(c=>c[1]),tampil().map(r=>cols.map(c=>c[2]?String(c[2](r)).replace(/<[^>]+>/g,''):(r[c[0]]??''))));
 muat();
}

/* daftar siswa per BAB (dipakai Remedial dan Pengayaan); tiap nama bisa diklik untuk mengisi formulir */
const _daftarBab=(RK,pilih,judul,kosong,kelasBtn)=>{
 if(!RK)return'<div class=card style="margin-bottom:14px">Data nilai belum dapat dimuat.</div>';
 const ring=Object.values(RK.konf).sort((a,b)=>a.mapel.localeCompare(b.mapel,'id')||urutTk(a.tingkat,b.tingkat)).map(x=>`${x.mapel} ${x.tingkat}: KKTP ${x.kktp} · formatif ${x.bf}% · sumatif ${x.bs}%`).join(' | ');
 const blok=Object.values(RK.konf).sort((a,b)=>a.mapel.localeCompare(b.mapel,'id')||urutTk(a.tingkat,b.tingkat)).map(x=>{
  if(!x.konfigurasi.length)return`<div><b>${esc(x.mapel)} ${esc(x.tingkat)}</b> <small>belum ada nilai LM/TG untuk mapel ini.</small></div>`;
  return x.konfigurasi.map(lm=>{const L=RK.hasil.filter(h=>h.mapel===x.mapel&&h.tingkat===x.tingkat&&h.bab===lm.bab&&pilih(h));
   return`<div style="margin:8px 0;padding:9px 11px;border:1px solid var(--line,#ccc);border-radius:9px"><b>${esc(x.mapel)} ${esc(x.tingkat)} · BAB ${lm.bab}</b> <small>(${L.length} siswa)</small><div style="margin-top:6px">`+
   (L.length?L.map(h=>`<button type=button class="btn2 ${kelasBtn}" style="margin:2px" data-pre="${esc(h.s.id)}|${esc(h.mapel)}|${h.bab}" data-n="${h.nilai.toFixed(1)}">${esc(h.s.nama)} · ${esc(h.kelas)} (${h.nilai.toFixed(1)})</button>`).join(''):esc(kosong))+'</div></div>'}).join('')}).join('');
 return`<div class=card style="margin-bottom:14px"><b>${judul}</b><div><small>${esc(ring||'Belum ada pengaturan')}</small></div>${blok||'Belum ada konfigurasi BAB.'}<small>Nilai yang belum lengkap tidak dimasukkan. Klik nama siswa untuk mengisi formulir.</small></div>`};

const obj={

/* ---------- Pelanggaran: tampil di Laporan Siswa admin dan akun orang tua ---------- */
async pelanggaran(){
 crudGuru({t:'Pelanggaran',col:'pelanggaran',
  ket:'Pelanggaran yang Anda catat tampil di Laporan Siswa admin dan di akun orang tua siswa. Siswa yang totalnya melewati batas poin ditandai di bagian atas.',
  f:[{k:'tanggal',l:'Tanggal',t:'date',d:hariIni,r:1},{k:'kelas',l:'Kelas',t:'kelas'},{k:'nama',l:'Siswa',t:'siswa'},{k:'jenis',l:'Jenis pelanggaran',t:'kat',r:1},{k:'keterangan',l:'Keterangan',t:'item',r:1},{k:'poin',l:'Poin',t:'number',r:1}],
  cols:[['tanggal','Tanggal',r=>esc(tglID(r.tanggal,1))],['nama','Siswa'],['kelas','Kelas'],['jenis','Jenis pelanggaran'],['keterangan','Keterangan'],['poin','Poin']],
  sort:(a,b)=>(+a.poin||0)-(+b.poin||0)||String(b.tanggal||'').localeCompare(String(a.tanggal||'')),
  valid:d=>d.poin<0?'Poin tidak boleh negatif.':'',
  before:async({RA})=>{const batas=AKTIF.batasPoin||50;   // batas poin dari Pengaturan Aplikasi (dulu memanggil app() yang tidak ada, banner tidak pernah tampil)
   
   if(!batas)return'';const t={};RA.forEach(x=>{const k=x.siswaId||x.nama;t[k]=t[k]||{nama:x.nama,kelas:x.kelas,p:0};t[k].p+=+x.poin||0});
   const L=Object.values(t).filter(z=>z.p>=batas&&KLsaya(z.kelas));
   return L.length?`<div class=card style="margin-bottom:14px"><b>Melewati batas ${batas} poin:</b> ${L.map(z=>`<span class=tag>${esc(z.nama)} (${z.p})</span>`).join(' ')}</div>`:''}})},

/* ---------- Catatan Sikap ---------- */
async sikap(){
 crudGuru({t:'Catatan Sikap',col:'catatan',
  f:[{k:'tanggal',l:'Tanggal',t:'date',d:hariIni,r:1},{k:'kelas',l:'Kelas',t:'kelas'},{k:'nama',l:'Siswa',t:'siswa'},{k:'jenis',l:'Jenis',t:'kat',map:SIKAP,r:1},{k:'catatan',l:'Catatan',t:'item',r:1}],
  cols:[['tanggal','Tanggal',r=>esc(tglID(r.tanggal,1))],['nama','Siswa'],['kelas','Kelas'],['jenis','Jenis',r=>`<b>${esc(r.jenis)}</b>`],['catatan','Catatan']]})},

/* ---------- Remedial: siswa di bawah KKTP per BAB ---------- */
async remedial(){
 crudGuru({t:'Remedial',col:'remedial',rekap:1,
  ket:'Nilai asli tidak diubah. Remedial berstatus Selesai dipakai di Nilai Akhir sebagai pengganti UH BAB yang sama bila lebih tinggi, paling tinggi sebesar KKTP.',
  f:[{k:'kelas',l:'Kelas',t:'kelas'},{k:'nama',l:'Siswa',t:'siswa'},{k:'mapel',l:'Mapel',t:'mapel'},{k:'bab',l:'BAB yang diremedial',t:'bab',r:1},{k:'nilaiAwal',l:'Nilai awal BAB',t:'number'},{k:'jadwal',l:'Tanggal remedial',t:'date',d:hariIni},{k:'nilai',l:'Nilai setelah remedial',t:'number'},{k:'status',l:'Status',t:'select',o:['Belum','Selesai']}],
  cols:[['nama','Siswa'],['kelas','Kelas'],['mapel','Mapel'],['bab','BAB'],['nilaiAwal','Nilai awal'],['jadwal','Tanggal',r=>esc(r.jadwal?tglID(r.jadwal,1):'-')],['nilai','Nilai remedial'],['status','Status',r=>`<b>${esc(r.status||'Belum')}</b>`]],
  sort:(a,b)=>String(b.jadwal||'').localeCompare(String(a.jadwal||'')),
  before:({RK})=>_daftarBab(RK,h=>h.nilai<h.kktp,'Daftar siswa yang belum mencapai KKTP','Tidak ada siswa di bawah KKTP.','bahaya')})},

/* ---------- Pengayaan: siswa yang mencapai KKTP per BAB ---------- */
async pengayaan(){
 crudGuru({t:'Pengayaan',col:'pengayaan',rekap:1,
  f:[{k:'kelas',l:'Kelas',t:'kelas'},{k:'nama',l:'Siswa',t:'siswa'},{k:'mapel',l:'Mapel',t:'mapel'},{k:'bab',l:'BAB pengayaan',t:'bab',r:1},{k:'tugas',l:'Tugas pengayaan',r:1},{k:'status',l:'Status',t:'select',o:['Belum','Dikerjakan','Selesai']}],
  cols:[['nama','Siswa'],['kelas','Kelas'],['mapel','Mapel'],['bab','BAB'],['tugas','Tugas'],['status','Status',r=>`<b>${esc(r.status||'Belum')}</b>`]],
  before:({RK})=>_daftarBab(RK,h=>h.nilai>=h.kktp,'Daftar siswa yang telah mencapai KKTP','Belum ada siswa yang mencapai KKTP.','')})}
};

return obj;
})();