const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom'),fs=require('fs'),path=require('path');
const {makeFirebase}=require('./fakefb'),seed=require('./seed');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),mode=process.argv[3]||'pages',only=process.argv[4];
const ROLEPAGES={A:{uid:'A1',dir:'ADMIN',dash:'dashboard-admin.html'},G:{uid:'G1',dir:'GURU',dash:'dashboard-guru.html'},O:{uid:'O1',dir:'ORANGTUA',dash:'dashboard-orangtua.html'}};
function* files(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())yield* files(p);else yield p}}
const htmls=r=>[...files(path.join(root,ROLEPAGES[r].dir))].filter(f=>f.endsWith('.html')).map(f=>path.relative(root,f)).sort();
class Loader extends ResourceLoader{
 fetch(url){const u=new URL(url);
  if(u.hostname=='localhost'){const p=path.join(root,decodeURIComponent(u.pathname));return fs.existsSync(p)?Promise.resolve(fs.readFileSync(p)):Promise.reject(new Error('404 '+u.pathname))}
  if(/chart/.test(url))return Promise.resolve(Buffer.from('window.Chart=function(){};window.Chart.getChart=()=>null;'));
  return Promise.resolve(Buffer.from(''))}}
const errs=[];process.on('unhandledRejection',e=>errs.push('UNHANDLED '+(e&&e.message||e)));
async function open(rel,role,fb){
 const R=ROLEPAGES[role],errors=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push('JSDOM '+(e.detail&&e.detail.message||e.message)));vc.on('error',(...a)=>errors.push('console.error '+a.map(x=>x&&x.message||String(x)).join(' ').slice(0,200)));
 const dom=new JSDOM(fs.readFileSync(path.join(root,rel),'utf8'),{url:'http://localhost/'+rel,resources:new Loader(),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){w.firebase=fb.fb;w.fetch=async u=>{const p=path.join(root,decodeURIComponent(new URL(u,w.location.href).pathname));if(!fs.existsSync(p))return{ok:false,status:404,text:async()=>''};return{ok:true,status:200,text:async()=>fs.readFileSync(p,'utf8')}};
   w.alert=m=>errors.push('ALERT '+m);w.confirm=()=>true;w.print=()=>{};w.open=()=>null;w.matchMedia=w.matchMedia||(()=>({matches:false,addListener(){},addEventListener(){}}));
   w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.URL.createObjectURL=()=>'blob:x'}});
 const w=dom.window;w.addEventListener('error',e=>errors.push('window.onerror '+e.message));
 return{dom,w,errors}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function settle(w,ms=500){await sleep(ms)}
(async()=>{
 if(mode=='pages'){
  let bad=0,total=0;const res=[];
  for(const role of ['A','G','O']){
   const fb=makeFirebase(seed(),ROLEPAGES[role].uid);
   const pages=[ROLEPAGES[role].dash,...htmls(role)].filter(p=>!only||p.includes(only));
   for(const rel of pages){
    fb.stats.reads=0;
    const {dom,w,errors}=await open(rel,role,fb);await settle(w,450);
    const main=w.document.getElementById('main'),len=main?main.textContent.trim().length:-1;
    total++;if(errors.length||len<5){bad++;res.push(`[${role}] ${rel} (isi:${len}, reads:${fb.stats.reads})\n   `+[...new Set(errors)].slice(0,4).join('\n   '))}
    dom.window.close()}
  }
  console.log(`\nHalaman diuji: ${total}, bermasalah: ${bad}`);res.forEach(x=>console.log(x));console.log([...new Set(errs)].slice(0,8).join('\n'));process.exit(bad?1:0)}

 if(mode=='unit'){
  let ok=0,gagal=0;const T=(n,c,info)=>{c?ok++:(gagal++,console.log('GAGAL:',n,info??''))};
  // ===== ADMIN =====
  let fb=makeFirebase(seed(),'A1');let {dom,w,errors}=await open('dashboard-admin.html','A',fb);await settle(w,600);const firstLoad=fb.stats.reads;w.eval("window.__t={DB,Memo,fs,AdmCache:window.AdmCache,Boot,keluar,get SCOPE(){return SCOPE},set SCOPE(v){SCOPE=v}}");let X=w.__t;
  const R=()=>fb.stats.reads;
  await w.eval(`(async()=>{await Memo.buang()})()`);
  let r0=R();await X.DB.list('siswa');const r1=R();await X.DB.list('siswa');await X.DB.list('siswa');
  T('list kedua/ketiga dari cache',R()===r1&&r1>r0,[r0,r1,R()]);
  // update: tanpa baca ulang daftar
  const sis=await X.DB.list('siswa');const id=sis[0].id;let b=R();const sb0=fb.stats.byCol.sagu_siswa||0;
  await X.DB.update('siswa',id,{nama:'NAMA BARU'});
  const after=await X.DB.list('siswa');
  T('update menambal cache: koleksi siswa TIDAK dibaca ulang (reads ekstra hanya catatan siswa itu untuk sinkronisasi nama)',(fb.stats.byCol.sagu_siswa||0)===sb0&&R()-b<60,[sb0,fb.stats.byCol.sagu_siswa,R()-b]);
  T('baris ter-update di cache',after.find(x=>x.id===id).nama==='NAMA BARU');
  T('tersimpan di Firestore palsu',fb.store.sagu_siswa[id].nama==='NAMA BARU');
  // update tanpa perubahan: tidak menulis
  let wr=fb.stats.writes;await X.DB.update('siswa',id,{nama:'NAMA BARU'});T('update tanpa perubahan tidak menulis',fb.stats.writes===wr);
  // tambah
  b=R();await X.DB.add('siswa',{nis:'9999',nama:'Baru',kelas:'VII A'},'9999');const l2=await X.DB.list('siswa');
  T('add masuk cache, 0 read',R()===b&&l2.some(x=>x.id==='9999'),[b,R()]);
  // hapus
  const sb=fb.stats.byCol.sagu_siswa||0;await X.DB.remove('siswa','9999');const l3=await X.DB.list('siswa');T('remove keluar dari cache, koleksi siswa tidak dibaca ulang (pemeriksaan pemakaian hanya kueri limit 1)',(fb.stats.byCol.sagu_siswa||0)===sb&&!l3.some(x=>x.id==='9999'),[sb,fb.stats.byCol.sagu_siswa]);
  T('dokumen terhapus di server',!fb.store.sagu_siswa['9999']);
  // tulis langsung (tanpa DB.*) -> kait menandai kedaluwarsa
  await X.fs.collection('siswa').doc('8888').set({nis:'8888',nama:'Langsung',kelas:'VII A'});
  b=R();const l4=await X.DB.list('siswa');T('tulis langsung memicu baca ulang',R()>b&&l4.some(x=>x.id==='8888'),[b,R()]);
  // batch
  const bt=X.fs.batch();bt.set(X.fs.collection('siswa').doc('7777'),{nis:'7777',nama:'Batch',kelas:'VII B'});await bt.commit();
  b=R();const l5=await X.DB.list('siswa');T('batch.commit memicu baca ulang',l5.some(x=>x.id==='7777')&&R()>b);
  // koleksi lain tidak ikut kedaluwarsa
  await X.DB.list('kelas');b=R();await X.fs.collection('siswa').doc('6666').set({nis:'6666',nama:'X',kelas:'VII B'});await X.DB.list('kelas');T('koleksi lain tetap dari cache',R()===b);
  // paksa
  b=R();await X.DB.list('kelas',{paksa:true});T('paksa membaca ulang',R()>b);
  // permintaan bersamaan digabung
  await X.Memo.buang('mapel');b=R();await Promise.all([X.DB.list('mapel'),X.DB.list('mapel'),X.DB.list('mapel')]);const nm=Object.keys(fb.store.sagu_mapel).length;T('3 permintaan bersamaan = satu baca',R()-b===nm,[R()-b,nm]);
  // salinan: mengubah hasil tidak merusak cache
  const m1=await X.DB.list('mapel');m1[0].nama='RUSAK';const m2=await X.DB.list('mapel');T('hasil DB.list berupa salinan',m2[0].nama!=='RUSAK');
  // AdmCache lama
  const lm=await X.AdmCache.ambil('mapel');T('AdmCache.ambil kompatibel',Array.isArray(lm)&&X.AdmCache.lihat('mapel')===lm);
  // ttl
  b=R();let n=0;await X.Memo.ambilTTL('uji',50,async()=>++n);await X.Memo.ambilTTL('uji',50,async()=>++n);await sleep(80);await X.Memo.ambilTTL('uji',50,async()=>++n);T('TTL: 2 pemuatan (awal + setelah kedaluwarsa)',n===2,n);
  // persistensi sessionStorage
  await X.DB.list('siswa',{paksa:true});await Promise.all(['presensi','nilai','pelanggaran','remedial','jurnal','catatan','jadwal','kktp','penugasan','kalender','kelas','mapel'].map(c=>X.DB.list(c)));
  const kunci=Object.keys(w.sessionStorage).filter(k=>k.startsWith('sc2:')&&k!='sc2:idx');
  T('ada entri sessionStorage',kunci.length>0,kunci);
  T('guru/users/surat TIDAK disimpan di sessionStorage',!kunci.some(k=>/list\|(guru|users|surat|pesan)\|/.test(k)),kunci);
  const sesi={};Object.keys(w.sessionStorage).forEach(k=>sesi[k]=w.sessionStorage.getItem(k));
  dom.window.close();
  // ===== halaman baru dengan sessionStorage yang sama (muat penuh) =====
  fb.stats.reads=0;fb.stats.byCol={};
  const vc=new VirtualConsole();
  const d2=new JSDOM(fs.readFileSync(path.join(root,'dashboard-admin.html'),'utf8'),{url:'http://localhost/dashboard-admin.html',resources:new Loader(),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(x){x.firebase=fb.fb;for(const k in sesi)x.sessionStorage.setItem(k,sesi[k]);x.fetch=async()=>({ok:false});x.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});x.scrollTo=()=>{};x.alert=()=>{}}});
  await sleep(700);const w2=d2.window;w2.eval("window.__t={DB,Memo,fs,AdmCache:window.AdmCache,Boot,keluar,get SCOPE(){return SCOPE},set SCOPE(v){SCOPE=v}}");const X2=w2.__t;
  const siswaKey=Object.keys(sesi).find(k=>/list\|siswa\|/.test(k));
  const before2=fb.stats.byCol.sagu_siswa||0;await X2.DB.list('siswa');
  T('muat penuh: siswa dipulihkan dari sessionStorage (0 read siswa)',siswaKey&&(fb.stats.byCol.sagu_siswa||0)===before2,[siswaKey,before2,fb.stats.byCol.sagu_siswa]);
  console.log('byCol ke-2',JSON.stringify(fb.stats.byCol));T('muat penuh ke-2 jauh lebih hemat dari muat penuh ke-1',fb.stats.reads<firstLoad*0.7,[firstLoad,fb.stats.reads]);
  d2.window.close();
  // ===== GURU: SCOPE =====
  fb=makeFirebase(seed(),'G1');({dom,w,errors}=await open('dashboard-guru.html','G',fb));await settle(w,600);w.eval("window.__t={DB,Memo,fs,AdmCache:window.AdmCache,Boot,keluar,get SCOPE(){return SCOPE},set SCOPE(v){SCOPE=v}}");X=w.__t;
  X.SCOPE='own';const pOwn=await X.DB.list('presensi');X.SCOPE='wali';const pWali=await X.DB.list('presensi');X.SCOPE='own';
  T('SCOPE own & wali tidak saling campur (kunci terpisah)',pOwn.length>0&&pWali.length>0,[pOwn.length,pWali.length]);
  const b3=fb.stats.reads;X.SCOPE='own';await X.DB.list('presensi');X.SCOPE='wali';await X.DB.list('presensi');T('kembali ke scope sebelumnya = dari cache',fb.stats.reads===b3);
  // Boot mereset SCOPE
  X.SCOPE='wali';await X.Boot(()=>{});await sleep(200);T('Boot mereset SCOPE ke own',X.SCOPE==='own',X.SCOPE);
  // profil dari cache pada Boot kedua
  b=fb.stats.reads;await X.Boot(()=>{});await sleep(300);T('Boot berikutnya: 0 read (profil/sekolah/pengaturan ter-cache)',fb.stats.reads===b,[b,fb.stats.reads]);
  // DB.update oleh guru bukan pemilik ditolak
  let tolak=false;try{await X.DB.update('nilai','n0',{kelas:'VII A',mapel:'Matematika',nilai:1});}catch(e){tolak=true}T('izin: guru hanya mengubah data miliknya (n0 milik G1 -> boleh)',!tolak);
  fb.store.sagu_nilai.zz={kelas:'VII A',mapel:'Matematika',guruId:'G2',ta:'2026/2027',sem:'Ganjil',nilai:1};
  tolak=false;try{await X.DB.update('nilai','zz',{kelas:'VII A',mapel:'Matematika',nilai:5})}catch(e){tolak=true}T('izin: data guru lain ditolak',tolak);
  // jalur simpan massal guru: batch + Memo.ubah (tanpa baca ulang)
  X.SCOPE='own';const nl=await X.DB.list('nilai');const t0=nl[0];b=fb.stats.reads;
  const bb=X.fs.batch();bb.update(X.fs.collection('nilai').doc(t0.id),{nilai:99});await bb.commit();
  X.Memo.ubah('nilai',l=>l.map(x=>x.id===t0.id?{...x,nilai:99}:x));
  const nl2=await X.DB.list('nilai');
  T('guru: batch + Memo.ubah = nilai terbaru tanpa baca ulang',nl2.find(x=>x.id===t0.id).nilai===99&&fb.stats.reads===b,[fb.stats.reads-b]);
  // pembuatan akun (aplikasi sekunder) oleh admin tidak boleh mengganti akun yang sedang masuk
  { const fb2=makeFirebase(seed(),'A1');const o2=await open('ADMIN/pengaturan/akun-orang-tua.html','A',fb2);await settle(o2.w,600);o2.w.eval("window.__t2={buatAkun,buatAkunOrtu,get me(){return ME.uid}}");const Z=o2.w.__t2;
    await Z.buatAkun('baru@x','rahasia1','Guru Baru',{nip:'123'});
    T('buatAkun: dokumen users guru baru dibuat',Object.values(fb2.store.sagu_users).some(u=>u.email==='baru@x'&&u.role==='guru'));
    const k=await Z.buatAkunOrtu('Ortu Baru',[{nis:'1002',nama:'S',kelas:'VII A'}]);
    T('buatAkunOrtu: akun & dokumen wali_murid dibuat',!!k.sandi&&Object.values(fb2.store.sagu_users).some(u=>u.role==='wali_murid'&&u.nama==='Ortu Baru'));
    T('admin tetap sebagai A1 setelah membuat akun',Z.me==='A1');o2.dom.window.close()}
  // jadwal dipersempit untuk guru: hanya miliknya + kelas yang diwalikan; {all:true} tetap utuh
  { const semua=Object.values(fb.store.sagu_jadwal).length;const jd=await X.DB.list('jadwal',{paksa:true});const ja=await X.DB.list('jadwal',{all:true,paksa:true});
    const seharusnya=Object.values(fb.store.sagu_jadwal).filter(j=>j.guruId==='G1'||j.kelas==='VII A').length;
    T('jadwal guru: hanya baris miliknya + kelas yang diwalikan (bukan seluruh sekolah)',jd.length===seharusnya&&jd.every(j=>j.guruId==='G1'||j.kelas==='VII A')&&jd.length<=semua,[jd.length,seharusnya,semua]);
    T('jadwal {all:true}: tetap seluruh jadwal',ja.length===semua,[ja.length,semua]);
    const fo=makeFirebase(fb.store,'O1');const oo=await open('ORANGTUA/anak-saya/jadwal.html','O',fo);await settle(oo.w,800);oo.w.eval("window.__t={DB}");
    const jo=await oo.w.__t.DB.list('jadwal',{paksa:true});T('jadwal orang tua: hanya kelas anaknya (VII A)',jo.length>0&&jo.every(j=>j.kelas==='VII A'),jo.length);
    T('halaman Jadwal orang tua tampil tanpa galat & memuat tabel',oo.errors.length===0&&/Jadwal pelajaran VII A/.test(oo.w.document.getElementById('main').textContent),oo.errors.slice(0,2));oo.dom.window.close()}
  // keluar membersihkan cache
  await X.keluar().catch(()=>{});await sleep(100);T('keluar membersihkan sessionStorage cache',!Object.keys(w.sessionStorage).some(k=>k.startsWith('sc2:')&&k!='sc2:idx'));
  console.log(`\nUji unit: ${ok} lulus, ${gagal} gagal`);console.log([...new Set(errors)].slice(0,5));process.exit(gagal?1:0)}
 if(mode=='ui'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const fb=makeFirebase(seed(),'A1');const {dom,w,errors}=await open('ADMIN/data-master/siswa.html','A',fb);await settle(w,700);
  const doc=w.document,Q=s=>doc.querySelector(s),fillSubmit=async(vals)=>{const fm=doc.querySelector('#md form');fm.querySelectorAll('[name]').forEach(el=>{const n=el.name;if(vals[n]!==undefined)el.value=vals[n];else if(el.tagName=='SELECT'){el.selectedIndex=0}else if(!el.value)el.value='1'});fm.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}));await settle(w,500)};
  const baris0=doc.querySelectorAll('#tb tr').length;T('daftar siswa tampil',baris0>100,baris0);
  let b=fb.stats.reads;
  Q('#add').click();await settle(w,300);T('formulir Tambah terbuka',!!doc.querySelector('#md form'));
  await fillSubmit({nis:'5555',nama:'Siswa Uji UI',kelas:'VII A',jk:'L',agama:'Islam',hp:'08123'});
  T('Tambah: tersimpan di Firestore',!!fb.store.sagu_siswa['5555']&&fb.store.sagu_siswa['5555'].nama==='Siswa Uji UI',fb.store.sagu_siswa['5555']);
  T('Tambah: baris muncul di tabel tanpa baca ulang koleksi siswa',[...doc.querySelectorAll('#tb tr')].some(t=>t.textContent.includes('Siswa Uji UI'))&&(fb.stats.byCol.sagu_siswa||0)<=132*1+0+ (fb.stats.byCol.sagu_siswa>132?0:0),fb.stats.byCol.sagu_siswa);
  const sBefore=fb.stats.byCol.sagu_siswa;
  const tr=[...doc.querySelectorAll('#tb tr')].find(t=>t.textContent.includes('Siswa Uji UI'));
  tr.querySelector('[data-e]').click();await settle(w,300);
  await fillSubmit({nama:'Siswa Uji UI Edit'});
  T('Ubah: tersimpan',fb.store.sagu_siswa['5555'].nama==='Siswa Uji UI Edit',fb.store.sagu_siswa['5555']&&fb.store.sagu_siswa['5555'].nama);
  T('Ubah: tabel diperbarui',[...doc.querySelectorAll('#tb tr')].some(t=>t.textContent.includes('Siswa Uji UI Edit')));
  const tr2=[...doc.querySelectorAll('#tb tr')].find(t=>t.textContent.includes('Siswa Uji UI Edit'));
  tr2.querySelector('[data-d]').click();await settle(w,400);
  T('Hapus: dokumen terhapus',!fb.store.sagu_siswa['5555']);
  T('Hapus: baris hilang dari tabel',![...doc.querySelectorAll('#tb tr')].some(t=>t.textContent.includes('Siswa Uji UI')));
  console.log('reads koleksi siswa selama Tambah+Ubah+Hapus:',(fb.stats.byCol.sagu_siswa||0)-132-0,'(di atas pemuatan awal)');
  console.log('galat:',[...new Set(errors)].slice(0,5));console.log(`UI: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='imp'){for(const p of ['siswa','guru','mapel']){const fb=makeFirebase(seed(),'A1');const {dom,w,errors}=await open('ADMIN/data-master/'+p+'.html','A',fb);await settle(w,700);console.log(p,'toolbar impor:',!!w.document.getElementById('impor-bar'),'galat:',errors.length);dom.window.close()}process.exit(0)}
 if(mode=='cap'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const S=seed();for(let i=0;i<320;i++)S.sagu_siswa['9'+i]={nis:'9'+i,nama:'Tambahan '+i,kelas:'VII A',jk:'L'};
  const fb=makeFirebase(S,'A1');const {dom,w,errors}=await open('ADMIN/data-master/siswa.html','A',fb);await settle(w,900);
  const doc=w.document,rows=()=>[...doc.querySelectorAll('#tb tr')].filter(t=>!t.querySelector('[data-more]')).length;
  T('awal: hanya 200 baris digambar',rows()===200,rows());
  const more=doc.querySelector('[data-more]');T('tombol "Tampilkan lebih banyak" ada',!!more&&/252/.test(more.textContent),more&&more.textContent);
  more.click();await settle(w,100);T('klik: 400 baris',rows()===400,rows());
  doc.querySelector('[data-more]').click();await settle(w,100);T('klik lagi: semua 452 baris, tombol hilang',rows()===452&&!doc.querySelector('[data-more]'),rows());
  const q=doc.getElementById('q');q.value='Tambahan 31';q.dispatchEvent(new w.Event('input'));await settle(w,100);T('pencarian bekerja pada SEMUA data (bukan hanya yang tergambar)',rows()>=11,rows());
  q.value='';q.dispatchEvent(new w.Event('input'));await settle(w,100);T('hapus pencarian: kembali 200 baris',rows()===200,rows());
  let dicetak=0;w.print=()=>{dicetak=rows()};doc.getElementById('pr').click();await settle(w,100);T('Cetak memuat semua baris',dicetak===452,dicetak);
  console.log('galat:',[...new Set(errors)].slice(0,4));console.log(`CAP: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='periode'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const S=seed();
  for(let i=0;i<40;i++)S.sagu_nilai['old'+i]={kelas:'VII A',mapel:'Matematika',jenis:'Formatif',tp:'LM 1 - TG 1',nis:'1001',nama:'Siswa 1',nilai:70,guruId:'G1',ta:'2025/2026',sem:'Ganjil'};   // tahun lalu
  for(let i=0;i<5;i++)S.sagu_nilai['leg'+i]={kelas:'VII A',mapel:'Matematika',jenis:'Sumatif',tp:'UH '+i,nis:'1001',nama:'Siswa 1',nilai:80,guruId:'G1'};             // data lama tanpa ta
  for(let i=0;i<7;i++)S.sagu_presensi['legp'+i]={tanggal:'2026-01-0'+(i+1),kelas:'VII A',mapel:'Matematika',nis:'1002',nama:'Siswa 2',status:'Hadir',guruId:'G1'};
  S.sagu_nilai.bad1={kelas:'VII A',mapel:'Matematika',jenis:'Formatif',tp:'x',nis:'1001',nama:'Siswa 1',nilai:'tujuh puluh',guruId:'G1'};S.sagu_presensi.badp={tanggal:'2026-01-09',kelas:'VII A',mapel:'Matematika',nis:'1002',nama:'Siswa 2',status:'H',guruId:'G1'};   // melanggar Rules bila ditulis ulang
  const fb=makeFirebase(S,'A1',{enforce:true});const {dom,w,errors}=await open('ADMIN/pengaturan/pemeliharaan.html','A',fb);await settle(w,700);
  w.eval("window.__t={DB,Memo,LS,AKTIF,get SCOPE(){return SCOPE},set SCOPE(v){SCOPE=v}}");const X=w.__t;const doc=w.document,Q=id=>doc.getElementById(id);
  const ids=async c=>(await X.DB.list(c,{paksa:true})).map(x=>x.id).sort();
  const sebelum=await ids('nilai'),sebelumP=await ids('presensi');   // (bad1/badp tanpa ta ikut terlihat seperti data lama, sama dengan perilaku asli)
  const sebelumTotal={};
  T('sebelum: data lama tanpa ta terbaca di periode aktif, data tahun lalu tidak',sebelum.some(i=>i.startsWith('leg'))&&!sebelum.some(i=>i.startsWith('old')),sebelum.length);
  // pindai
  Q('m4a').click();await settle(w,400);T('Periksa: menampilkan jumlah tanpa periode (nilai 6, presensi 8 termasuk 1+1 bermasalah)',/nilai\s+total\s+\d+\s+tanpa periode 6/.test(Q('h4').textContent)&&/presensi\s+total\s+\d+\s+tanpa periode 8/.test(Q('h4').textContent),Q('h4').textContent);
  const w0=fb.stats.writes;
  // ditolak tanpa cadangan
  Q('m4b').click();await settle(w,400);T('Tandai ditolak tanpa cadangan, 0 tulis',/DITOLAK/.test(Q('h4').textContent)&&fb.stats.writes===w0,Q('h4').textContent.slice(0,60));
  // dengan cadangan
  w.eval("LS.set('cadangan_terakhir',String(Date.now()))");
  Q('m4b').click();await settle(w,1200);
  T('dokumen bermasalah: filter TIDAK aktif & dilaporkan lengkap dengan alasan',/TIDAK diaktifkan/.test(Q('h4').textContent)&&/nilai\/bad1\s+\(nilai="tujuh puluh"\)/.test(Q('h4').textContent)&&/presensi\/badp\s+\(status="H"\)/.test(Q('h4').textContent)&&!fb.store.sagu_pengaturan.utama.periodeTerTag,Q('h4').textContent.slice(0,300));
  T('dokumen sehat tetap ditandai walau ada yang bermasalah',fb.store.sagu_nilai.leg0.ta==='2026/2027'&&!fb.store.sagu_nilai.bad1.ta);
  // admin membetulkan dokumen bermasalah, lalu menjalankan ulang
  fb.store.sagu_nilai.bad1.nilai=70;fb.store.sagu_presensi.badp.status='Hadir';
  Q('m4b').click();await settle(w,1200);
  T('Tandai (setelah dibetulkan): verifikasi bersih & filter AKTIF',/filter periode di server AKTIF/.test(Q('h4').textContent),Q('h4').textContent.slice(0,200));
  T('dokumen lama kini bertanda periode aktif',['leg0','leg4'].every(i=>fb.store.sagu_nilai[i].ta==='2026/2027'&&fb.store.sagu_nilai[i].sem==='Ganjil')&&fb.store.sagu_presensi.legp3.ta==='2026/2027');
  T('dokumen tahun lalu TIDAK diubah',fb.store.sagu_nilai.old3.ta==='2025/2026'&&fb.store.sagu_nilai.old3.sem==='Ganjil');
  T('penanda tersimpan di pengaturan/utama',fb.store.sagu_pengaturan.utama.periodeTerTag===true&&fb.store.sagu_pengaturan.utama.ta==='2026/2027');
  // kesetaraan hasil + hemat
  fb.stats.byCol={};const sesudah=await ids('nilai'),sesudahP=await ids('presensi');
  T('KESETARAAN: daftar nilai periode aktif identik sebelum/sesudah',JSON.stringify(sebelum)===JSON.stringify(sesudah),[sebelum.length,sesudah.length]);
  T('KESETARAAN: daftar presensi identik',JSON.stringify(sebelumP)===JSON.stringify(sesudahP),[sebelumP.length,sesudahP.length]);
  T('HEMAT: dokumen tahun lalu tidak lagi dibaca (reads nilai = jumlah yang cocok)',fb.stats.byCol.sagu_nilai===sesudah.length,[fb.stats.byCol.sagu_nilai,sesudah.length]);
  // periode lain dipilih
  X.LS.set('taPilih','2025/2026');X.LS.set('semPilih','Ganjil');const lama=await ids('nilai');
  T('periode lain: hanya data tahun itu (40 dokumen), data lama tanpa ta tidak ikut',lama.length===40&&lama.every(i=>i.startsWith('old')),lama.length);
  X.LS.set('taPilih','2026/2027');X.LS.set('semPilih','Ganjil');
  // guru memakai filter yang sama
  const fg=makeFirebase(fb.store,'G1');const og=await open('dashboard-guru.html','G',fg);await settle(og.w,700);
  og.w.eval("window.__t={DB}");const gi=(await og.w.__t.DB.list('nilai',{paksa:true})).map(x=>x.id).sort();
  T('guru: nilai miliknya periode aktif = yang terlihat sebelum penandaan (kecuali yang bukan miliknya)',gi.length>0&&gi.every(i=>sebelum.includes(i))&&gi.filter(i=>i.startsWith('leg')).length===5,[gi.length]);
  og.dom.window.close();
  // idempotensi
  const wA=fb.stats.writes;Q('m4b').click();await settle(w,1200);T('menjalankan ulang: 1 tulis saja (penanda), tidak ada dokumen ditulis ulang',fb.stats.writes-wA===1,fb.stats.writes-wA);
  // jalan mundur
  Q('m4c').click();await settle(w,400);T('Matikan filter: penanda false',fb.store.sagu_pengaturan.utama.periodeTerTag===false&&/nonaktif/.test(Q('st4').textContent));
  const balik=await ids('nilai');T('setelah dimatikan: hasil tetap sama (kesetaraan)',JSON.stringify(balik)===JSON.stringify(sebelum));
  console.log('galat:',[...new Set(errors)].slice(0,4));console.log(`PERIODE: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='sinkron'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const S=seed();
  S.sagu_kktp={'Matematika__VII':{mapel:'Matematika',tingkat:'VII',kktp:75,guruId:'G1'},'IPA__VIII':{mapel:'IPA',tingkat:'VIII',kktp:70,guruId:'G1'}};
  S.sagu_jadwal_draf={d1:{mapel:'Matematika',kelas:'VII A',guruId:'G1',guru:'Guru Satu',hari:'Senin'},_meta:{kelas:['VII A']}};
  S.sagu_piket={pk1:{guruId:'G1',guru:'Guru Satu',hari:'Senin'}};
  S.sagu_jurnal={j1:{mapel:'Matematika',kelas:'VII A',guruId:'G1',guru:'Guru Satu',tanggal:'2026-08-01',ta:'2026/2027',sem:'Ganjil'}};
  S.sagu_catatan={c1:{nis:'1001',nama:'Siswa 1',kelas:'VII A',jenis:'Sikap',catatan:'baik',guruId:'G1',guru:'Guru Satu',ta:'2026/2027',sem:'Ganjil'}};
  S.sagu_penugasan.w9={jenis:'wali_siswa',guruId:'G1',nis:'1001',nama:'Siswa 1',kelas:'VII A',ta:'2026/2027'};
  S.sagu_rapor={r1:{nis:'1001',nama:'Siswa 1',kelas:'VII A',rows:[{mapel:'Matematika',nilai:80}],terbit:true}};
  const fb=makeFirebase(S,'A1',{enforce:true});const {dom,w,errors}=await open('ADMIN/data-master/mapel.html','A',fb);await settle(w,800);
  w.eval("window.__t={DB,Memo,Rel,Sinkron,fs,AKTIF,samaSiswa,infoMapel,siswaKelas,get ME(){return ME}}");const X=w.__t;
  const all=c=>Object.entries(fb.store['sagu_'+c]||{}).map(([id,d])=>({id,...d}));
  const KOLM=['penugasan','jadwal','jadwal_draf','presensi','nilai','jurnal','materi','tp','evaluasi','catatan','pelanggaran'];
  const jumlahMapel=(n)=>KOLM.reduce((a,c)=>a+all(c).filter(x=>x.mapel===n).length,0);
  // ---------- relasi ID dibubuhkan otomatis saat menulis ----------
  await X.fs.collection('nilai').doc('idtest').set({kelas:'VII A',mapel:'Matematika',nis:'1001',nilai:90,guruId:'G1'});
  T('hook: catatan baru otomatis mendapat kelasId & mapelId',fb.store.sagu_nilai.idtest.kelasId==='VII_A'&&fb.store.sagu_nilai.idtest.mapelId==='m0',fb.store.sagu_nilai.idtest);
  const awalMat=jumlahMapel('Matematika');T('sebelum: ada catatan bermapel Matematika di banyak koleksi',awalMat>100,awalMat);
  // ---------- SKENARIO 1: ubah nama mata pelajaran ----------
  await X.DB.update('mapel','m0',{nama:'Matematika Wajib'});
  T('S1: tidak ada lagi catatan bernama mapel lama (11 koleksi)',jumlahMapel('Matematika')===0,jumlahMapel('Matematika'));
  T('S1: semua catatan lama kini bernama baru + mapelId',jumlahMapel('Matematika Wajib')===awalMat&&KOLM.every(c=>all(c).filter(x=>x.mapel==='Matematika Wajib').every(x=>x.mapelId==='m0')),[jumlahMapel('Matematika Wajib'),awalMat]);
  T('S1: penugasan guru',all('penugasan').filter(x=>x.mapel==='Matematika Wajib').length===2);
  T('S1: jadwal & draf jadwal',all('jadwal').some(x=>x.mapel==='Matematika Wajib')&&all('jadwal_draf').find(x=>x.id==='d1').mapel==='Matematika Wajib');
  T('S1: presensi & nilai',all('presensi').some(x=>x.mapel==='Matematika Wajib')&&all('nilai').some(x=>x.mapel==='Matematika Wajib'));
  T('S1: KKTP pindah ke kunci baru, kunci lama hilang, nilai KKTP tetap',!fb.store.sagu_kktp['Matematika__VII']&&fb.store.sagu_kktp['Matematika-Wajib__VII']&&fb.store.sagu_kktp['Matematika-Wajib__VII'].kktp===75&&fb.store.sagu_kktp['Matematika-Wajib__VII'].mapel==='Matematika Wajib');
  const im=await X.infoMapel();T('S1: rekap/KKTP (infoMapel) memakai nama baru dengan KKTP-nya',!!im['Matematika Wajib']&&!!im['Matematika Wajib'].tk.VII&&!im['Matematika'],Object.keys(im));
  T('S1: akun guru (mapelAkses) dihitung ulang',fb.store.sagu_users.G1.mapelAkses.includes('Matematika Wajib')&&!fb.store.sagu_users.G1.mapelAkses.includes('Matematika'),fb.store.sagu_users.G1.mapelAkses);
  T('S1: rapor yang sudah terbit (snapshot) TIDAK diubah',fb.store.sagu_rapor.r1.rows[0].mapel==='Matematika');
  T('S1: jurnal tertunda bersih',(fb.store.sagu_pengaturan.utama.sinkronTertunda||[]).length===0,fb.store.sagu_pengaturan.utama.sinkronTertunda);
  // nama kembar & hapus yang masih dipakai
  let e1='';try{await X.DB.update('mapel','m1',{nama:'matematika  wajib'})}catch(e){e1=e.message}T('nama mapel kembar ditolak',/sudah dipakai/.test(e1),e1);
  e1='';try{await X.DB.add('mapel',{nama:'IPA',kategori:'Mata Pelajaran'})}catch(e){e1=e.message}T('tambah mapel bernama kembar ditolak',/sudah dipakai/.test(e1),e1);
  e1='';try{await X.DB.remove('mapel','m0')}catch(e){e1=e.message}T('hapus mapel yang masih dipakai ditolak (dengan daftar pemakai)',/Tidak dapat dihapus: masih dipakai di .*(nilai|presensi)/.test(e1),e1);
  await X.DB.add('mapel',{nama:'Mapel Sementara',kategori:'Mata Pelajaran'},'mtmp');await X.DB.remove('mapel','mtmp');T('mapel yang tidak dipakai boleh dihapus',!fb.store.sagu_mapel.mtmp);
  // ---------- SKENARIO 2: ubah nama guru ----------
  await X.DB.update('guru','g1',{nama:'Guru Satu Baru'});
  const GK=['penugasan','jadwal','jadwal_draf','presensi','nilai','jurnal','catatan','piket'];
  T('S2: akun (profil) users',fb.store.sagu_users.G1.nama==='Guru Satu Baru');
  T('S2: tidak tersisa nama guru lama di penugasan/jadwal/presensi/nilai/jurnal/catatan/piket',GK.every(c=>all(c).filter(x=>x.guruId==='G1').every(x=>x.guru===undefined||x.guru==='Guru Satu Baru')),GK.map(c=>all(c).filter(x=>x.guruId==='G1'&&x.guru==='Guru Satu').length));
  T('S2: nama wali pada kelas VII A',fb.store.sagu_kelas.VII_A.wali==='Guru Satu Baru');
  T('S2: hapus guru yang punya riwayat ditolak',await X.DB.remove('guru','g1').then(()=>false,e=>/Tidak dapat dihapus/.test(e.message)));
  // ---------- SKENARIO 3: ubah nama siswa ----------
  const kelasSebelum=all('nilai').filter(x=>x.nis==='1001').map(x=>x.kelas).join();
  await X.DB.update('siswa','1001',{nama:'Siswa Satu Baru'});
  const REC=['presensi','nilai','catatan','pelanggaran'];
  T('S3: nama baru pada presensi/nilai/catatan/pelanggaran',REC.every(c=>all(c).filter(x=>x.nis==='1001').length>0&&all(c).filter(x=>x.nis==='1001').every(x=>x.nama==='Siswa Satu Baru')),REC.map(c=>all(c).filter(x=>x.nis==='1001'&&x.nama!=='Siswa Satu Baru').length));
  T('S3: kelas pada catatan tidak berubah',all('nilai').filter(x=>x.nis==='1001').map(x=>x.kelas).join()===kelasSebelum);
  T('S3: akun orang tua & binaan memakai nama baru',fb.store.sagu_users.O1.anak[0].nama==='Siswa Satu Baru'&&all('penugasan').find(x=>x.id==='w9').nama==='Siswa Satu Baru');
  T('S3: pencocokan catatan lewat NIS tetap berlaku walau nama lama tersisa',X.samaSiswa({nis:'1001',nama:'Siswa 1'},{nis:'1001',nama:'Siswa Satu Baru'})&&!X.samaSiswa({nis:'1002',nama:'Siswa Satu Baru'},{nis:'1001',nama:'Siswa Satu Baru'}));
  T('S3: rapor terbit tidak diubah',fb.store.sagu_rapor.r1.nama==='Siswa 1');
  // ---------- SKENARIO 4: pindah kelas VII A -> VII B ----------
  const nilaiLama=all('nilai').filter(x=>x.nis==='1001').length,presLama=all('presensi').filter(x=>x.nis==='1001').length;
  await X.DB.update('siswa','1001',{kelas:'VII B'});
  const sw=fb.store.sagu_siswa['1001'];
  T('S4: kelas siswa kini VII B + kelasId',sw.kelas==='VII B'&&sw.kelasId==='VII_B',sw);
  T('S4: riwayat kelas tercatat (VII A) di dokumen siswa',Array.isArray(sw.riwayatKelas)&&sw.riwayatKelas.length===1&&sw.riwayatKelas[0].kelas==='VII A'&&sw.riwayatKelas[0].ta==='2026/2027',sw.riwayatKelas);
  T('S4: riwayat pembelajaran lama TETAP di VII A (jumlah sama, kelas tidak ditimpa)',all('nilai').filter(x=>x.nis==='1001').length===nilaiLama&&all('presensi').filter(x=>x.nis==='1001').length===presLama&&all('nilai').filter(x=>x.nis==='1001').every(x=>x.kelas==='VII A')&&all('presensi').filter(x=>x.nis==='1001').every(x=>x.kelas==='VII A'));
  T('S4: relasi aktif ikut pindah (binaan & akun orang tua)',all('penugasan').find(x=>x.id==='w9').kelas==='VII B'&&fb.store.sagu_users.O1.anak[0].kelas==='VII B');
  const dB=(await X.siswaKelas('VII B')).map(s=>s.nis),dA=(await X.siswaKelas('VII A')).map(s=>s.nis);
  T('S4: daftar aktif: ada di VII B, tidak lagi di VII A',dB.includes('1001')&&!dA.includes('1001'));
  await X.DB.update('siswa','1001',{kelas:'VII A'});T('S4: pindah balik menambah riwayat (2 entri), catatan lama tetap',fb.store.sagu_siswa['1001'].riwayatKelas.length===2&&all('nilai').filter(x=>x.nis==='1001').every(x=>x.kelas==='VII A'));
  await X.DB.update('siswa','1001',{kelas:'VII B'});
  e1='';try{await X.DB.remove('siswa','1001')}catch(e){e1=e.message}T('hapus siswa yang punya riwayat ditolak',/Tidak dapat dihapus/.test(e1),e1);
  // ---------- SKENARIO 5: cache ----------
  const sesi={};Object.keys(w.sessionStorage).forEach(k=>sesi[k]=w.sessionStorage.getItem(k));
  await w.pindah('http://localhost/ADMIN/data-master/guru.html');await settle(w,700);
  const namaGuru=w.document.getElementById('tb').textContent;T('S5: halaman lain (Data Guru) langsung memuat nama baru tanpa muat ulang',namaGuru.includes('Guru Satu Baru')&&!/Guru Satu(?! Baru)/.test(namaGuru),namaGuru.slice(0,80));
  await w.pindah('http://localhost/ADMIN/data-master/mapel.html');await settle(w,700);
  T('S5: halaman Mapel menampilkan nama baru',w.document.getElementById('tb').textContent.includes('Matematika Wajib')&&!/Matematika(?! Wajib)/.test(w.document.getElementById('tb').textContent));
  // muat penuh (F5 / tab baru) dengan sessionStorage yang sama
  const d2=new JSDOM(fs.readFileSync(path.join(root,'ADMIN/data-master/mapel.html'),'utf8'),{url:'http://localhost/ADMIN/data-master/mapel.html',resources:new Loader(),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole(),beforeParse(x){x.firebase=fb.fb;for(const k in sesi)x.sessionStorage.setItem(k,sesi[k]);x.fetch=async()=>({ok:false});x.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});x.scrollTo=()=>{};x.alert=()=>{}}});
  await sleep(900);T('S5: muat penuh dengan cache sesi (bukan F5): tetap nama baru, tidak ada nama lama',d2.window.document.getElementById('tb').textContent.includes('Matematika Wajib')&&!/Matematika(?! Wajib)/.test(d2.window.document.getElementById('tb').textContent));d2.window.close();
  // guru: profil sesudah muat ulang memuat penugasan baru
  const fg=makeFirebase(fb.store,'G1',{enforce:true});const og=await open('dashboard-guru.html','G',fg);await settle(og.w,800);og.w.eval("window.__t={get ME(){return ME},DB,Rel}");const G=og.w.__t;
  T('S5: guru (muat segar) memakai nama guru & mapel baru di profil/hak akses',G.ME.nama==='Guru Satu Baru'&&G.ME.pairs.includes('VII A|Matematika Wajib')&&!G.ME.pairs.some(p=>/\|Matematika$/.test(p)),[G.ME.nama,G.ME.pairs]);
  const gp=(await G.DB.list('mapel')).map(x=>x.nama);T('S5: guru melihat daftar mapel miliknya dengan nama baru',gp.includes('Matematika Wajib'),gp);
  await og.w.eval("(async()=>{await fs.collection('nilai').doc('g1x').set({kelas:'VII A',mapel:'Matematika Wajib',nis:'1002',nilai:88,guruId:'G1'})})()");await sleep(100);
  T('guru menulis: ID dibubuhkan dengan nama master terbaru',fg.store.sagu_nilai.g1x.mapelId==='m0'&&fg.store.sagu_nilai.g1x.kelasId==='VII_A',fg.store.sagu_nilai.g1x);og.dom.window.close();
  // ---------- kegagalan sebagian + jurnal tertunda + lanjutkan ----------
  fb.store.sagu_nilai.bad={kelas:'VII A',mapel:'IPA',nis:'1003',nilai:'tujuh puluh',guruId:'G1',ta:'2026/2027',sem:'Ganjil'};
  e1='';try{await X.DB.update('mapel','m1',{nama:'IPA Terpadu'})}catch(e){e1=e.message}
  T('gagal sebagian: pesan jelas, nama master tetap tersimpan',/Nama tersimpan, tetapi 1 dokumen/.test(e1)&&fb.store.sagu_mapel.m1.nama==='IPA Terpadu',e1);
  T('gagal sebagian: tugas tercatat di jurnal tertunda',(fb.store.sagu_pengaturan.utama.sinkronTertunda||[]).length===1&&fb.store.sagu_pengaturan.utama.sinkronTertunda[0].baru==='IPA Terpadu');
  T('gagal sebagian: dokumen lain tetap diperbarui',all('penugasan').some(x=>x.mapel==='IPA Terpadu')&&all('jadwal').some(x=>x.mapel==='IPA Terpadu')&&fb.store.sagu_nilai.bad.mapel==='IPA');
  fb.store.sagu_nilai.bad.nilai=70;const hl=await X.Sinkron.lanjutkanTertunda();
  T('lanjutkan: selesai, jurnal bersih, dokumen terakhir tersinkron',hl.gagal.length===0&&fb.store.sagu_nilai.bad.mapel==='IPA Terpadu'&&(fb.store.sagu_pengaturan.utama.sinkronTertunda||[]).length===0,[hl,fb.store.sagu_pengaturan.utama.sinkronTertunda]);
  // ---------- migrasi data lama ----------
  fb.store.sagu_nilai.yat={kelas:'VII A',mapel:'IPS-salah-ketik',nis:'1004',nilai:60,guruId:'G1',ta:'2026/2027',sem:'Ganjil'};
  fb.store.sagu_nilai.mis={kelas:'VII A',mapel:'IPA lama',mapelId:'m1',nis:'1004',nilai:60,guruId:'G1',ta:'2026/2027',sem:'Ganjil'};
  const lap=await X.Sinkron.periksa();
  T('migrasi: laporan mendeteksi catatan tanpa ID & yatim (tidak ada di master)',lap.perbaikan.length>0&&lap.yatimMapel['IPS-salah-ketik']===1,[lap.perbaikan.length,lap.yatimMapel]);
  const hs=await X.Sinkron.selaraskan(lap);
  T('migrasi: ID dilengkapi, nama diselaraskan dengan master, yatim tidak diubah',hs.gagal.length===0&&fb.store.sagu_nilai.mis.mapel==='IPA Terpadu'&&fb.store.sagu_nilai.yat.mapel==='IPS-salah-ketik'&&!fb.store.sagu_nilai.yat.mapelId&&all('nilai').filter(x=>x.mapel&&x.mapel!=='IPS-salah-ketik').every(x=>x.mapelId&&x.kelasId),hs);
  const lap2=await X.Sinkron.periksa();T('migrasi idempoten: periksa ulang tidak ada lagi yang perlu ditulis',lap2.perbaikan.length===0,lap2.perbaikan.length);
  // ---------- kartu Pemeliharaan (UI): periksa, tolak tanpa cadangan, lengkapi, lanjutkan ----------
  { const S2=seed();S2.sagu_nilai.legacy={kelas:'VII A',mapel:'Matematika',nis:'1002',nilai:75,guruId:'G1',ta:'2026/2027',sem:'Ganjil'};S2.sagu_nilai.yatim={kelas:'VII A',mapel:'Mapel Hantu',nis:'1002',nilai:70,guruId:'G1',ta:'2026/2027',sem:'Ganjil'};
    const f2=makeFirebase(S2,'A1',{enforce:true});const o=await open('ADMIN/pengaturan/pemeliharaan.html','A',f2);await settle(o.w,800);const D=o.w.document,Q=id=>D.getElementById(id);
    Q('m5a').click();await settle(o.w,700);T('UI periksa: laporan menampilkan "perlu ID" dan mapel yatim',/perlu ID/.test(Q('h5').textContent)&&/Mapel Hantu/.test(Q('h5').textContent),Q('h5').textContent.slice(0,120));
    const w0=f2.stats.writes;Q('m5b').click();await settle(o.w,300);T('UI lengkapi ditolak tanpa cadangan, 0 tulis',/DITOLAK/.test(Q('h5').textContent)&&f2.stats.writes===w0);
    o.w.eval("LS.set('cadangan_terakhir',String(Date.now()))");Q('m5b').click();await settle(o.w,1500);
    T('UI lengkapi: ID dibubuhkan pada catatan lama, yatim tidak disentuh',f2.store.sagu_nilai.legacy.mapelId==='m0'&&f2.store.sagu_nilai.legacy.kelasId==='VII_A'&&!f2.store.sagu_nilai.yatim.mapelId&&f2.store.sagu_nilai.yatim.mapel==='Mapel Hantu',Q('h5').textContent.slice(0,160));
    T('UI lengkapi: nilai & kelas historis tidak berubah',f2.store.sagu_nilai.legacy.nilai===75&&f2.store.sagu_nilai.legacy.kelas==='VII A');
    Q('m5c').click();await settle(o.w,500);T('UI lanjutkan tertunda saat kosong: aman',/Semua sinkronisasi selesai/.test(Q('h5').textContent),Q('h5').textContent);
    o.dom.window.close()}
  console.log('galat halaman:',[...new Set(errors)].slice(0,5));console.log(`SINKRON: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='depan'){
  let bad=0;for(const p of ['index.html','login.html','orangtua.html']){const fb=makeFirebase(seed(),null);const {dom,w,errors}=await open(p,'A',fb);await settle(w,700);
   const body=w.document.body.textContent.trim().length;if(errors.length||body<20){bad++;console.log('MASALAH',p,body,[...new Set(errors)].slice(0,4))}else console.log('ok',p,'reads',fb.stats.reads);dom.window.close()}
  process.exit(bad?1:0)}
 if(mode=='jurnal'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),NAMA=['minggu','senin','selasa','rabu','kamis','jumat','sabtu'];
  const hari=n=>{const o=[];for(let i=n;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);o.push(d)}return o};
  const S=seed();
  const tgLibur=iso((()=>{const d=new Date();d.setDate(d.getDate()-3);return d})());S.sagu_kalender.libur3={tanggal:tgLibur,jenis:'Libur',ket:'Uji'};
  const libur=new Set(Object.values(S.sagu_kalender).filter(k=>/^Libur/.test(k.jenis)).map(k=>k.tanggal));
  S.sagu_presensi={pr1:{tanggal:tgLibur,kelas:'VII A',mapel:'Matematika',nis:'1001',nama:'Siswa 1',status:'Hadir',guruId:'G1',ta:'2026/2027',sem:'Ganjil'}};   // satu presensi di hari libur (di luar jadwal)
  // dua jurnal kelas sudah diisi (VII A Matematika) pada dua hari kerja terakhir yang bukan libur
  const kerja=hari(10).filter(d=>d.getDay()>0&&d.getDay()<6&&!libur.has(iso(d))&&iso(d)!==iso(new Date())).slice(-2);S.sagu_jurnal={};
  kerja.forEach((d,i)=>S.sagu_jurnal['jf'+i]={jenis:'kelas',tanggal:iso(d),kelas:'VII A',mapel:'Matematika',jam:'07.00-08.20',guruId:'G1',guru:'Guru Satu',kegiatan:'x',ta:'2026/2027',sem:'Ganjil'});
  const sudah=new Set(kerja.map(d=>iso(d)));
  const harapan=n=>hari(n).filter(d=>d.getDay()>0&&d.getDay()<6&&!libur.has(iso(d))).reduce((a,d)=>a+3-(sudah.has(iso(d))?1:0),0);
  // ===== ADMIN: Monitoring Jurnal =====
  const fa=makeFirebase(S,'A1',{enforce:true});const oa=await open('ADMIN/monitoring/monitoring-jurnal.html','A',fa);await settle(oa.w,1000);
  const rowsA=[...oa.w.document.querySelectorAll('#tugas tbody tr')];
  const totalA=hari(62).filter(d=>d.getDay()>0&&d.getDay()<6&&!libur.has(iso(d))).length*3;
  T('admin: tabel pengisian memuat semua jam dari Jadwal (62 hari, tanpa libur)',rowsA.length===totalA,[rowsA.length,totalA]);
  T('admin: 2 jam berstatus Hadir (jurnal sudah diisi), sisanya Belum diisi / Tidak masuk',rowsA.filter(r=>/Hadir/.test(r.lastElementChild.textContent)).length===2,rowsA.filter(r=>/Hadir/.test(r.lastElementChild.textContent)).length);
  T('admin: tidak membaca koleksi jurnal_tugas',!fa.stats.byCol.sagu_jurnal_tugas);
  T('admin: halaman tanpa galat (kotak polling 60 dtk sudah tidak ada)',oa.errors.length===0&&!oa.w.document.getElementById('oto'),oa.errors.slice(0,3));
  oa.w.eval("window.__t={JurnalJadwal}");const setAdmin=(await oa.w.__t.JurnalJadwal.tugas({hari:30,guruId:'G1'})).filter(t=>t.status!=='Terisi').map(t=>t.tanggal+'|'+t.kelas+'|'+t.mapel).sort().join();
  oa.dom.window.close();
  // ===== GURU: halaman Jurnal =====
  const fg=makeFirebase(S,'G1',{enforce:true});const og=await open('GURU/pembelajaran/jurnal.html','G',fg);await settle(og.w,1000);
  const D=og.w.document;D.querySelector('.tab button[data-t=kelas]').click();await settle(og.w,200);
  const btn=D.getElementById('cj');const n30=harapan(30)+1;   // +1: presensi di hari libur (sumber Presensi)
  T('guru: tombol "Jurnal belum diisi" menampilkan jumlah dari jadwal',new RegExp('\\('+n30+'\\)').test(btn.textContent),[btn.textContent,n30]);
  btn.click();await settle(og.w,200);const tombol=[...D.querySelectorAll('#cp button[data-t]')];
  T('guru: panel memuat semua jam belum diisi (30 hari) = '+n30,tombol.length===n30,tombol.length);
  T('guru: hari libur tidak dihitung dari Jadwal (hanya presensi yang nyata di hari itu)',tombol.filter(b=>b.dataset.t===tgLibur).length===1&&/Presensi/.test(tombol.find(b=>b.dataset.t===tgLibur).closest('tr').textContent));
  T('guru: bagian dari Jadwal sama persis dengan yang dihitung admin untuk guru itu (satu sumber)',tombol.filter(b=>/Jadwal/.test(b.closest('tr').textContent)).map(b=>b.dataset.t+'|'+b.dataset.k+'|'+b.dataset.m).sort().join()===setAdmin);
  T('guru: tidak membaca koleksi jurnal_tugas',!fg.stats.byCol.sagu_jurnal_tugas);
  // Isi jurnal -> formulir terisi dari jadwal
  const pilih=tombol.find(b=>b.dataset.k==='VII B')||tombol[0];pilih.click();await settle(og.w,400);
  T('guru: tombol Isi membuka formulir dengan tanggal dari jadwal',D.getElementById('fm').style.display!=='none'&&D.getElementById('j_t').value===pilih.dataset.t,[D.getElementById('j_t').value,pilih.dataset.t]);
  T('guru: kelas, mapel, jam sudah terpilih di formulir',D.getElementById('j_sl').value===pilih.dataset.k+'|'+pilih.dataset.m+'|'+pilih.dataset.j,[D.getElementById('j_sl').value,pilih.dataset.k+'|'+pilih.dataset.m+'|'+pilih.dataset.j]);
  T('guru: tetap di tab Jurnal Kelas',D.querySelector('.tab button.on').dataset.t==='kelas');
  T('guru: halaman tanpa galat',og.errors.length===0,og.errors.slice(0,3));
  og.dom.window.close();
  // simulasi guru menyimpan jurnal untuk slot itu -> semua tampilan ikut berubah
  fg.store.sagu_jurnal.jbaru={jenis:'kelas',tanggal:pilih.dataset.t,kelas:pilih.dataset.k,mapel:pilih.dataset.m,jam:pilih.dataset.j,guruId:'G1',guru:'Guru Satu',kegiatan:'y',ta:'2026/2027',sem:'Ganjil'};
  const og2=await open('GURU/pembelajaran/jurnal.html','G',fg);await settle(og2.w,1000);og2.w.document.querySelector('.tab button[data-t=kelas]').click();await settle(og2.w,200);
  T('guru: setelah jurnal diisi, jumlah belum diisi berkurang 1',new RegExp('\\('+(n30-1)+'\\)').test(og2.w.document.getElementById('cj').textContent),og2.w.document.getElementById('cj').textContent);
  og2.dom.window.close();
  // ===== GURU: dashboard =====
  const od=await open('dashboard-guru.html','G',fg);await settle(od.w,1000);
  const wr=od.w.document.getElementById('wr').textContent,mm=wr.match(/(\d+) Jurnal Kelas dari jadwal belum diisi/);
  const kemarin=hari(7).filter(d=>iso(d)!==iso(new Date())&&d.getDay()>0&&d.getDay()<6&&!libur.has(iso(d))).reduce((a,d)=>a+3-((sudah.has(iso(d))||(iso(d)===pilih.dataset.t&&1))?1:0)*(sudah.has(iso(d))||iso(d)===pilih.dataset.t?1:0),0);
  T('dashboard guru: pengingat jurnal kelas belum diisi tampil dengan tautan',!!mm&&/jurnal\.html/.test(od.w.document.getElementById('wr').innerHTML),wr.slice(0,120));
  T('dashboard guru: jumlah = 7 hari terakhir tanpa hari ini',!!mm&&+mm[1]===kemarin||(!!mm&&Math.abs(+mm[1]-kemarin)<=0),[mm&&mm[1],kemarin]);
  T('dashboard guru tanpa galat',od.errors.length===0,od.errors.slice(0,3));od.dom.window.close();
  console.log(`JURNAL: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='hemat'){
  let ok=0,gagal=0;const T=(n,c,i)=>{c?ok++:(gagal++,console.log('GAGAL:',n,i??''))};
  const ta='2026/2027',sem='Ganjil';
  // ---- data kecil terkontrol: presensi model BARU (rows) + satu dokumen model LAMA
  const S=seed();S.sagu_presensi={
   m1:{tanggal:'2026-08-03',pid:'a',kelas:'VII A',mapel:'Matematika',pertemuan:1,guruId:'G1',ta,sem,rows:[{nis:'1001',nama:'S1',status:'Hadir'},{nis:'1002',nama:'S2',status:'Hadir'},{nis:'1003',nama:'S3',status:'Sakit'}]},
   m2:{tanggal:'2026-08-04',pid:'b',kelas:'VII A',mapel:'Matematika',pertemuan:1,guruId:'G1',ta,sem,rows:[{nis:'1001',nama:'S1',status:'Hadir'},{nis:'1002',nama:'S2',status:'Izin'},{nis:'1003',nama:'S3',status:'Alpa'}]},
   m3:{tanggal:'2026-08-05',pid:'c',kelas:'VII B',mapel:'Matematika',pertemuan:1,guruId:'G1',ta,sem,rows:[{nis:'1023',nama:'S23',status:'Hadir'}]},
   l1:{tanggal:'2026-08-06',kelas:'VII A',mapel:'Matematika',nis:'1001',nama:'S1',status:'Hadir',guruId:'G1',ta,sem}};   // format lama
  const fb=makeFirebase(S,'A1');const {dom,w,errors}=await open('dashboard-admin.html','A',fb);await settle(w,900);
  const p0=fb.stats.byCol.sagu_presensi||0,n0=fb.stats.byCol.sagu_nilai||0;   // bacaan tahap 1 (sebelum pengujian lain)
  w.eval("window.__t={DB,Memo,ratakanPresensi,presensiEfektif,Dash}");const X=w.__t,D=w.document;
  const flat=X.ratakanPresensi(Object.entries(S.sagu_presensi).map(([id,d])=>({id,...d})));
  T('ratakanPresensi: 3 dokumen baru (3+3+1 baris) + 1 dokumen lama = 8 baris per siswa',flat.length===8&&flat.filter(x=>x.status==='Hadir').length===5,[flat.length,flat.map(x=>x.status).join()]);
  const ef=await X.presensiEfektif(()=>true);T('presensiEfektif (dipakai rapor/laporan) meratakan model baru',ef.length===8,ef.length);
  const efk=await X.presensiEfektif(()=>true,'VII B');T('presensiEfektif per kelas hanya membaca kelas itu',efk.length===1&&efk[0].nis==='1023',efk.length);
  // ---- dasbor admin: tahap 1 murah, statistik atas permintaan
  T('dasbor admin: kartu statistik berat belum dihitung & ada tombol "Muat statistik lengkap"',!!D.getElementById('ms')&&/Kehadiran—/.test(D.getElementById('cards').textContent.replace(/\s/g,'')),D.getElementById('cards').textContent.replace(/\s+/g,' ').slice(0,120));
  T('dasbor admin: tahap 1 tidak membaca presensi & nilai',p0===0&&n0===0,[p0,n0]);
  D.getElementById('ms').click();await settle(w,600);
  T('dasbor admin: setelah tombol, Kehadiran = 5 Hadir dari 8 baris (63%) memakai model baru + lama',/Kehadiran\s*63%/.test(D.getElementById('cards').textContent.replace(/\s+/g,' ')),D.getElementById('cards').textContent.replace(/\s+/g,' ').slice(0,160));
  T('dasbor admin: tombol hilang setelah dimuat',!D.getElementById('msk'));
  // ---- cache hangat: dasbor menghitung langsung, 0 baca tambahan
  const r0=fb.stats.reads;await X.Dash();await settle(w,500);
  T('dasbor admin dengan data sudah di cache: statistik langsung tampil tanpa tombol',!D.getElementById('ms')&&/Kehadiran\s*63%/.test(D.getElementById('cards').textContent.replace(/\s+/g,' ')),D.getElementById('cards').textContent.replace(/\s+/g,' ').slice(0,120));
  T('dasbor admin dengan cache hangat: bacaan tambahan sangat kecil',fb.stats.reads-r0<40,fb.stats.reads-r0);
  T('dasbor tanpa galat',errors.length===0,[...new Set(errors)].slice(0,3));dom.window.close();
  // ---- skala besar: bacaan dasbor & monitoring nilai
  const B=seed();const kls=['VII A','VII B','VIII A','VIII B'];B.sagu_nilai={};let c=0;
  for(let g=0;g<4;g++)for(let i=0;i<500;i++){const k=kls[i%4];B.sagu_nilai['n'+(c++)]={kelas:k,mapel:'Matematika',jenis:'Formatif',tp:'x',nis:'1001',nama:'Siswa 1',nilai:70,guruId:'G'+g,ta,sem}}
  B.sagu_presensi={};for(let i=0;i<800;i++)B.sagu_presensi['p'+i]={tanggal:'2026-08-0'+(1+i%8),pid:'x'+i,kelas:kls[i%4],mapel:'Matematika',guruId:'G1',ta,sem,rows:[{nis:'1001',nama:'S1',status:'Hadir'}]};
  const nVIIA=Object.values(B.sagu_nilai).filter(x=>x.kelas==='VII A').length,nSemua=Object.keys(B.sagu_nilai).length;
  const f2=makeFirebase(B,'A1');const o2=await open('dashboard-admin.html','A',f2);await settle(o2.w,900);
  T('skala besar: dasbor admin membaca jauh lebih sedikit dari seluruh nilai+presensi ('+(nSemua+800)+')',f2.stats.reads<(nSemua+800)*0.4,f2.stats.reads);o2.dom.window.close();
  const f3=makeFirebase(B,'A1');const o3=await open('ADMIN/monitoring/monitoring-nilai.html','A',f3);await settle(o3.w,700);
  const base3=f3.stats.byCol.sagu_nilai||0;const sel=o3.w.document.getElementById('kl');sel.value='VII A';sel.dispatchEvent(new o3.w.Event('change'));
  const go=o3.w.document.getElementById('go')||o3.w.document.getElementById('tp');if(go)go.click();await settle(o3.w,900);
  const baca=(f3.stats.byCol.sagu_nilai||0)-base3;
  T('monitoring nilai: memilih satu kelas hanya membaca nilai kelas itu ('+nVIIA+'), bukan seluruh sekolah ('+nSemua+')',baca>0&&baca<=nVIIA,[baca,nVIIA,nSemua]);
  T('monitoring nilai tanpa galat',o3.errors.length===0,o3.errors.slice(0,3));o3.dom.window.close();
  // ---- DB.list per kelas: sama dengan menyaring seluruhnya
  const f4=makeFirebase(B,'A1');const o4=await open('dashboard-admin.html','A',f4);await settle(o4.w,600);o4.w.eval("window.__t={DB}");
  const per=await o4.w.__t.DB.list('nilai',{kelas:'VII A'}),semuaN=await o4.w.__t.DB.list('nilai');
  T('DB.list per kelas = hasil saring dari seluruhnya (kesetaraan)',JSON.stringify(per.map(x=>x.id).sort())===JSON.stringify(semuaN.filter(x=>x.kelas==='VII A').map(x=>x.id).sort()),[per.length]);o4.dom.window.close();
  console.log(`HEMAT: ${ok} lulus, ${gagal} gagal`);process.exit(gagal?1:0)}
 if(mode=='dbg'){
  const fb=makeFirebase(seed(),'A1');const {dom,w,errors}=await open('dashboard-admin.html','A',fb);await settle(w,500);
  console.log([...w.document.scripts].map(x=>x.src).join('\n'));
  await w.pindah('http://localhost/ADMIN/akademik/jadwal.html');await settle(w,500);
  console.log('---');console.log([...w.document.scripts].map(x=>x.src+'  | attr='+x.getAttribute('src')).slice(4).join('\n'));console.log(errors);process.exit(0)}
 if(mode=='spa'){
  const out={};
  for(const role of ['A','G','O']){
   const fb=makeFirebase(seed(),ROLEPAGES[role].uid);
   const pages=htmls(role);const {dom,w,errors}=await open(ROLEPAGES[role].dash,role,fb);await settle(w,500);
   const dashReads=fb.stats.reads;let bad=[];
   for(const rel of pages){const before=fb.stats.reads,e0=errors.length;
    try{await w.pindah('http://localhost/'+rel)}catch(e){errors.push('pindah gagal '+e.message)}
    await settle(w,450);
    const main=w.document.getElementById('main');
    if(errors.length>e0||!main||main.textContent.trim().length<5)bad.push(rel+' :: '+errors.slice(e0).slice(0,2).join(' | '));
   }
   out[role]={halaman:pages.length,readsDashboard:dashReads,readsTotal:fb.stats.reads,writes:fb.stats.writes,bermasalah:bad,topKoleksi:Object.entries(fb.stats.byCol).sort((a,b)=>b[1]-a[1]).slice(0,6)};
   dom.window.close()}
  console.log(JSON.stringify(out,null,1));process.exit(Object.values(out).some(v=>v.bermasalah.length)?1:0)}
})().catch(e=>{console.error('HARNESS',e);process.exit(1)});
