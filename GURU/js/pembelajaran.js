/* =====================================================
   GURU > PEMBELAJARAN  (versi mengikuti pola Admin > Pembelajaran)
   Dibungkus IIFE: semua helper bersifat lokal, hanya window.GuruPembelajaran yang global.
   Alur: Materi (BAB > subbab) -> Tujuan Pembelajaran -> Jurnal Mengajar -> Evaluasi TP.
   - Materi disimpan per SUBBAB (satu dokumen = satu subbab). Semua subbab dalam satu BAB memakai 'babId' yang sama.
   - BAB/subbab dirujuk lewat ID (bukan nama): TP.materiId = id subbab, Jurnal.materiId = id subbab, Evaluasi.tpId = id TP.
   - Pilihan bertingkat: Mapel > Tingkat > Semester > BAB > Subbab (fungsi cascade).
   - Kode TP otomatis: TP-VII-G-001 (G = Ganjil, N = Genap), nomor urut per mapel + tingkat + semester.
   - Subbab yang dipakai TP/jurnal tidak bisa dihapus; TP yang dipakai Evaluasi tidak bisa dihapus.
   Koleksi: sagu_materi, sagu_tp, sagu_jurnal (jenis "mengajar" | "kelas"), sagu_evaluasi (id dokumen = id TP), sagu_kktp.

   PERUBAHAN:
   - Kelas yang Diampu : ada box jadwal guru Senin-Jumat.
   - Mata Pelajaran    : KKTP & bobot terkunci; klik "Edit" untuk mengubah, "Simpan semua" menyimpan lalu terkunci lagi.
   - Tujuan Pembelajaran: TP terkunci; klik "Edit" untuk mengubah, "Simpan semua TP" menyimpan lalu terkunci lagi.
   - Jurnal : "Jadwal mengajar hari ini" di paling atas (reguler + kokurikuler, kartu bisa diklik setelah jam mulai).
              Tombol/tabel "Jurnal belum diisi" dihapus; semua jam pelajaran masuk tabel dengan status Terisi / Belum terisi
              (baris muncul setelah jadwalnya dimulai).
              Klik kartu jadwal: reguler -> isi Jurnal Guru Mengajar + Jurnal Kelas sekaligus; kokurikuler -> hanya Jurnal Guru Mengajar.
===================================================== */
/* ---------- Dialog konfirmasi/pemberitahuan di tengah layar (pengganti confirm/alert bawaan) ---------- */
window.dialogApp=window.dialogApp||function(pesan,o={}){return new Promise(selesai=>{
 const bahaya=o.bahaya??/hapus|tolak/i.test(pesan),el=document.createElement('dialog'),asal=document.activeElement;
 el.style.cssText='margin:auto;position:fixed;inset:0;width:min(380px,calc(100vw - 32px));height:fit-content;max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;border:0;border-radius:16px;padding:24px;background:#fff;color:#1f2937;box-shadow:0 20px 50px rgba(0,0,0,.3);font-size:14px;line-height:1.5;font-family:inherit;text-align:center';
 const tbl='border:0;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;flex:1';
 el.innerHTML=`<h3 style="margin:0 0 8px;font-size:17px">${o.info?'Pemberitahuan':'Konfirmasi'}</h3><p style="margin:0 0 20px;white-space:pre-line"></p><div style="display:flex;gap:10px">${o.info?'':`<button type=button value=tidak style="${tbl};background:#e5e7eb;color:#1f2937">Batal</button>`}<button type=button value=ya style="${tbl};color:#fff;background:${bahaya?'#dc2626':'#2563eb'}">${o.info?'Mengerti':bahaya?'Ya, lanjutkan':'Ya'}</button></div>`;
 el.querySelector('p').textContent=pesan;
 const latar=document.createElement('style');latar.textContent='dialog::backdrop{background:rgba(15,23,42,.55)}';el.appendChild(latar);
 const tutup=v=>{el.close();el.remove();if(asal&&asal.focus)asal.focus();selesai(v)};
 el.onclick=e=>{const b=e.target.closest('button');if(b)tutup(b.value=='ya')};
 el.oncancel=e=>{e.preventDefault();tutup(false)};
 document.body.appendChild(el);el.showModal();el.querySelector('button').focus()})};
window.GuruPembelajaran=(()=>{

function mapelTingkat(){const o={};ME.pairs.forEach(p=>{const[k,m]=p.split('|');(o[m]=o[m]||new Set()).add(tingkat(k))});Object.keys(o).forEach(m=>o[m]=[...o[m]].sort(urutTk));return o}
const kelasUntuk=(mapel)=>[...new Set(ME.pairs.filter(p=>p.split('|')[1]==mapel).map(p=>p.split('|')[0]))].sort(urutKelas);

/* ---------- pembantu bersama (mengikuti file Admin) ---------- */
const SEMS=['Ganjil','Genap'],semNow=()=>SEMS.includes(SEM())?SEM():SEMS[0],kodeSem=s=>s==='Genap'?'N':'G';
const NAMA_HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],hariDari=t=>t?NAMA_HARI[new Date(t+'T00:00:00').getDay()]:'';
const HARI5=['Senin','Selasa','Rabu','Kamis','Jumat'];
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const tglPanjang=t=>{const[y,m,d]=String(t).split('-').map(Number);return`${d} ${BLN[m-1]} ${y}`};
const jamTampil=j=>String(j||'').replace(/\s*[-–]\s*/,'–');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=(a,b)=>String(a||'').localeCompare(String(b||''),'id',{numeric:true});
const ops=(arr,sel)=>arr.map(([v,l])=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(l)}</option>`).join('');
// data lama (tanpa babId/semester/babNo) tetap terbaca
const norm=m=>({...m,semester:m.semester||'',babId:m.babId||(m.mapel+'|'+m.tingkat+'|'+(m.bab??m.id)),babNo:m.babNo??m.bab??'',
  babNama:m.babNama||'-',subNama:m.subNama||m.judul||'',urut:m.urut||0});
const babLabel=m=>(m.babNo!==''?`BAB ${m.babNo} – `:'')+m.babNama;
const babPokok=m=>`BAB ${m.babNo!==''?m.babNo+' ':''}${m.babNama}`;
const labelSub=m=>`Bab ${m.babNo}${m.babNama?' '+m.babNama:''} — ${m.subNama}`;
const byBab=(a,b)=>(+a.babNo||0)-(+b.babNo||0)||num(a.babNama,b.babNama);
const bySub=(a,b)=>(a.urut||0)-(b.urut||0)||num(a.subNama,b.subNama);
const byMat=(a,b)=>urutTk(a.tingkat,b.tingkat)||num(a.semester,b.semester)||byBab(a,b)||bySub(a,b);
const tpDari=(T,id)=>T.filter(x=>x.materiId===id).sort((a,b)=>num(a.kode,b.kode)).map(x=>x.tujuan||'').filter(Boolean);

/* ---------- jadwal guru: satu sesi per pid (JP berurutan digabung), jam dibaca dari teks apa pun ---------- */
const waktu=s=>(String(s||'').match(/\d{1,2}\s*[.:]\s*\d{2}/g)||[]).map(x=>{const[a,b]=x.replace(/\s/g,'').split(/[.:]/);return a.padStart(2,'0')+'.'+b});
const menitDari=s=>{const m=String(s||'').match(/(\d{1,2})\s*[.:]\s*(\d{2})/);return m?(+m[1])*60+(+m[2]):null};
const sekarangMnt=()=>menitSekarang();   // WITA (util.js)
const bacaJamJ=x=>{if(x.mulai&&x.selesai)return[waktu(x.mulai)[0]||String(x.mulai),waktu(x.selesai)[0]||String(x.selesai)];const w=waktu(x.jam);return[w[0],w[w.length-1]]};
const sesiHari=(JD,hari)=>{const m=new Map();
 JD.filter(x=>x.hari===hari).forEach(x=>{const pid=x.pid||x.id;if(m.has(pid))return;const[a,b]=bacaJamJ(x);
  m.set(pid,{pid,kelas:x.kelas,mapel:x.mapel,jamRaw:x.jam||'',mulai:a||'',selesai:b||'',mnMulai:menitDari(a),mnSelesai:menitDari(b),nJP:x.nJP||x.jp||1})});
 return[...m.values()].sort((p,q)=>(p.mnMulai??0)-(q.mnMulai??0))};
// apakah jam pelajaran sudah dimulai (tanggal lampau: ya; hari ini: sesudah jam mulai; mendatang: belum)
const sudahMulai=(t,jam)=>{const h=hariIni();if(t<h)return true;if(t>h)return false;const a=menitDari(jam);return a==null||a<=sekarangMnt()};
const asalMapel=m=>String(m||'').replace(/^\s*kokurikuler\s+/i,'');

/* Pilihan bertingkat Mapel > Tingkat > Semester > BAB > Subbab (dari Materi).
   st={mapel,tingkat,sem,bab,sub} diubah langsung. o.lock: mapel & tingkat dikunci (tidak ditampilkan).
   o.all: subbab boleh kosong (nilai ''). */
const cascade=(el,getM,st,cb,o={})=>{
 const mt=mapelTingkat(),MP=Object.keys(mt).sort();
 const B=()=>{const m=new Map();getM().filter(x=>x.mapel===st.mapel&&x.tingkat===st.tingkat&&(!x.semester||x.semester===st.sem)).sort(byBab).forEach(x=>{if(!m.has(x.babId))m.set(x.babId,x)});return[...m.values()]};
 const Sb=()=>getM().filter(x=>x.babId===st.bab&&x.mapel===st.mapel&&x.tingkat===st.tingkat).sort(bySub);
 const draw=()=>{
  if(!o.lock){if(!mt[st.mapel])st.mapel=MP[0]||'';const ts=mt[st.mapel]||[];if(!ts.includes(st.tingkat))st.tingkat=ts[0]||''}
  const bb=B();if(!bb.some(x=>x.babId===st.bab))st.bab=bb[0]?bb[0].babId:'';
  const ss=Sb();if(!ss.some(x=>x.id===st.sub))st.sub=o.all?'':(ss[0]?ss[0].id:'');
  const sp=[...(o.all?[['',o.allLabel||'Semua subbab']]:[]),...ss.map(x=>[x.id,x.subNama])];
  el.className='alat';
  el.innerHTML=(o.lock?'':`<label>Mata pelajaran<select data-c="mapel">${opt(MP,st.mapel)}</select></label><label>Tingkat<select data-c="tingkat">${opt(mt[st.mapel]||[],st.tingkat)}</select></label>`)+
   `<label>Semester<select data-c="sem">${opt(SEMS,st.sem)}</select></label>`+
   `<label>BAB<select data-c="bab">${bb.length?ops(bb.map(x=>[x.babId,babLabel(x)]),st.bab):'<option value="">(belum ada BAB)</option>'}</select></label>`+
   `<label>Subbab<select data-c="sub">${sp.length?ops(sp,st.sub):'<option value="">(belum ada subbab)</option>'}</select></label>`};
 el.onchange=ev=>{const c=ev.target.dataset.c;if(!c)return;st[c]=ev.target.value;draw();if(cb)cb()};
 return{draw}};

const obj={

/* ---------- Kelas yang Diampu (+ jadwal Senin-Jumat) ---------- */
async kelas(){
 Q('main').innerHTML='<h1>Kelas yang Diampu</h1><div class=card id=hasil>Memuat...</div><div class=card id=jdw style="margin-top:14px"></div>';
 const[sis,jd]=await Promise.all([DB.list('siswa'),DB.list('jadwal')]),mt=mapelTingkat(),JD=jd.filter(j=>j.guruId==ME.uid);
 const rows=ME.pairs.map(p=>p.split('|')).sort((a,b)=>a[1].localeCompare(b[1],'id')||urutKelas(a[0],b[0]));
 Q('hasil').innerHTML=ME.pairs.length?tabel(['No','Mata pelajaran','Kelas','Tingkat','Jumlah siswa'],rows.map(([k,m],i)=>`<tr><td>${i+1}</td><td>${esc(m)}</td><td>${esc(k)}</td><td>${esc(tingkat(k))}</td><td>${sis.filter(s=>s.kelas==k).length}</td></tr>`))
  +`<p><small>Daftar ini mengikuti Penugasan Terpadu dari admin: ${Object.keys(mt).length} mata pelajaran, ${new Set(ME.pairs.map(p=>p.split('|')[0])).size} kelas.</small></p>`:'Belum ada penugasan mengajar. Hubungi admin sekolah.';
 const hi=hariDari(hariIni());
 Q('jdw').innerHTML=`<h3>Jadwal Mengajar</h3><p><small>Jadwal mingguan (tetap dapat dilihat walau semester belum dimulai)</small></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:start">`+
  (Kalender.data&&Kalender.data.hari===6?[...HARI5,'Sabtu']:HARI5).map(h=>{const S=sesiHari(JD,h);
   return`<div style="padding:12px;border:1px solid var(--line,#ccc);border-radius:10px;${h===hi?'outline:2px solid #16a34a;':''}"><b>${h}</b>${h===hi?' <small>(hari ini)</small>':''}`+
    (S.length?S.map(s=>`<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line,#ccc)"><strong>${esc(s.mulai||'?')}–${esc(s.selesai||'?')}</strong><div>Kelas ${esc(s.kelas)}</div><small>${esc(s.mapel)}</small></div>`).join(''):'<div style="margin-top:8px"><small>Tidak ada jadwal</small></div>')+'</div>'}).join('')+'</div>'},

/* ---------- Mata Pelajaran: KKTP & bobot per tingkat (terkunci; klik Edit untuk mengubah) ---------- */
async mapel(){
 const mi=await infoMapel(),mt=mapelTingkat(),boleh=CTL('guruKktp',true)!==false&&CTL('guruKktp',true)!=='false';
 Q('main').innerHTML=`<h1>Mata Pelajaran</h1><div class=card id=hasil></div>`;
 const R=[];Object.keys(mt).sort().forEach(m=>mt[m].forEach(t=>R.push([m,t])));
 if(!R.length){Q('hasil').textContent='Belum ada penugasan mengajar. Hubungi admin sekolah.';return}
 Q('hasil').innerHTML=`<p><small>Atur <b>KKTP</b> dan <b>bobot nilai</b> untuk setiap mata pelajaran pada setiap tingkat (VII, VIII, IX bisa berbeda). Bobot formatif + sumatif + ujian (STS &amp; SAS) harus berjumlah 100%. Klik <b>Edit</b> untuk mengubah angka.${boleh?'':' <b class=bahaya>Pengaturan dikunci oleh admin.</b>'}</small></p>`+
  tabel(['Mata pelajaran','Tingkat','Kelas','KKTP','Formatif %','Sumatif %','Ujian %','Jumlah',''],R.map(([m,t],i)=>{const c=cfg(mi,m,t),d=' disabled';
   return`<tr data-i="${i}"><td>${esc(m)}</td><td>${t}</td><td>${esc(kelasUntuk(m).filter(k=>tingkat(k)==t).join(', '))}</td>
    <td><input class=nl type=number min=0 max=100 data-f=kktp aria-label="KKTP ${esc(m)} ${t}" value="${c.kktp}"${d}></td><td><input class=nl type=number min=0 max=100 data-f=bf aria-label="Bobot formatif persen ${esc(m)} ${t}" value="${c.bf}"${d}></td><td><input class=nl type=number min=0 max=100 data-f=bs aria-label="Bobot sumatif persen ${esc(m)} ${t}" value="${c.bs}"${d}></td><td><input class=nl type=number min=0 max=100 data-f=bu aria-label="Bobot ujian persen ${esc(m)} ${t}" value="${c.bu}"${d}></td>
    <td class=jml>${c.bf+c.bs+c.bu}%</td><td><small>${c.dariGuru?'diatur guru':'bawaan'}</small></td></tr>`}))+(boleh?'<div class=alat style="margin-top:14px"><button class=btn id=sv>Edit</button><button class=btn2 id=bt style="display:none">Batal</button></div>':'');
 const hit=tr=>{const g=f=>+tr.querySelector(`[data-f=${f}]`).value||0,j=g('bf')+g('bs')+g('bu'),e=tr.querySelector('.jml');e.textContent=j+'%';e.className='jml'+(j==100?'':' low')};
 Q('hasil').oninput=e=>{const tr=e.target.closest('tr');if(tr&&tr.dataset.i)hit(tr)};
 if(!boleh)return;
 let edit=false,snap=[];
 const ins=()=>[...Q('hasil').querySelectorAll('tr[data-i] input')];
 const mode=on=>{edit=on;ins().forEach(i=>{i.disabled=!on});Q('sv').textContent=on?'Simpan semua':'Edit';Q('bt').style.display=on?'':'none'};
 Q('bt').onclick=()=>{ins().forEach((i,k)=>{i.value=snap[k]});Q('hasil').querySelectorAll('tr[data-i]').forEach(hit);mode(false)};
 Q('sv').onclick=async()=>{
  if(!edit){snap=ins().map(i=>i.value);mode(true);return}
  const b=fs.batch();
  try{Q('hasil').querySelectorAll('tr[data-i]').forEach(tr=>{const[m,t]=R[+tr.dataset.i],g=f=>+tr.querySelector(`[data-f=${f}]`).value;
    const d={mapel:m,tingkat:t,kktp:g('kktp'),bf:g('bf'),bs:g('bs'),bu:g('bu')};
    if(d.kktp<0||d.kktp>100)throw Error(`KKTP ${m} ${t} harus 0-100`);
    if(d.bf+d.bs+d.bu!==100)throw Error(`Bobot ${m} ${t} harus berjumlah 100% (sekarang ${d.bf+d.bs+d.bu}%)`);
    b.set(fs.collection('kktp').doc((m+'__'+t).replace(/[\/\s]+/g,'-')),{...d,guruId:ME.uid,guru:ME.nama,diperbarui:Date.now()},{merge:true})});
   await b.commit();
   Q('hasil').querySelectorAll('tr[data-i] td:last-child small').forEach(s=>{s.textContent='diatur guru'});
   mode(false);toast('KKTP dan bobot tersimpan')}catch(x){toast('Gagal menyimpan: '+x.message,false)}}},

/* =====================================================
   MATERI: input banyak BAB & subbab sekaligus (per mapel, tingkat, semester)
===================================================== */
async materi(){
 const mt=mapelTingkat(),MP=Object.keys(mt).sort();let M=[],T=[],J=[],q='',ed=null;
 Q('main').innerHTML=`<h1>Materi Ajar</h1><div class=alat><label>Mata pelajaran<select id=fm>${opt(MP)}</select></label><label>Tingkat<select id=ft></select></label><label>Semester<select id=fs><option value="">Semua</option>${opt(SEMS)}</select></label><input id=q placeholder="Cari..."><span class=sp></span><button class=btn id=tb>Tambah BAB</button><button class=btn2 id=ex>Ekspor Excel</button></div><div class=card id=eb style="display:none;margin-bottom:14px"></div><div class=card id=hasil>Memuat...</div>`;
 if(!MP.length){Q('hasil').textContent='Belum ada penugasan mengajar.';return}
 const isiTk=()=>{Q('ft').innerHTML=opt(mt[Q('fm').value])};isiTk();
 const pakai=id=>T.filter(t=>t.materiId===id).length+J.filter(j=>j.materiId===id).length;
 const rows=()=>M.filter(x=>x.mapel===Q('fm').value&&x.tingkat===Q('ft').value&&(!Q('fs').value||!x.semester||x.semester===Q('fs').value)&&(!q||JSON.stringify(Object.values(x)).toLowerCase().includes(q))).sort(byMat);
 const gam=()=>{const L=rows(),bab=new Set(L.map(x=>x.babId)),esc2=esc;
  Q('hasil').innerHTML=L.length?tabel(['Smt','BAB','Subbab (materi ajar)','Tautan','Keterangan','TP',''],L.map(x=>{const f=L.find(y=>y.babId===x.babId)===x;
   return`<tr><td>${esc(x.semester||'-')}</td><td>${esc(babLabel(x))}</td><td style="white-space:normal">${esc(x.subNama)}</td><td>${x.tautan?`<a href="${esc2(x.tautan)}" target="_blank" rel="noopener">Buka</a>`:'-'}</td><td style="white-space:normal">${esc(x.ket||'')}</td><td>${T.filter(t=>t.materiId===x.id).length}</td><td>${f?`<button class=btn2 data-e="${esc(x.babId)}">Ubah BAB</button> `:''}<button class="btn2 bahaya" data-d="${x.id}">Hapus</button></td></tr>`}))+`<p><small>${bab.size} BAB, ${L.length} subbab. Subbab yang sudah dipakai tujuan pembelajaran atau jurnal tidak dapat dihapus.</small></p>`
   :'Belum ada materi untuk pilihan ini. Klik <b>Tambah BAB</b>.'};
 const muat=async()=>{[M,T,J]=await Promise.all([DB.list('materi'),DB.list('tp'),DB.list('jurnal')]);M=M.map(norm);gam()};
 Q('fm').onchange=()=>{isiTk();gam()};Q('ft').onchange=gam;Q('fs').onchange=gam;Q('q').oninput=e=>{q=e.target.value.toLowerCase();gam()};

 // ---- editor BAB (banyak BAB & subbab sekaligus)
 const blank=()=>({id:'',nama:'',tautan:''}),nb=no=>({id:'',no,nama:'',ket:'',subs:[blank()]});
 const nextNo=()=>Math.max(0,...M.filter(x=>x.mapel===ed.mapel&&x.tingkat===ed.tingkat&&(!x.semester||x.semester===ed.sem)).map(x=>+x.babNo||0),...ed.babs.map(b=>+b.no||0))+1;
 const draw=()=>{const f=Q('eb');f.style.display='';
  f.innerHTML=`<h3>${ed.mode==='ubah'?'Ubah BAB':'Tambah BAB dan subbab'}</h3>
   <div class=alat><label>Mata pelajaran<select id=m_m>${opt(MP,ed.mapel)}</select></label><label>Tingkat<select id=m_k>${opt(mt[ed.mapel]||[],ed.tingkat)}</select></label><label>Semester<select id=m_s>${opt(SEMS,ed.sem)}</select></label></div>`+
   ed.babs.map((b,i)=>`<div class=kotak-sub data-b="${i}" style="margin-top:12px">
    <div class=alat><label>No. BAB *<input type=number data-f=no value="${esc(b.no)}" style="width:90px"></label><label style="flex:1">Nama BAB / materi pokok *<input data-f=nama value="${esc(b.nama)}" style="width:100%" placeholder="mis. Bilangan Bulat"></label></div>`+
    b.subs.map((s,j)=>`<div class=jrow style="grid-template-columns:1fr 1fr 42px;margin-top:6px" data-s="${j}"><input data-f=sn placeholder="Subbab / materi ajar *" value="${esc(s.nama)}"><input type=url data-f=st placeholder="Tautan materi (opsional)" value="${esc(s.tautan)}"><button type=button class="btn2 bahaya" data-act=xs>&times;</button></div>`).join('')+
    `<div class=alat><button type=button class=btn2 data-act=as>+ Subbab</button>${ed.mode==='baru'&&ed.babs.length>1?'<button type=button class="btn2 bahaya" data-act=xb>Hapus BAB ini</button>':''}</div>
    <label style="display:block"><small>Keterangan BAB (berlaku untuk semua subbab BAB ini)</small><input data-f=ket value="${esc(b.ket)}" style="width:100%"></label></div>`).join('')+
   `<div class=alat>${ed.mode==='baru'?'<button type=button class=btn2 id=m_ab>+ Tambah BAB</button>':''}<span class=sp></span><button type=button class=btn id=m_sv>Simpan semua BAB dan subbab</button><button type=button class=btn2 id=m_cn>Batal</button></div>`;
  f.scrollIntoView({block:'nearest'})};
 const sync=()=>{ed.mapel=Q('m_m').value;ed.tingkat=Q('m_k').value;ed.sem=Q('m_s').value;
  Q('eb').querySelectorAll('[data-b]').forEach(bx=>{const b=ed.babs[+bx.dataset.b],g=n=>bx.querySelector(`[data-f="${n}"]`).value;
   b.no=g('no');b.nama=g('nama');b.ket=g('ket');
   bx.querySelectorAll('[data-s]').forEach(sx=>{const s=b.subs[+sx.dataset.s];s.nama=sx.querySelector('[data-f=sn]').value;s.tautan=sx.querySelector('[data-f=st]').value})})};
 const fromBab=id=>{const L=M.filter(x=>x.babId===id).sort(bySub),f=L[0];
  return{mode:'ubah',mapel:f.mapel,tingkat:f.tingkat,sem:f.semester||semNow(),hapus:[],
   babs:[{id,no:f.babNo,nama:f.babNama,ket:f.ket||'',subs:L.map(x=>({id:x.id,nama:x.subNama,tautan:x.tautan||''}))}]}};
 const simpan=async()=>{const adds=[],ups=[];
  for(const b of ed.babs){const nm=b.nama.trim();
   if(!nm||!+b.no){toast('Isi nomor dan nama BAB.',false);return}
   if(b.subs.some(s=>s.id&&!s.nama.trim())){toast('Nama subbab tidak boleh kosong; pakai tombol hapus.',false);return}
   const subs=b.subs.filter(s=>s.nama.trim());
   if(!subs.length){toast('Isi minimal satu subbab pada '+nm,false);return}
   const k=subs.map(s=>s.nama.trim().toLowerCase());
   if(new Set(k).size<k.length){toast('Ada subbab kembar pada '+nm,false);return}
   if(ed.mode==='baru'&&M.some(x=>x.mapel===ed.mapel&&x.tingkat===ed.tingkat&&x.semester===ed.sem&&(x.babNama.trim().toLowerCase()===nm.toLowerCase()||+x.babNo===+b.no))){
    toast(`BAB ${b.no}/${nm} sudah ada pada mapel, tingkat, dan semester ini. Gunakan "Ubah BAB".`,false);return}
   const babId=b.id||uid();
   subs.forEach((s,j)=>{const d={mapel:ed.mapel,tingkat:ed.tingkat,semester:ed.sem,babId,babNo:+b.no,bab:+b.no,babNama:nm,subNama:s.nama.trim(),judul:s.nama.trim(),tautan:s.tautan.trim(),ket:b.ket.trim(),urut:j+1};
    s.id?ups.push([s.id,d]):adds.push(d)})}
  try{const bt=fs.batch();
   ed.hapus.forEach(id=>bt.delete(fs.collection('materi').doc(id)));
   ups.forEach(([id,d])=>{bt.update(fs.collection('materi').doc(id),d);
    // TP terkait ikut membawa data terbaru (bab/subbab/mapel/tingkat)
    T.filter(t=>t.materiId===id).forEach(t=>bt.update(fs.collection('tp').doc(t.id),{bab:d.babNo,babNo:d.babNo,babNama:d.babNama,subNama:d.subNama,mapel:d.mapel,tingkat:d.tingkat,semester:d.semester}))});
   adds.forEach(d=>bt.set(fs.collection('materi').doc(),{...d,...dasarGuruBebas(),dibuat:Date.now()}));
   await bt.commit();const mp=ed.mapel,tk=ed.tingkat;
   toast(`Materi tersimpan (${ups.length+adds.length} subbab)`);Q('eb').style.display='none';ed=null;
   Q('fm').value=mp;isiTk();Q('ft').value=tk;muat()}catch(x){toast('Gagal menyimpan: '+x.message,false)}};
 Q('eb').onchange=ev=>{if(ev.target.id!=='m_m')return;sync();const ts=mt[ed.mapel]||[];if(!ts.includes(ed.tingkat))ed.tingkat=ts[0]||'';draw()};
 Q('eb').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.id==='m_cn'){Q('eb').style.display='none';ed=null;return}
  sync();
  if(b.id==='m_sv'){simpan();return}
  if(b.id==='m_ab'){ed.babs.push(nb(nextNo()));draw();return}
  const bx=b.closest('[data-b]');if(!bx)return;const bi=+bx.dataset.b,bb=ed.babs[bi];
  if(b.dataset.act==='as')bb.subs.push(blank());
  if(b.dataset.act==='xs'){const j=+b.closest('[data-s]').dataset.s,s=bb.subs[j];
   if(s.id){const n=pakai(s.id);if(n)return toast(`Subbab ini dipakai di ${n} TP/jurnal, tidak bisa dihapus.`,false);ed.hapus.push(s.id)}
   bb.subs.splice(j,1);if(!bb.subs.length)bb.subs.push(blank())}
  if(b.dataset.act==='xb')ed.babs.splice(bi,1);
  draw()};
 Q('tb').onclick=()=>{ed={mode:'baru',mapel:Q('fm').value,tingkat:Q('ft').value,sem:Q('fs').value||semNow(),babs:[],hapus:[]};ed.babs.push(nb(nextNo()));draw()};
 Q('hasil').onclick=async e=>{const be=e.target.dataset.e,d=e.target.dataset.d;
  if(be){ed=fromBab(be);draw()}
  if(d){const n=pakai(d);if(n)return toast(`Subbab ini dipakai di ${n} TP/jurnal, tidak bisa dihapus.`,false);
   if(await dialogApp('Hapus subbab ini?'))try{await DB.remove('materi',d);toast('Dihapus');muat()}catch(x){toast(x.message,false)}}};
 Q('ex').onclick=()=>exportCSV('materi',['Mapel','Tingkat','Semester','BAB','Subbab','Tautan','Keterangan'],rows().map(x=>[x.mapel,x.tingkat,x.semester||'',babLabel(x),x.subNama,x.tautan||'',x.ket||'']));
 muat()},

/* =====================================================
   TUJUAN PEMBELAJARAN: banyak TP per subbab, kode otomatis
   TP terkunci; klik "Edit" untuk mengubah, "Simpan semua TP" menyimpan lalu terkunci lagi.
===================================================== */
async tujuan(){
 const mt=mapelTingkat(),MP=Object.keys(mt).sort();let M=[],T=[],E=[],baru=[],editTP=false,ubah={};
 const st={mapel:MP[0]||'',tingkat:'',sem:semNow(),bab:'',sub:''};
 Q('main').innerHTML=`<h1>Tujuan Pembelajaran</h1><div class=alat><span class=sp></span><button class=btn2 id=ex>Ekspor Excel</button></div><div class=card><div id=cs></div></div><div class=card id=tp style="margin-top:14px">Memuat...</div><div id=lg style="margin-top:14px"></div>`;
 if(!MP.length){Q('tp').textContent='Belum ada penugasan mengajar.';return}
 const pre=()=>`TP-${st.tingkat}-${kodeSem(st.sem)}-`,kd=n=>pre()+String(n).padStart(3,'0');
 const maxNo=L=>Math.max(0,...L.filter(x=>x.mapel===st.mapel&&String(x.kode||'').startsWith(pre())).map(x=>+(String(x.kode).match(/(\d+)\s*$/)||[0,0])[1]));
 const cur=()=>T.filter(x=>x.materiId===st.sub).sort((a,b)=>num(a.kode,b.kode));
 const sync=()=>{Q('tp').querySelectorAll('[data-n]').forEach(t=>{baru[+t.dataset.n]=t.value});Q('tp').querySelectorAll('[data-t]').forEach(t=>{ubah[t.dataset.t]=t.value})};
 const c=cascade(Q('cs'),()=>M,st,()=>{baru=[];ubah={};editTP=false;drawTP()});
 const drawTP=()=>{
  if(!st.sub){Q('tp').innerHTML='<b>Belum ada subbab.</b> Isi BAB dan subbab dahulu di menu <a href="materi.html">Materi</a>; tujuan pembelajaran mengambil subbab dari sana.';return}
  const m=M.find(x=>x.id===st.sub),ex=cur(),n0=maxNo(T);if(!ex.length&&!baru.length)baru=[''];
  const aktif=editTP||!ex.length;
  Q('tp').innerHTML=`<h3>Daftar Tujuan Pembelajaran — ${esc(m.subNama)}</h3>`+
   ex.map((t,i)=>`<div class=jrow style="grid-template-columns:1fr 90px;margin-top:10px"><label><small>TP ${i+1} · ${esc(t.kode||'-')}</small><textarea rows=2 style="width:100%${aktif?'':';opacity:.75'}" data-t="${t.id}"${aktif?'':' readonly'}>${esc(ubah[t.id]??(t.tujuan||''))}</textarea></label>${aktif?`<button type=button class="btn2 bahaya" data-d="${t.id}">Hapus</button>`:'<span></span>'}</div>`).join('')+
   baru.map((x,i)=>`<div class=jrow style="grid-template-columns:1fr 90px;margin-top:10px"><label><small>TP ${ex.length+i+1} · ${esc(kd(n0+i+1))} (kode otomatis)</small><textarea rows=2 style="width:100%" data-n="${i}" placeholder="Peserta didik mampu ...">${esc(x)}</textarea></label><button type=button class=btn2 data-x="${i}">Hapus baris</button></div>`).join('')+
   `<div class=alat style="margin-top:12px"><button type=button class=btn2 id=ta>+ Tambah TP</button><button type=button class=btn id=ts>${aktif?'Simpan semua TP':'Edit'}</button>${aktif&&ex.length?'<button type=button class=btn2 id=tc>Batal</button>':''}</div>`};
 const drawLg=()=>{const L=T.filter(x=>!x.materiId&&x.mapel===st.mapel);
  Q('lg').innerHTML=L.length?`<div class=card><h3>TP lama (belum dikaitkan ke subbab)</h3><small>Pilih subbab di atas, lalu klik "Kaitkan".</small>${tabel(['Kode','Tujuan',''],L.map(t=>`<tr><td>${esc(t.kode||'-')}</td><td style="white-space:normal">${esc(t.tujuan||'')}</td><td><button class=btn2 data-k="${t.id}">Kaitkan ke subbab terpilih</button> <button class="btn2 bahaya" data-d="${t.id}">Hapus</button></td></tr>`))}</div>`:''};
 const ld=async()=>{[M,T,E]=await Promise.all([DB.list('materi'),DB.list('tp'),DB.list('evaluasi').catch(()=>[])]);M=M.map(norm);c.draw();drawTP();drawLg()};
 const simpan=async()=>{sync();const ups=[];
  for(const t of cur()){const x=Q('tp').querySelector(`[data-t="${t.id}"]`).value.trim();
   if(!x)return toast('TP '+(t.kode||'')+' tidak boleh kosong; gunakan Hapus.',false);
   if(x!==(t.tujuan||''))ups.push([t,x])}
  const nw=baru.map(x=>x.trim()).filter(Boolean);
  if(!ups.length&&!nw.length){editTP=false;baru=[];ubah={};drawTP();return toast('Tidak ada perubahan.')}
  try{const b=fs.batch(),m=M.find(x=>x.id===st.sub),n=maxNo(await DB.list('tp'));
   ups.forEach(([t,x])=>b.update(fs.collection('tp').doc(t.id),{tujuan:x}));
   nw.forEach((x,i)=>b.set(fs.collection('tp').doc(),{mapel:st.mapel,tingkat:st.tingkat,semester:st.sem,bab:+m.babNo||0,babNo:m.babNo,babNama:m.babNama,materiId:st.sub,subNama:m.subNama,kode:kd(n+i+1),tujuan:x,urut:n+i+1,status:'Belum',...dasarGuruBebas(),dibuat:Date.now()}));
   await b.commit();baru=[];ubah={};editTP=false;toast('Tujuan pembelajaran tersimpan');ld()}catch(x){toast('Gagal menyimpan: '+x.message,false)}};
 const hapus=async id=>{const t=T.find(x=>x.id===id);
  if(E.some(x=>x.tpId===id))return toast('TP ini sudah dipakai di Evaluasi, tidak bisa dihapus.',false);
  if(await dialogApp('Hapus tujuan pembelajaran ini?'))try{await DB.remove('tp',id);delete ubah[id];toast('Dihapus');ld()}catch(x){toast(x.message,false)}};
 Q('tp').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='ts'){if(editTP||!cur().length)return simpan();sync();editTP=true;drawTP();return}
  sync();
  if(b.id==='tc'){editTP=false;baru=[];ubah={};drawTP()}
  else if(b.id==='ta'){editTP=true;baru.push('');drawTP()}
  else if(b.dataset.x){baru.splice(+b.dataset.x,1);drawTP()}
  else if(b.dataset.d)hapus(b.dataset.d)};
 Q('lg').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.d)return hapus(b.dataset.d);
  if(!b.dataset.k)return;if(!st.sub)return toast('Pilih subbab dulu.',false);
  const t=T.find(x=>x.id===b.dataset.k),m=M.find(x=>x.id===st.sub);
  try{await DB.update('tp',t.id,{materiId:st.sub,mapel:st.mapel,tingkat:st.tingkat,semester:st.sem,bab:+m.babNo||0,babNo:m.babNo,babNama:m.babNama,subNama:m.subNama,kode:t.kode||kd(maxNo(T)+1)});toast('Dikaitkan');ld()}catch(x){toast(x.message,false)}};
 Q('ex').onclick=()=>exportCSV('tujuan-pembelajaran',['Kode','Mapel','Tingkat','Semester','BAB','Subbab','Tujuan'],T.filter(t=>t.mapel===st.mapel).sort((a,b)=>num(a.kode,b.kode)).map(t=>{const m=M.find(x=>x.id===t.materiId);return[t.kode||'',t.mapel,t.tingkat||'',t.semester||'',m?babLabel(m):'',m?m.subNama:(t.subNama||''),t.tujuan||'']}));
 ld()},

/* =====================================================
   EVALUASI KETERCAPAIAN TP (menu baru, mengikuti file Admin)
   KKTP mengikuti menu Mata Pelajaran untuk mapel + tingkat yang dipilih.
===================================================== */
async evaluasi(){
 const mt=mapelTingkat(),MP=Object.keys(mt).sort(),STS=['Belum dinilai','Tercapai','Belum tercapai'],TL=['-','Remedial','Pengayaan'];
 let M=[],T=[],E=[];const st={mapel:MP[0]||'',tingkat:'',sem:semNow(),bab:'',sub:''};
 Q('main').innerHTML=`<h1>Evaluasi Ketercapaian TP</h1><div class=alat><span class=sp></span><button class=btn2 id=ex>Ekspor Excel</button><button class=btn id=sv>Simpan evaluasi</button></div><div class=card><div id=cs></div></div><div class=card id=hasil style="margin-top:14px">Memuat...</div>`;
 if(!MP.length){Q('hasil').textContent='Belum ada penugasan mengajar.';return}
 const mi=await infoMapel(),kk=()=>cfg(mi,st.mapel,st.tingkat).kktp;
 const scope=()=>T.filter(t=>{const m=M.find(x=>x.id===t.materiId);return m&&m.babId===st.bab&&m.mapel===st.mapel&&m.tingkat===st.tingkat&&(!m.semester||m.semester===st.sem)&&(!st.sub||m.id===st.sub)}).sort((a,b)=>num(a.kode,b.kode));
 const draw=()=>{const L=scope();
  Q('hasil').innerHTML=`<small>Nilai ≥ KKTP (${esc(kk())}) otomatis diberi status Tercapai; di bawahnya Belum tercapai + Remedial. Anda tetap bisa mengubahnya.</small>`+
   tabel(['Kode TP','Tujuan Pembelajaran','Nilai','Status','Tindak lanjut'],L.map(t=>{const ev=E.find(x=>x.tpId===t.id)||{},m=M.find(x=>x.id===t.materiId);
    return`<tr><td>${esc(t.kode||'-')}</td><td style="white-space:normal">${esc(t.tujuan||'')}${st.sub?'':`<br><small>${esc(m.subNama)}</small>`}</td>
    <td><input type=number step=any data-w=n data-tp="${t.id}" value="${esc(ev.nilai??'')}" style="width:90px"></td>
    <td><select data-w=s data-tp="${t.id}">${opt(STS,ev.status||STS[0])}</select></td>
    <td><select data-w=a data-tp="${t.id}">${opt(TL,ev.tindak||TL[0])}</select></td></tr>`}))||'';
  if(!L.length)Q('hasil').innerHTML+='<p>Belum ada TP pada pilihan ini. Isi dulu di menu Tujuan Pembelajaran.</p>'};
 const c=cascade(Q('cs'),()=>M,st,draw,{all:1});
 const ld=async()=>{[M,T,E]=await Promise.all([DB.list('materi'),DB.list('tp'),DB.list('evaluasi').catch(()=>[])]);M=M.map(norm);c.draw();draw()};
 const q1=(w,id)=>Q('hasil').querySelector(`[data-w="${w}"][data-tp="${id}"]`);
 Q('hasil').oninput=ev=>{const t=ev.target;if(t.dataset.w!=='n'||t.value==='')return;
  const ok=+t.value>=kk(),a=q1('a',t.dataset.tp);q1('s',t.dataset.tp).value=ok?'Tercapai':'Belum tercapai';
  if(a.value!=='Pengayaan'||!ok)a.value=ok?'-':'Remedial'};
 Q('sv').onclick=async()=>{let n=0;
  try{const b=fs.batch();
   Q('hasil').querySelectorAll('[data-w=s]').forEach(s=>{const id=s.dataset.tp,t=T.find(x=>x.id===id),m=M.find(x=>x.id===t.materiId),nv=q1('n',id).value.trim(),a=q1('a',id).value,old=E.find(x=>x.tpId===id);
    if(!old&&s.value===STS[0]&&nv===''&&a==='-')return;
    if(old&&String(old.nilai??'')===nv&&old.status===s.value&&old.tindak===a)return;
    b.set(fs.collection('evaluasi').doc(id),{tpId:id,kode:t.kode||'',materiId:t.materiId,mapel:m.mapel,tingkat:m.tingkat,semester:m.semester||st.sem,nilai:nv===''?'':+nv,status:s.value,tindak:a,tanggal:hariIni(),...dasarGuru()},{merge:true});
    b.update(fs.collection('tp').doc(id),{status:s.value==='Tercapai'?'Tercapai':'Belum'});n++});
   if(!n)return toast('Tidak ada perubahan.');
   await b.commit();toast(`Evaluasi tersimpan (${n} TP)`);ld()}catch(x){toast('Gagal menyimpan: '+x.message,false)}};
 Q('ex').onclick=()=>exportCSV('evaluasi-tp',['Kode TP','Tujuan','Nilai','Status','Tindak lanjut'],scope().map(t=>{const ev=E.find(x=>x.tpId===t.id)||{};return[t.kode||'',t.tujuan||'',ev.nilai??'',ev.status||STS[0],ev.tindak||'-']}));
 ld()},

/* =====================================================
   JURNAL: dua jenis dalam satu halaman
   - Jurnal Guru Mengajar : format tabel resmi (Hari/Tgl, Kelas, Jam, Materi Pokok, TP, Kegiatan, Penilaian, H/S/I/A)
       Semua jam pelajaran (reguler + kokurikuler) masuk tabel setelah jadwalnya dimulai; status Terisi / Belum terisi.
       Otomatis: kelas/mapel/jam <- Jadwal, materi pokok & TP <- Materi/TP subbab terpilih,
                 kehadiran <- Presensi, kegiatan <- dibuat dari nama subbab (bisa diedit).
       Formulir: Kegiatan, Formatif, dan Sumatif memakai dropdown.
   - Jurnal Kelas         : tanggal, kelas, mapel, jam, materi, kegiatan, kendala, tindak lanjut (tampil di Monitoring Jurnal admin)
       Hanya mapel reguler (kokurikuler tidak memerlukan jurnal kelas). Status Terisi / Belum terisi.
   - Klik kartu "Jadwal mengajar hari ini": reguler -> disimpan sebagai Jurnal Guru Mengajar + Jurnal Kelas;
                                            kokurikuler -> hanya Jurnal Guru Mengajar.
===================================================== */
async jurnal(){
 const FORMATIF=['Unjuk kerja','Tugas rumah','Kuis','Diskusi','Tanya jawab','Observasi','Praktik','Penugasan'],
  SUMATIF=['Ulangan Harian','Tes Tertulis','Tes Praktik','Proyek','Penilaian Akhir BAB'],
  KEG=[s=>`Peserta didik mengamati contoh pada materi ${s}, berdiskusi, dan menyelesaikan latihan penerapannya.`,
   s=>`Peserta didik mengerjakan latihan soal materi ${s} dan mempresentasikan strategi penyelesaiannya.`,
   s=>`Guru mengulas kembali materi ${s}; peserta didik berdiskusi dalam kelompok dan menyelesaikan soal pemecahan masalah.`,
   s=>`Peserta didik berlatih secara mandiri pada materi ${s}, kemudian bersama guru membahas kesalahan yang sering muncul.`,
   s=>`Peserta didik menyelesaikan soal kontekstual terkait materi ${s} dan menyimpulkan hasilnya secara bersama-sama.`,
   s=>`Peserta didik melakukan tanya jawab dan kuis singkat tentang materi ${s}, lalu merefleksikan pemahamannya.`],
  KEG_NAMA=['Pengamatan dan diskusi','Latihan soal dan presentasi','Ulasan dan pemecahan masalah','Latihan mandiri dan pembahasan','Soal kontekstual dan simpulan','Tanya jawab dan kuis'];
 let tab='mengajar',J=[],M=[],T=[],JD=[],P=[],KD=()=>null,kf='',q='',SK={};   // KD = pemeriksa libur dari cekHari()
 const KL=[...ME.kelas].sort(urutKelas);
 /* Mapel Kokurikuler (mis. "Kokurikuler Bahasa Indonesia") hanya memerlukan jurnal mengajar, bukan jurnal kelas */
 const kok=m=>/^\s*kokurikuler/i.test(String(m||''));
 Q('main').innerHTML=`<h1>Jurnal</h1>
  <div class=card id=hr style="margin-bottom:14px"><small>Memuat jadwal...</small></div>
  <div class=tab><button data-t=mengajar class=on>Jurnal Guru Mengajar</button><button data-t=kelas>Jurnal Kelas</button></div>
  <div class=alat><label>Kelas<select id=fk><option value="">Semua</option>${opt(KL)}</select></label><input id=q placeholder="Cari..."><span class=sp></span><button class=btn id=tb>Tambah jurnal</button><button class=btn2 id=xl>Unduh Excel</button><button class=btn2 id=wd>Unduh Word</button><button class=btn2 id=pd>Unduh PDF</button><button class=btn2 id=pc>Cetak</button></div>
  <div class=card id=fm style="display:none;margin-top:14px"></div><div class=card id=hasil style="margin-top:14px">Memuat...</div>`;
 if(!KL.length){Q('hasil').textContent='Belum ada penugasan mengajar.';Q('hr').style.display='none';return}

 /* H/S/I/A dari Presensi: tanggal + kelas + mapel */
 /* Dua format presensi dibaca bersama:
    - BARU: satu dokumen per tanggal + pertemuan, berisi rows:[{k,nis,nama,status}] (id "tanggal_pid")
            presensi kokurikuler: mapel = mapel asli, mapelJadwal = "Kokurikuler <mapel>"
    - LAMA: satu dokumen per siswa (field status)
    Bila ada >1 pertemuan pada tanggal/kelas/mapel yang sama, dipilih yang jam mulainya sama dengan jam jadwal. */
 const pBaru=x=>Array.isArray(x.rows);
 const jamMulai=j=>{const s=(String(j||'').match(/\d{1,2}\s*[.:]\s*\d{2}/)||[''])[0].replace(/\s/g,'').replace(':','.');return s.replace(/^0/,'')};
 const hitung=(t,k,m,jam)=>{
  const baru=P.filter(x=>pBaru(x)&&x.tanggal===t&&x.kelas===k&&(x.mapelJadwal||x.mapel)===m);
  if(baru.length){let d=baru[0];
   if(baru.length>1&&jam){const jm=jamMulai(jam),f=baru.find(x=>jamMulai(x.mulai)===jm);if(f)d=f}
   const c=s=>d.rows.filter(r=>r.status===s).length;return{H:c('Hadir'),S:c('Sakit'),I:c('Izin'),A:c('Alpa')}}
  const a=P.filter(x=>!pBaru(x)&&x.tanggal===t&&x.kelas===k&&(!x.mapel||x.mapel===m));
  if(!a.length)return null;const c=s=>a.filter(x=>x.status===s).length;return{H:c('Hadir'),S:c('Sakit'),I:c('Izin'),A:c('Alpa')}};
 const info=r=>{const m=M.find(x=>x.id===r.materiId);let tp=m?tpDari(T,m.id):[];if(!tp.length&&r.tujuan)tp=String(r.tujuan).split('\n').filter(Boolean);
  const c=hitung(r.tanggal,r.kelas,r.mapel,r.jam)||(r.hadir&&typeof r.hadir==='object'?r.hadir:null)||{H:'–',S:'–',I:'–',A:'–'};
  const fo=(r.formatif||[]).join(', ')||((!r.formatif&&!r.sumatif&&r.penilaian)?r.penilaian:'');
  const su=(r.sumatif||[]).map(x=>x==='Ulangan Harian'&&m&&m.babNo!==''?`${x} BAB ${m.babNo}`:x).join(', ');
  return{m,tp,c,pok:m?babPokok(m):(r.materi||''),pn:[fo,su].filter(Boolean).join(', ')}};
 const tampil=()=>J.filter(j=>(j.jenis||'kelas')==tab&&(!kf||j.kelas==kf)&&(JSON.stringify(j)+info(j).pok).toLowerCase().includes(q)).sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal))||String(b.jam||'').localeCompare(String(a.jam||'')));
 const kop=L=>{const r=(l,x)=>`<tr><td style="border:0;padding:1px 0;font-weight:bold;white-space:nowrap">${l}</td><td style="border:0;padding:1px 10px 1px 14px">:</td><td style="border:0;padding:1px 0">${x}</td></tr>`,
   mp=[...new Set(L.map(j=>j.mapel).filter(Boolean))].join(', ')||'-';
  return`<h3 style="text-align:center;margin:0 0 14px">JURNAL MENGAJAR GURU</h3><table style="border:0;border-collapse:collapse;margin-bottom:12px;font-size:13px">`+r('Nama Guru',esc(ME.nama||'-'))+r('Mata Pelajaran',esc(mp))+r('Semester',esc(semNow()))+r('Tahun Pelajaran',esc(TA()||'-'))+'</table>'};
 const ttd=()=>{const s='border:0;padding:0;text-align:left;vertical-align:top',
   blok=(atas,jabatan,nama,nip)=>`${atas}<br>${jabatan}<br><br><br><br><b><u>${esc(nama||'..............................')}</u></b><br>NIP. ${esc(nip)}`;
  return`<table style="width:100%;border:0;border-collapse:collapse;margin-top:28px;font-size:13px"><tr>
   <td style="${s};width:8%"></td>
   <td style="${s};width:62%">${blok('Mengetahui,','Kepala Sekolah',SK.kepala,SK.nipKepala||'..............')}</td>
   <td style="${s};width:30%">${blok(tglPanjang(hariIni()),'Guru Mata Pelajaran',ME.nama,ME.nip||'-')}</td></tr></table>`};

 /* Jam pelajaran di jadwal 30 hari terakhir (logika sama dengan Monitoring Jurnal admin: assets/js/jurnal-jadwal.js;
    jam libur Kalender Akademik tidak dihitung). Reguler + kokurikuler; penyaringan per jenis dilakukan di barisJurnal. */
 const tugasJadwal=()=>{const m=new Date(hariIni()+'T00:00:00');m.setDate(m.getDate()-30);
  return JurnalJadwal.cocokkan(JurnalJadwal.susun(JD,KD,JurnalJadwal.iso(m),hariIni()),J,tab)};
 const cocok=(z,x)=>z.tanggal===x.tanggal&&z.kelas===x.kelas&&z.mapel===x.mapel&&(!z.jam||!x.jam||z.jam===x.jam);
 /* Satu baris per jam pelajaran yang SUDAH DIMULAI + jurnal di luar jadwal. r = jurnal bila sudah diisi (Terisi), null bila belum. */
 const barisJurnal=jenis=>{
  const kls=jenis==='kelas',base=tugasJadwal().filter(t=>(!kls||!kok(t.mapel))&&sudahMulai(t.tanggal,t.jam)).map(t=>({tanggal:t.tanggal,kelas:t.kelas,mapel:t.mapel,jam:t.jam||'',r:null})),pakai=new Set();
  const jj=J.filter(r=>(r.jenis||'kelas')===jenis);
  base.forEach(x=>{const r=jj.find(z=>!pakai.has(z.id)&&cocok(z,x));if(r){x.r=r;pakai.add(r.id)}});
  jj.filter(r=>!pakai.has(r.id)&&(!kls||!kok(r.mapel))).forEach(r=>base.push({tanggal:r.tanggal,kelas:r.kelas,mapel:r.mapel,jam:r.jam||'',r}));
  return base.filter(x=>(!kf||x.kelas===kf)&&(!q||JSON.stringify([x.tanggal,x.kelas,x.mapel,x.jam,x.r?[x.r.kegiatan,x.r.materi]:'']).toLowerCase().includes(q)))};
 const urutJam=(a,b)=>String(a.jam).localeCompare(String(b.jam),'id',{numeric:true});

 const gam=()=>{
  if(tab=='kelas'){const R=barisJurnal('kelas').sort((a,b)=>b.tanggal.localeCompare(a.tanggal)||urutJam(a,b)),isi=R.filter(x=>x.r).length,blm=R.length-isi;
   Q('hasil').innerHTML=`<style>.jk th,.jk td{padding:8px 10px;vertical-align:top;text-align:left}.jk thead th{text-transform:uppercase;font-size:11px;letter-spacing:.3px}.jk th.c,.jk td.c{text-align:center}.jk-ok{color:#15803d;background:rgba(21,128,61,.12)}.jk-no{color:#dc2626;background:rgba(220,38,38,.12)}</style>
    <h3 style="margin:0 0 6px">Pengisian Jurnal Kelas</h3><p style="margin:0 0 10px"><small>${R.length} jam pelajaran · Terisi ${isi} · Belum terisi ${blm} · mapel kokurikuler tidak memerlukan jurnal kelas</small></p>
    <div style="overflow-x:auto"><table class=jk style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th rowspan=2>Hari/Tgl</th><th rowspan=2>Jam</th><th rowspan=2>Kelas</th><th rowspan=2>Guru</th><th rowspan=2>Mapel</th><th rowspan=2>Kegiatan Pembelajaran</th><th colspan=4 class=c>Presensi Siswa</th><th rowspan=2 class=c>Status</th><th rowspan=2>Aksi</th></tr><tr><th class=c>H</th><th class=c>I</th><th class=c>S</th><th class=c>A</th></tr></thead><tbody>`+
    (R.length?R.map(x=>{const r=x.r,c=r?(hitung(x.tanggal,x.kelas,x.mapel,x.jam)||(r.hadir&&typeof r.hadir==='object'?r.hadir:null)):null,v=k=>c?esc(c[k]??'–'):'';
     return`<tr><td style="white-space:nowrap">${esc(tglID(x.tanggal,1))}</td><td style="white-space:nowrap">${esc(jamTampil(x.jam)||'-')}</td><td>${esc(x.kelas)}</td><td>${esc(ME.nama||'-')}</td><td>${esc(x.mapel)}</td><td style="white-space:normal;min-width:200px">${r?esc(r.kegiatan||'—'):''}</td>
     <td class=c>${v('H')}</td><td class=c>${v('I')}</td><td class=c>${v('S')}</td><td class=c>${v('A')}</td>
     <td class="c ${r?'jk-ok':'jk-no'}" style="white-space:nowrap">${r?'Terisi':'Belum terisi'}</td>
     <td style="white-space:nowrap">${r?`<button class=btn2 data-e="${r.id}">Ubah</button> <button class="btn2 bahaya" data-d="${r.id}">Hapus</button>`:`<button class=btn2 data-bi=1 data-t="${esc(x.tanggal)}" data-k="${esc(x.kelas)}" data-m="${esc(x.mapel)}" data-j="${esc(x.jam)}">Isi jurnal</button>`}</td></tr>`}).join(''):'<tr><td colspan=12 style="text-align:center;padding:16px">Belum ada jam pelajaran yang dimulai pada 30 hari terakhir.</td></tr>')+
    '</tbody></table></div>';return}
  const R=barisJurnal('mengajar').sort((a,b)=>a.tanggal.localeCompare(b.tanggal)||urutJam(a,b)),isi=R.filter(x=>x.r).length,blm=R.length-isi;let no=0;
  Q('hasil').innerHTML=`<style>.jn th,.jn td{border:1px solid var(--line,#ccc);padding:6px 8px;vertical-align:top}.jn th{text-align:center}.jk-ok{color:#15803d;background:rgba(21,128,61,.12)}.jk-no{color:#dc2626;background:rgba(220,38,38,.12)}@media print{@page{size:legal landscape}.jn-x,.jn-blm,#cp,#fm,#hr,.alat,.tab,h1{display:none!important}}</style>${kop(R)}<p class=jn-x><small>${R.length} jam pelajaran · Terisi ${isi} · Belum terisi ${blm} · mencakup mapel reguler dan kokurikuler</small></p><div style="overflow-x:auto"><table class=jn style="width:100%;border-collapse:collapse;font-size:13px"><thead>
   <tr><th rowspan=2>No.</th><th rowspan=2>Hari, Tanggal</th><th rowspan=2>Kelas</th><th rowspan=2>Jam ke-</th><th rowspan=2>Mapel</th><th rowspan=2>Materi Pokok</th><th rowspan=2>Tujuan Pembelajaran</th><th rowspan=2>Kegiatan Pembelajaran</th><th rowspan=2>Penilaian Pembelajaran</th><th colspan=4>Kehadiran Peserta Didik</th><th rowspan=2 class=jn-x>Status</th><th rowspan=2 class=jn-x>Aksi</th></tr><tr><th>H</th><th>S</th><th>I</th><th>A</th></tr></thead><tbody>`+
   (R.length?R.map(x=>{const r=x.r;
    if(!r)return`<tr class=jn-blm><td style="text-align:center">–</td><td>${esc(tglID(x.tanggal,1))}</td><td style="text-align:center">${esc(x.kelas)}</td><td>${esc(jamTampil(x.jam)||'-')}</td><td>${esc(x.mapel)}</td><td>—</td><td>—</td><td>—</td><td>—</td><td style="text-align:center">–</td><td style="text-align:center">–</td><td style="text-align:center">–</td><td style="text-align:center">–</td>
    <td class="jn-x jk-no" style="text-align:center;white-space:nowrap">Belum terisi</td><td class=jn-x><button class=btn2 data-bi=1 data-t="${esc(x.tanggal)}" data-k="${esc(x.kelas)}" data-m="${esc(x.mapel)}" data-j="${esc(x.jam)}">Isi jurnal</button></td></tr>`;
    const f=info(r);no++;
    return`<tr><td style="text-align:center">${no}</td><td>${esc(tglID(r.tanggal,1))}</td><td style="text-align:center">${esc(r.kelas)}</td><td>${esc(jamTampil(r.jam))}</td><td>${esc(r.mapel)}</td><td>${esc(f.pok||'—')}</td>
    <td>${f.tp.length>1?`<ol style="margin:0;padding-left:18px">${f.tp.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:esc(f.tp[0]||'—')}</td><td>${esc(r.kegiatan||'—')}</td><td>${esc(f.pn||'—')}</td>
    <td style="text-align:center">${esc(f.c.H)}</td><td style="text-align:center">${esc(f.c.S)}</td><td style="text-align:center">${esc(f.c.I)}</td><td style="text-align:center">${esc(f.c.A)}</td>
    <td class="jn-x jk-ok" style="text-align:center;white-space:nowrap">Terisi</td><td class=jn-x><button class=btn2 data-e="${r.id}">Ubah</button> <button class="btn2 bahaya" data-d="${r.id}">Hapus</button></td></tr>`}).join(''):'<tr><td colspan=15 style="text-align:center;padding:16px">Belum ada jam pelajaran yang dimulai pada 30 hari terakhir.</td></tr>')+
   '</tbody></table></div><p><small>H = Hadir, S = Sakit, I = Izin, A = Alpa (dihitung dari Presensi).</small></p>'+ttd()};

 /* Jadwal mengajar (paling atas), dibagi dua: kiri = HARI INI, kanan = BESOK (hari sekolah berikutnya).
   Hari ini : belum mulai -> nonaktif; sudah mulai -> bisa diklik. Kartu HILANG bila jurnalnya lengkap
              (reguler: Jurnal Guru Mengajar DAN Jurnal Kelas terisi; kokurikuler: Jurnal Guru Mengajar terisi).
              Reguler yang baru terisi salah satunya tetap tampil dengan keterangan yang belum diisi.
   Besok    : hanya tampil, belum bisa diklik. */
 const kotakHariIni=()=>{const t=hariIni(),now=sekarangMnt(),ck=cekHari(t);
  const geser=(tg,n)=>{const d=new Date(tg+'T00:00:00');d.setDate(d.getDate()+n);return[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  let tb=geser(t,1);const besok=tb;for(let i=0;i<400&&!cekHari(tb).efektif;i++)tb=geser(tb,1);   // hari efektif berikutnya menurut kalender
  const ada=(jn,s)=>J.some(r=>(r.jenis||'kelas')===jn&&r.tanggal===t&&r.kelas===s.kelas&&r.mapel===s.mapel&&(!r.jam||!s.jamRaw||r.jam===s.jamRaw));
  const lencana=(teks,jenis)=>{const w={no:['rgba(220,38,38,.12)','#dc2626'],blm:['rgba(120,120,120,.18)','inherit']}[jenis];
   return`<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75em;font-weight:600;background:${w[0]};color:${w[1]}">● ${teks}</span>`};
  const gaya='display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:12px 16px;min-width:210px;text-align:left;';
  // kartu hari ini
  const kartuIni=s=>{const k=kok(s.mapel),mulai=s.mnMulai==null||s.mnMulai<=now,mG=ada('mengajar',s),mK=k||ada('kelas',s),
    kurang=[mG?'':'Jurnal Guru Mengajar',mK?'':'Jurnal Kelas'].filter(Boolean);
   return`<button type=button class=btn2 ${mulai?'':'disabled aria-disabled=true title="Belum waktunya mengisi jurnal"'} data-cj=1 data-k="${esc(s.kelas)}" data-m="${esc(s.mapel)}" data-j="${esc(s.jamRaw)}" style="${gaya}${mulai?'':'opacity:.6;cursor:not-allowed;'}">
    ${mulai?lencana('Belum diisi','no'):lencana('Belum mulai','blm')}<strong>${esc(s.mulai||'?')}–${esc(s.selesai||'?')}</strong><span>Kelas ${esc(s.kelas)}</span><span>${esc(s.mapel)}</span>
    <small>${k?'Kokurikuler · hanya Jurnal Guru Mengajar':'Reguler · Jurnal Guru Mengajar + Jurnal Kelas'}</small>${mulai&&kurang.length<(k?1:2)?`<small style="color:#dc2626">Belum diisi: ${kurang.join(', ')}</small>`:''}</button>`};
  // kartu besok (nonaktif)
  const kartuBesok=s=>{const k=kok(s.mapel);
   return`<button type=button class=btn2 disabled aria-disabled=true style="${gaya}opacity:.6;cursor:not-allowed;">
    ${lencana('Belum mulai','blm')}<strong>${esc(s.mulai||'?')}–${esc(s.selesai||'?')}</strong><span>Kelas ${esc(s.kelas)}</span><span>${esc(s.mapel)}</span>
    <small>${k?'Kokurikuler · hanya Jurnal Guru Mengajar':'Reguler · Jurnal Guru Mengajar + Jurnal Kelas'}</small></button>`};
  const kolom=(jd,a,kartu)=>a.length?`<p style="margin:10px 0 4px"><b>${jd}</b></p><div class=alat>${a.map(kartu).join('')}</div>`:'';
  const bagian=(judul,tg,S,kartu,kosong)=>`<div><h3 style="margin:0">${judul}</h3><p style="margin:4px 0 0"><small>${esc(tglID(tg,1))}</small></p>`+
   (S.length?kolom('Mata Pelajaran Reguler',S.filter(s=>!kok(s.mapel)),kartu)+kolom('Kokurikuler',S.filter(s=>kok(s.mapel)),kartu):`<p><small>${kosong}</small></p>`)+'</div>';
  const SI=ck.efektif?sesiHari(JD,hariDari(t)):[],SB=sesiHari(JD,hariDari(tb)),
   tampilIni=SI.filter(s=>(s.mnSelesai==null||s.mnSelesai>now)&&!(ada('mengajar',s)&&(kok(s.mapel)||ada('kelas',s))));
  Q('hr').innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px;align-items:start">`+
   bagian('Jadwal Hari Ini',t,tampilIni,kartuIni,!ck.efektif?'Bukan hari efektif: '+(ck.alasan||'Libur')+'. Jurnal tidak perlu diisi.':SI.length?'Tidak ada jadwal yang perlu diisi saat ini. Jurnal yang terlewat ada di tabel di bawah (status Belum terisi).':'Tidak ada jadwal mengajar hari ini.')+
   bagian(tb===besok?'Jadwal Besok':'Jadwal Berikutnya',tb,SB,kartuBesok,'Tidak ada jadwal mengajar.')+
   `</div><p><small>Klik jadwal hari ini yang sudah dimulai untuk mengisi jurnal. Kartu hilang setelah jurnalnya lengkap atau jam pelajarannya selesai.</small></p>`};
 // status kartu (belum mulai -> belum diisi) diperbarui otomatis
 const elHr=Q('hr'),tmHr=setInterval(()=>{if(!document.body.contains(elHr))clearInterval(tmHr);else kotakHariIni()},60000);

 /* Berkas unduhan (Word/Excel/PDF) dari tabel yang sama (hanya jurnal yang sudah terisi), kertas Legal lanskap */
 const fileHtml=()=>{const L=tampil().sort((a,b)=>String(a.tanggal).localeCompare(String(b.tanggal))||String(a.jam||'').localeCompare(String(b.jam||''))),b='border:1px solid #000;padding:4px;vertical-align:top',h=b+';text-align:center;background:#e8e8e8',c=b+';text-align:center';
  return`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>@page{size:35.56cm 21.59cm;mso-page-orientation:landscape;margin:1.5cm}body{font-family:Arial,sans-serif;font-size:10pt}table{border-collapse:collapse}</style></head><body>${kop(L)}
  <table border="1" style="border-collapse:collapse"><thead><tr><th rowspan="2" style="${h}">No.</th><th rowspan="2" style="${h}">Hari, Tanggal</th><th rowspan="2" style="${h}">Kelas</th><th rowspan="2" style="${h}">Jam ke-</th><th rowspan="2" style="${h}">Mapel</th><th rowspan="2" style="${h}">Materi Pokok</th><th rowspan="2" style="${h}">Tujuan Pembelajaran</th><th rowspan="2" style="${h}">Kegiatan Pembelajaran</th><th rowspan="2" style="${h}">Penilaian Pembelajaran</th><th colspan="4" style="${h}">Kehadiran Peserta Didik</th></tr><tr><th style="${h}">H</th><th style="${h}">S</th><th style="${h}">I</th><th style="${h}">A</th></tr></thead><tbody>`+
  L.map((r,i)=>{const f=info(r);return`<tr><td style="${c}">${i+1}</td><td style="${b}">${esc(tglID(r.tanggal,1))}</td><td style="${c}">${esc(r.kelas)}</td><td style="${b}">${esc(jamTampil(r.jam))}</td><td style="${b}">${esc(r.mapel)}</td><td style="${b}">${esc(f.pok||'—')}</td><td style="${b}">${f.tp.length>1?f.tp.map((x,j)=>`${j+1}. ${esc(x)}`).join('<br>'):esc(f.tp[0]||'—')}</td><td style="${b}">${esc(r.kegiatan||'—')}</td><td style="${b}">${esc(f.pn||'—')}</td><td style="${c}">${esc(f.c.H)}</td><td style="${c}">${esc(f.c.S)}</td><td style="${c}">${esc(f.c.I)}</td><td style="${c}">${esc(f.c.A)}</td></tr>`}).join('')+
  '</tbody></table><p>H = Hadir, S = Sakit, I = Izin, A = Alpa.</p>'+ttd()+'</body></html>'};
 const unduh=(nama,mime)=>{if(tab!=='mengajar')return toast('Unduhan tersedia di tab Jurnal Guru Mengajar.',false);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+fileHtml()],{type:mime}));a.download=nama;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};
 const pdf=()=>{if(tab!=='mengajar')return toast('Unduhan tersedia di tab Jurnal Guru Mengajar.',false);
  const f=document.createElement('iframe'),t0=document.title;f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(f);
  const d=f.contentDocument;d.open();d.write(fileHtml());d.close();document.title='Jurnal-Mengajar';
  const bersih=()=>{document.title=t0;setTimeout(()=>f.remove(),500)};
  setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.onafterprint=bersih;f.contentWindow.print()}catch(er){bersih();toast('Gagal membuka jendela cetak',false)}},350);
  setTimeout(bersih,120000);toast('Di jendela yang muncul, pilih "Simpan sebagai PDF"')};

 const muat=async()=>{let PR;
  [J,M,T,JD,P,KD,PR]=await Promise.all([DB.list('jurnal'),DB.list('materi'),DB.list('tp'),DB.list('jadwal'),DB.list('presensi').catch(()=>[]),hariLibur().catch(()=>()=>null),getDok('sekolah','profil').catch(()=>null)]);
  SK={...SEKOLAH,...(PR||{})};
  M=M.map(norm);JD=JD.filter(j=>j.guruId==ME.uid);
  J=J.map(r=>r.mapelJadwal?{...r,mapel:r.mapelJadwal}:r); // kokurikuler: tampil & cocok memakai nama mapel di jadwal
  kotakHariIni();gam()};

 /* ---- formulir (pilih jadwal -> pilih subbab -> TP, kegiatan, kehadiran terisi otomatis)
    pre.gab = dibuka dari kartu jadwal: reguler disimpan sebagai Jurnal Guru Mengajar + Jurnal Kelas, kokurikuler hanya Jurnal Guru Mengajar */
 const form=(r,pre)=>{const fm=Q('fm'),meng=tab==='mengajar',gab=!!(pre&&pre.gab),m0=r&&M.find(x=>x.id===r.materiId);
  const cs={mapel:'',tingkat:'',sem:m0?m0.semester||semNow():semNow(),bab:m0?m0.babId:'',sub:r&&r.materiId?r.materiId:''};let edKeg=!!(r&&r.kegiatan);
  /* dropdown pilihan ganda (checkbox di dalam <details>) */
  const cb=(n,arr,sel,ph)=>{const v=(sel||[]).filter(x=>arr.includes(x));
   return`<details class=dd data-ph="${esc(ph)}" style="position:relative;max-width:420px"><summary style="cursor:pointer;padding:9px 12px;border:1px solid var(--line,#ccc);border-radius:9px;list-style:none;display:flex;justify-content:space-between;gap:10px"><span>${esc(v.join(', ')||ph)}</span><span>▾</span></summary>
   <div style="position:absolute;z-index:10;left:0;right:0;margin-top:4px;padding:6px 12px;border:1px solid var(--line,#ccc);border-radius:9px;background:var(--card,#fff);box-shadow:0 8px 20px rgba(0,0,0,.15)">`+
   arr.map(x=>`<label style="display:flex;gap:8px;align-items:center;padding:5px 0;cursor:pointer"><input type=checkbox data-${n} value="${esc(x)}" ${v.includes(x)?'checked':''} style="width:auto">${esc(x)}</label>`).join('')+`</div></details>`};
  const nm=(i,l,v)=>`<label>${l}<input id="${i}" type=number min=0 value="${esc(v??'')}" style="width:100%"></label>`;
  const hd=r&&r.hadir&&typeof r.hadir==='object'?r.hadir:{};
  fm.style.display='';
  fm.innerHTML=`<h3>${r?'Ubah':'Tambah'} ${meng?'jurnal guru mengajar':'jurnal kelas'}</h3><small id=j_ng></small>
   <div class=alat><label>Tanggal<input id=j_t type=date max="${hariIni()}" value="${esc(r?r.tanggal:(pre?pre.t:hariIni()))}"></label><label>Jadwal (jam · kelas · mapel)<select id=j_sl></select></label></div>
   <small id=j_hr></small>
   <div class=alat id=jm style="display:none"><label>Kelas<select id=j_mk>${opt(KL,r?r.kelas:KL[0])}</select></label><label>Mapel<select id=j_mm></select></label><label>Jam ke-<input id=j_mj value="${esc(r?r.jam||'':'')}" placeholder="mis. 1-2"></label></div>
   <div id=jc style="margin-top:10px"></div>
   <div class=card id=jp style="margin-top:10px"></div>
   <label style="display:block;margin-top:10px">Kegiatan pembelajaran <small>(pilih variasi, atau ketik sendiri)</small><select id=j_kg style="width:100%"><option value="">— otomatis dari subbab —</option>${KEG_NAMA.map((x,i)=>`<option value="${i}">${esc(x)}</option>`).join('')}</select></label>
   <textarea id=j_keg rows=3 style="width:100%;margin-top:6px"></textarea><button type=button class=btn2 id=j_re>Buat ulang otomatis</button>
   ${meng?`<h4 style="margin:16px 0 4px">Penilaian Pembelajaran</h4><div><b>Formatif</b> <small>(boleh lebih dari satu)</small><br>${cb('f',FORMATIF,r&&r.formatif,'— pilih formatif —')}</div><div style="margin-top:8px"><b>Sumatif</b> <small>(kosongkan bila tidak ada)</small><br>${cb('s',SUMATIF,r&&r.sumatif,'— tanpa sumatif —')}</div>
   <h4 style="margin:16px 0 4px">Kehadiran Peserta Didik</h4><div class=alat>${nm('j_h','Hadir (H)',hd.H)}${nm('j_s','Sakit (S)',hd.S)}${nm('j_i','Izin (I)',hd.I)}${nm('j_a','Alpa (A)',hd.A)}</div><small id=j_hh></small>`:''}
   <details style="margin-top:12px"${r&&(r.kendala||r.tindak)||!meng?' open':''}><summary>Kendala dan tindak lanjut ${meng?'(opsional)':''}</summary><label style="display:block;margin-top:8px">Kendala<textarea id=j_kd rows=2 style="width:100%">${esc(r?r.kendala||'':'')}</textarea></label><label style="display:block;margin-top:8px">Tindak lanjut<textarea id=j_tl rows=2 style="width:100%">${esc(r?r.tindak||'':'')}</textarea></label></details>
   <div class=alat style="margin-top:12px"><button class=btn id=sv>Simpan</button><button class=btn2 id=cn>Batal</button></div>`;
  Q('j_keg').value=r?(r.kegiatan||''):'';
  const getSlot=()=>{const s=Q('j_sl').value;if(s==='__m')return{kelas:Q('j_mk').value,mapel:Q('j_mm').value,jam:Q('j_mj').value.trim()};
   if(!s)return{kelas:'',mapel:'',jam:''};const[k,m,...j]=s.split('|');return{kelas:k,mapel:m,jam:j.join('|')}};
  /* jadwal kokurikuler hanya muncul di jurnal guru mengajar */
  const slots=t=>{const h=hariDari(t),o=[],ada=k=>o.some(x=>x.v===k);
   JD.filter(j=>j.hari===h&&(meng||!kok(j.mapel))).sort((a,b)=>String(a.jam||'').localeCompare(String(b.jam||''))).forEach(j=>o.push({v:`${j.kelas}|${j.mapel}|${j.jam||''}`,l:`${jamTampil(j.jam)} · Kelas ${j.kelas} · ${j.mapel}`}));
   if(pre&&pre.t===t){const k=`${pre.k}|${pre.m}|${pre.j||''}`;if(!ada(k)&&!o.some(x=>x.v.startsWith(`${pre.k}|${pre.m}|`)))o.push({v:k,l:`Kelas ${pre.k} · ${pre.m} (dari presensi)`})}
   if(r&&r.tanggal===t){const k=`${r.kelas}|${r.mapel}|${r.jam||''}`;if(!ada(k))o.push({v:k,l:`${r.jam?jamTampil(r.jam)+' · ':''}Kelas ${r.kelas} · ${r.mapel} (data lama)`})}
   return o};
  const dobel=(t,s)=>J.some(z=>(z.jenis||'kelas')===tab&&z.tanggal===t&&z.kelas===s.kelas&&z.mapel===s.mapel&&(z.jam||'')===(s.jam||'')&&(!r||z.id!==r.id));
  const autoKeg=()=>{const m=M.find(x=>x.id===cs.sub);if(!m)return'';const n=J.filter(x=>x.materiId===m.id&&(!r||x.id!==r.id)).length;return KEG[n%KEG.length](m.subNama)};
  const prev=()=>{const m=M.find(x=>x.id===cs.sub),tp=m?tpDari(T,m.id):[];
   Q('jp').innerHTML=m?`<b>Materi pokok:</b> ${esc(babPokok(m))}<br><b>Tujuan Pembelajaran</b> (subbab ${esc(m.subNama)}):`+(tp.length?`<ol style="margin:4px 0 0;padding-left:20px">${tp.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:' <i>belum ada TP untuk subbab ini (isi di menu Tujuan Pembelajaran).</i>'):'<small>Pilih BAB dan subbab dari menu Materi.</small>'};
  const cbk=()=>{prev();if(!edKeg)Q('j_keg').value=autoKeg()};
  const c=cascade(Q('jc'),()=>M,cs,cbk,{lock:1,all:1,allLabel:'— pilih subbab —'});
  /* Kehadiran WAJIB dari Presensi (tanggal + kelas + mapel). Belum ada presensi -> kolom terkunci dan jurnal tidak bisa disimpan.
     Jurnal lama yang sudah menyimpan kehadiran tetap boleh diubah. */
  const hadirAda=()=>{const sl=getSlot();return(sl.kelas?hitung(Q('j_t').value,sl.kelas,sl.mapel,sl.jam):null)||(r&&r.hadir&&typeof r.hadir==='object'?r.hadir:null)};
  const hadir=()=>{if(!meng)return;const sl=getSlot(),h=hadirAda();
   [['j_h','H'],['j_s','S'],['j_i','I'],['j_a','A']].forEach(([i,k])=>{const el=Q(i);el.value=h?(h[k]??''):'';el.readOnly=true});
   Q('j_hh').innerHTML=!sl.kelas?'Pilih jadwal terlebih dahulu.':h?'Diambil otomatis dari Presensi siswa.':'<b class=bahaya>Presensi kelas ini belum diisi.</b> Isi dulu di menu Presensi (tanggal, kelas, dan mapel yang sama), lalu kembali ke sini.';
   Q('sv').disabled=!h}; 
  const isiMM=()=>{Q('j_mm').innerHTML=opt(mapelDariKelas(Q('j_mk').value),r?r.mapel:'')};
  const efek=()=>{const sl=getSlot();Q('jm').style.display=Q('j_sl').value==='__m'?'':'none';
   cs.mapel=asalMapel(sl.mapel);cs.tingkat=sl.kelas?tingkat(sl.kelas):'';
   const ng=Q('j_ng');if(ng)ng.textContent=gab?(sl.mapel&&kok(sl.mapel)?'Mapel kokurikuler: hanya Jurnal Guru Mengajar yang diisi.':'Isian ini disimpan sekaligus sebagai Jurnal Guru Mengajar dan Jurnal Kelas.'):'';
   c.draw();cbk();hadir()};
  const isiSlot=()=>{const t=Q('j_t').value,o=slots(t),sel=Q('j_sl'),cur=sel.value||(r?`${r.kelas}|${r.mapel}|${r.jam||''}`:pre?`${pre.k}|${pre.m}|${pre.j||''}`:'');
   sel.innerHTML='<option value="">— pilih jadwal —</option>'+o.map(x=>{const[k,m,...j]=x.v.split('|'),dis=dobel(t,{kelas:k,mapel:m,jam:j.join('|')});return`<option value="${esc(x.v)}"${dis?' disabled':''}>${esc(x.l)}${dis?' — sudah ada jurnal':''}</option>`}).join('')+'<option value="__m">Isi manual (di luar jadwal)…</option>';
   if([...sel.options].some(x=>x.value===cur&&!x.disabled))sel.value=cur;
   else if(!r&&!pre){const f=[...sel.options].find(x=>x.value&&x.value!=='__m'&&!x.disabled);if(f)sel.value=f.value}
   const ckt=t?cekHari(t):null;
   Q('j_hr').textContent=t?`${tglID(t,1)}`+(ckt&&!ckt.efektif?` · BUKAN HARI EFEKTIF: ${ckt.alasan||'Libur'} (jurnal tidak dapat diisi)`:'')+(JD.some(j=>j.hari===hariDari(t))?'':' · tidak ada jadwal pada hari ini (atur di Penugasan/Jadwal, atau pilih "Isi manual")'):'';
   efek()};
  Q('j_t').onchange=isiSlot;Q('j_sl').onchange=efek;Q('j_mk').onchange=()=>{isiMM();efek()};Q('j_mm').onchange=efek;Q('j_mj').oninput=hadir;
  Q('j_keg').oninput=()=>{edKeg=true};Q('j_re').onclick=()=>{edKeg=false;Q('j_kg').value='';Q('j_keg').value=autoKeg()};
  /* dropdown kegiatan: isi textarea dari template yang dipilih (tetap bisa diedit) */
  Q('j_kg').onchange=e=>{const m=M.find(x=>x.id===cs.sub);
   if(e.target.value===''){edKeg=false;Q('j_keg').value=autoKeg();return}
   if(!m){e.target.value='';return toast('Pilih subbab dulu.',false)}
   Q('j_keg').value=KEG[+e.target.value](m.subNama);edKeg=true};
  /* dropdown penilaian: ringkasan pilihan di judul, tutup saat klik di luar (onchange/onclick, bukan addEventListener, agar tidak menumpuk) */
  fm.onchange=e=>{if(!e.target.matches('details.dd input'))return;
   fm.querySelectorAll('details.dd').forEach(d=>{const v=[...d.querySelectorAll('input:checked')].map(x=>x.value);d.querySelector('summary span').textContent=v.join(', ')||d.dataset.ph})};
  fm.onclick=e=>fm.querySelectorAll('details.dd[open]').forEach(d=>{if(!d.contains(e.target))d.open=false});
  Q('cn').onclick=()=>{fm.style.display='none'};
  isiMM();isiSlot();

  Q('sv').onclick=async()=>{const t=Q('j_t').value,sl=getSlot(),n=i=>+Q(i).value||0;
   if(!t)return toast('Tanggal wajib diisi.',false);
   const ck=cekHari(t);
   if(!ck.efektif&&!(r&&r.tanggal===t))return toast('Jurnal tidak dapat diisi pada '+tglID(t,1)+': '+(ck.alasan||'bukan hari efektif')+'.',false);
   if(!sl.kelas||!sl.mapel)return toast('Pilih jadwal, atau isi kelas, mapel, dan jam secara manual.',false);
   if(!ME.pairs.includes(sl.kelas+'|'+sl.mapel)&&!ME.pairs.includes(sl.kelas+'|'+asalMapel(sl.mapel)))return toast('Kelas dan mapel tersebut tidak ada dalam penugasan Anda.',false);
   if(dobel(t,sl))return toast('Jurnal untuk kelas, mapel, dan jam ini sudah ada. Gunakan Ubah.',false);
   if(!cs.sub&&!(r&&!r.materiId&&r.materi))return toast('Pilih BAB dan subbab (isi dulu di menu Materi).',false);
   const m=M.find(x=>x.id===cs.sub),tp=m?tpDari(T,m.id):(r&&r.tujuan?String(r.tujuan).split('\n'):[]);
   /* Penugasan guru hanya memuat mapel asli, jadi jurnal kokurikuler disimpan dengan mapel asli
      (lolos aturan Firestore) + penanda kok & mapelJadwal (sama seperti Presensi). */
   const d={jenis:tab,tanggal:t,kelas:sl.kelas,mapel:asalMapel(sl.mapel),...(kok(sl.mapel)?{kok:true,mapelJadwal:sl.mapel}:{}),jam:sl.jam,materiId:cs.sub||'',semester:m?m.semester||cs.sem:(r?r.semester||'':cs.sem),
    materi:m?labelSub(m):(r?r.materi||'':''),kegiatan:Q('j_keg').value.trim(),kendala:Q('j_kd').value.trim(),tindak:Q('j_tl').value.trim()};
   if(!d.kegiatan)return toast('Kegiatan pembelajaran wajib diisi.',false);
   if(meng&&!hadirAda())return toast('Isi Presensi siswa untuk kelas, mapel, dan tanggal ini terlebih dahulu.',false);
   if(meng){const fo=[...fm.querySelectorAll('[data-f]:checked')].map(x=>x.value),su=[...fm.querySelectorAll('[data-s]:checked')].map(x=>x.value),h=hitung(t,sl.kelas,sl.mapel,sl.jam);
    Object.assign(d,{tujuan:tp.join('\n'),formatif:fo,sumatif:su,penilaian:[fo.length?'Formatif: '+fo.join(', '):'',su.length?'Sumatif: '+su.join(', '):''].filter(Boolean).join('; '),
     hadir:h?{...h}:{...hadirAda()}})}
   const bt=Q('sv');bt.disabled=true;
   try{if(r)await DB.update('jurnal',r.id,d);else await DB.add('jurnal',d);
    /* dari kartu jadwal: mapel reguler juga disimpan sebagai Jurnal Kelas (kokurikuler tidak) */
    if(gab&&!kok(sl.mapel)){
     const dk={jenis:'kelas',tanggal:t,kelas:sl.kelas,mapel:sl.mapel,jam:sl.jam,materiId:d.materiId,semester:d.semester,materi:d.materi,kegiatan:d.kegiatan,kendala:d.kendala,tindak:d.tindak},
      ek=J.find(z=>(z.jenis||'kelas')==='kelas'&&z.tanggal===t&&z.kelas===sl.kelas&&z.mapel===sl.mapel&&(!z.jam||!sl.jam||z.jam===sl.jam));
     if(ek)await DB.update('jurnal',ek.id,dk);else await DB.add('jurnal',dk)}
    fm.style.display='none';toast(gab&&!kok(sl.mapel)?'Jurnal mengajar dan jurnal kelas tersimpan':'Jurnal tersimpan');muat()}catch(x){bt.disabled=false;toast('Gagal menyimpan: '+x.message,false)}};
  fm.scrollIntoView({block:'nearest'})};

 /* klik kartu "Jadwal mengajar hari ini" (hanya yang sudah dimulai) -> formulir; reguler = mengajar + kelas, kokurikuler = mengajar saja */
 Q('hr').onclick=e=>{const b=e.target.closest('[data-cj]:not([disabled])');if(!b)return;
  const t=hariIni(),k=b.dataset.k,m=b.dataset.m,j=b.dataset.j;
  tab='mengajar';document.querySelectorAll('.tab button').forEach(x=>x.classList.toggle('on',x.dataset.t==tab));gam();
  const rm=J.find(r=>(r.jenis||'kelas')==='mengajar'&&r.tanggal===t&&r.kelas===k&&r.mapel===m&&(!r.jam||!j||r.jam===j));
  form(rm||null,{t,k,m,j,gab:true})};
 document.querySelector('.tab').onclick=e=>{const t=e.target.dataset.t;if(!t)return;tab=t;document.querySelectorAll('.tab button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));Q('fm').style.display='none';gam()};
 Q('fk').onchange=e=>{kf=e.target.value;gam()};Q('q').oninput=e=>{q=e.target.value.toLowerCase();gam()};
 Q('tb').onclick=()=>form();Q('pc').onclick=()=>print();Q('pd').onclick=pdf;
 Q('xl').onclick=()=>unduh('jurnal-mengajar.xls','application/vnd.ms-excel');
 Q('wd').onclick=()=>unduh('jurnal-mengajar.doc','application/msword');
 Q('hasil').onclick=async e=>{const bi=e.target.closest('[data-bi]');if(bi){form(null,{t:bi.dataset.t,k:bi.dataset.k,m:bi.dataset.m,j:bi.dataset.j||''});return}
  const id=e.target.dataset.e||e.target.dataset.d;if(!id)return;const j=J.find(x=>x.id==id);
  if(e.target.dataset.e)form(j);else if(await dialogApp('Hapus jurnal ini?'))try{await DB.remove('jurnal',id);toast('Dihapus');muat()}catch(x){toast(x.message,false)}};
 muat()}
};

return obj;
})();