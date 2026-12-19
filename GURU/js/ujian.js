/* SAKTI - Ujian Guru.
   Sumber soal: (1) Bank Soal manual (bank_soal): disalin ke ujian/<id>/soal, kunci privat di ujian/<id>/kunci/privat.
                (2) Paket DOCX Google Drive (bank_soal_paket): ujian hanya menyimpan soalFile/soalSumber/soalPaketId;
                    siswa membaca DOCX langsung (gambar, PG kompleks, benar/salah, menjodohkan), dinilai otomatis.
   Soal dicocokkan per TINGKAT + mapel, jadi soal kelas VII bisa dipakai di VII A maupun VII B.
   Daftar Ujian dan Hasil Ujian digabung: "Lihat hasil" membuka tabel hasil di halaman yang sama (tanpa pindah halaman).
   Hemat kuota: cache bermasa berlaku (daftar ujian, bank soal, paket, hasil),
   perubahan lokal setelah tulis (tanpa baca ulang), tombol "Muat ulang" untuk paksa baca dari server. */
window.SAKTIUjianGuru=(()=>{
 const $=id=>document.getElementById(id), col=id=>fs.collection('ujian').doc(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KOLEKSI_PAKET='bank_soal_paket';
 const TTL=2*60*1000, TTL_BANK=5*60*1000; /* masa berlaku cache */
 let exams=[],examsT=0,bank=[],paketList=[],pool=[],mode='daftar';
 let allBank=null,allPaket=null,bankT=0; /* cache seluruh bank soal + paket (difilter lokal per kelas/mapel) */
 const cacheHasil={}; /* id ujian -> {t,e,docx,Q,K,subs} */
 const dt=v=>v?.toDate? v.toDate():v?new Date(v):null;
 const fmt=v=>{const d=dt(v);return d&&!isNaN(d)?d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'-'};
 const pairs=()=> (ME.pairs||[]).map(s=>{const [kelas,mapel]=s.split('|');return {kelas,mapel,key:s}});
 const cocok=(x,pair)=>{const [kelas,mapel]=pair.split('|');return x.mapel===mapel&&String(tingkat(x.kelas))===String(tingkat(kelas))};
 const css=`<style>
 .uj-wrap{display:grid;gap:15px}.uj-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.uj-field{display:grid;gap:6px}.uj-field.full{grid-column:1/-1}.uj-field label{font-weight:600;font-size:13px}.uj-field input,.uj-field select,.uj-field textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--nm-line);border-radius:10px;background:var(--nm-card);color:var(--nm-text);font:inherit}.uj-list{display:grid;gap:12px}.uj-card{padding:15px;border:1px solid var(--nm-line);border-radius:14px;background:var(--nm-card);display:grid;gap:10px}.uj-meta{display:flex;gap:8px;flex-wrap:wrap;color:var(--nm-muted);font-size:12px}.uj-pill{border-radius:30px;background:var(--nm-bg);padding:4px 9px;font-size:12px}.uj-actions{display:flex;gap:8px;flex-wrap:wrap}.uj-muted{color:var(--nm-muted);font-size:13px}.uj-q{padding:12px;border:1px solid var(--nm-line);border-radius:12px;display:grid;gap:8px}.uj-choice{display:flex;gap:8px;align-items:flex-start}.uj-choice input{width:auto}.uj-note{padding:12px;border-radius:10px;background:var(--nm-bg);font-size:12px;color:var(--nm-muted)}
 .uj-wrap a.btn,.uj-wrap a.btn2{text-decoration:none;text-align:center}
 .uj-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
 .uj-kisi{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))}
 .uj-ujian{--w:#1d6fd1;display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:16px;background:var(--nm-card);border:1px solid rgba(127,127,127,.25);border-top:5px solid var(--w);box-shadow:6px 6px 14px rgba(30,50,90,.14)}
 .uj-ujian.draft{--w:#b7791f}.uj-ujian.selesai{--w:#6b7280}
 .uj-ujian h3{margin:0;font-size:19px;overflow-wrap:anywhere}
 .uj-label{font-size:12px;font-weight:700;border-radius:30px;padding:4px 11px;background:var(--w);color:#fff}
 .uj-jadwal{display:grid;gap:6px;padding:12px;border-radius:10px;background:rgba(127,127,127,.09);font-size:13px}
 .uj-kaki{margin-top:auto}.uj-kaki>*{flex:1 1 140px}
 .uj-hhead{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;padding:20px;border-radius:16px;background:var(--nm-card);border:1px solid rgba(127,127,127,.25);border-left:5px solid #1d6fd1;box-shadow:6px 6px 14px rgba(30,50,90,.12)}
 .uj-hhead h2{margin:0 0 8px;font-size:22px;overflow-wrap:anywhere}
 .uj-chips{display:flex;gap:8px;flex-wrap:wrap}.uj-chip{font-size:12px;font-weight:600;padding:5px 11px;border-radius:30px;background:rgba(29,111,209,.12);color:#1d6fd1}
 .uj-stats{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}
 .uj-stat{padding:14px 16px;border-radius:14px;background:var(--nm-card);border:1px solid rgba(127,127,127,.22);box-shadow:4px 4px 10px rgba(30,50,90,.10);display:grid;gap:4px}
 .uj-stat span{font-size:12px;color:var(--nm-muted);font-weight:600}.uj-stat b{font-size:24px;line-height:1.1}
 .uj-stat.hijau b{color:#15803d}.uj-stat.merah b{color:#dc2626}.uj-stat.kuning b{color:#b7791f}.uj-stat.biru b{color:#1d6fd1}
 .uj-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
 .uj-cari{flex:1 1 240px;max-width:360px;box-sizing:border-box;padding:10px 14px;border:1px solid var(--nm-line);border-radius:30px;background:var(--nm-card);color:var(--nm-text);font:inherit;font-size:13px}
 .uj-tabel-wrap{overflow:auto;max-height:68vh;border:1px solid rgba(127,127,127,.25);border-radius:16px;background:var(--nm-card);box-shadow:6px 6px 14px rgba(30,50,90,.12)}
 .uj-tabel{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;min-width:820px}
 .uj-tabel th,.uj-tabel td{padding:12px 14px;text-align:left;border-bottom:1px solid rgba(127,127,127,.18);vertical-align:middle}
 .uj-tabel th{position:sticky;top:0;z-index:1;background:var(--nm-bg);font-size:12px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:var(--nm-muted);white-space:nowrap;border-bottom:2px solid rgba(29,111,209,.35)}
 .uj-tabel tbody tr:nth-child(even) td{background:rgba(127,127,127,.05)}
 .uj-tabel tbody tr:hover td{background:rgba(29,111,209,.09)}
 .uj-tabel tbody tr:last-child td{border-bottom:0}
 .uj-tabel .c{text-align:center}
 .uj-sis{display:flex;align-items:center;gap:11px;min-width:190px}
 .uj-ava{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:14px;color:#fff}
 .uj-sis b{display:block;overflow-wrap:anywhere}.uj-sis small{color:var(--nm-muted)}
 .uj-st{display:inline-block;font-size:12px;font-weight:700;padding:4px 11px;border-radius:30px;text-transform:capitalize}
 .uj-st.ok{background:rgba(21,128,61,.15);color:#15803d}.uj-st.tunggu{background:rgba(183,121,31,.18);color:#b7791f}
 .uj-nilai{display:inline-block;min-width:52px;padding:6px 12px;border-radius:10px;font-weight:800;font-size:15px;text-align:center}
 .uj-nilai.tinggi{background:rgba(21,128,61,.16);color:#15803d}.uj-nilai.sedang{background:rgba(183,121,31,.18);color:#b7791f}.uj-nilai.rendah{background:rgba(220,38,38,.15);color:#dc2626}
 .uj-nilai.oto{background:transparent;border:1.5px dashed rgba(127,127,127,.6);color:var(--nm-text)}
 .uj-sub{display:block;margin-top:3px;font-size:11px;color:var(--nm-muted)}
 .uj-tabel .btn2{padding:8px 14px;white-space:nowrap;border-radius:10px}
 .uj-kosong{text-align:center;color:var(--nm-muted);padding:28px!important}
 @media(max-width:650px){.uj-grid{grid-template-columns:1fr}.uj-field.full{grid-column:auto}}
 </style>`;
 function shell(title,body,sub){$('main').innerHTML=css+`<div class="uj-wrap"><div><h1>${title}</h1><p class="uj-muted">${sub||'Pengelolaan ujian online SAKTI'}</p></div>${body}</div>`}

 /* Daftar ujian guru: dibaca sekali, lalu dipakai ulang selama cache berlaku (paksa=true -> baca dari server) */
 async function load(paksa){
  exams=await Memo.ambilTTL('guru:ujian-online:'+ME.uid,TTL,async()=>{
   const snap=await fs.collection('ujian').where('guruId','==',ME.uid).get();
   return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.dibuat?.toMillis?.()||0)-(a.dibuat?.toMillis?.()||0));
  },!!paksa,{deps:['ujian']});
  examsT=Date.now();
 }

 /* ---- sumber soal: bank manual + daftar paket DOCX (cache; filter per kelas/mapel dilakukan lokal) ---- */
 async function loadBank(pair){
  if(!allBank||Date.now()-bankT>TTL_BANK){
   allBank=await DB.list('bank_soal',{paksa:true});
   try{allPaket=await DB.list(KOLEKSI_PAKET,{paksa:true})}catch(e){console.error(e);allPaket=[]}
   bankT=Date.now();
  }
  bank=allBank.filter(x=>x.aktif!==false&&x.tipe!=='paket_docx'&&cocok(x,pair));
  paketList=allPaket.filter(x=>cocok(x,pair));
 }

 function card(e){
  const st=e.status||'draft',label={draft:'Draf',terbit:'Terbit',selesai:'Ditutup'}[st]||st;
  return `<article class="uj-ujian ${esc(st)}">
   <div class="uj-top"><b class="uj-meta">${esc(e.kelas)} · ${esc(e.mapel)}</b><span class="uj-label">${esc(label)}</span></div>
   <h3>${esc(e.judul)}</h3>
   <div class="uj-meta">📄 ${e.soalFile?esc(e.soalPaketNama||'Paket DOCX'):esc(e.jumlahSoal||0)+' soal'}</div>
   <div class="uj-jadwal"><span>🟢 Mulai: ${fmt(e.mulai)}</span><span>🔴 Selesai: ${fmt(e.selesai)}</span><span>⏱️ Durasi: ${esc(e.durasiMenit)} menit</span><span>📘 ${esc((e.tujuanNilai||'').replace(/\|$/,'').split('|').pop()||'Kolom nilai belum dipilih')}</span></div>
   <div class="uj-actions uj-kaki"><button class="btn2" data-detail="${esc(e.id)}">Lihat hasil</button>${st==='draft'?`<button class="btn" data-publish="${esc(e.id)}">Terbitkan</button>`:''}${st==='terbit'?`<button class="btn2" data-close="${esc(e.id)}">Tutup ujian</button>`:''}</div></article>`;
 }
 async function daftar(paksa){await load(paksa);tampilDaftar()}
 function tampilDaftar(){
  shell('Daftar Ujian',`<div class="uj-top"><span class="uj-muted">${exams.length} ujian</span><div class="uj-actions"><button class="btn2" id="uj-reload" type="button">↻ Muat ulang</button><a class="btn" href="buat-ujian.html">+ Buat Ujian</a></div></div><div id="uj-list" class="uj-kisi">${exams.length?exams.map(card).join(''):'<div class="card uj-muted">Belum ada ujian. Buat ujian dari Bank Soal.</div>'}</div>`,'Kelola ujian dan lihat hasilnya di halaman ini');
  $('uj-reload').onclick=async()=>{try{await daftar(true);toast('Daftar ujian dimuat ulang.')}catch(err){toast('Gagal: '+err.message,false)}};
  $('uj-list').onclick=async ev=>{const p=ev.target.closest('[data-publish]'),c=ev.target.closest('[data-close]'),d=ev.target.closest('[data-detail]');
   try{
    if(p){const e=exams.find(x=>x.id===p.dataset.publish);if(!e) return;if(!(await SAKTIUI.confirm('Terbitkan ujian ini? Siswa di kelas '+e.kelas+' akan dapat melihatnya.')))return;await col(e.id).update({status:'terbit',diterbitkan:firebase.firestore.FieldValue.serverTimestamp()});e.status='terbit';toast('Ujian diterbitkan.');tampilDaftar()}
    else if(c){const e=exams.find(x=>x.id===c.dataset.close);await col(c.dataset.close).update({status:'selesai'});if(e)e.status='selesai';toast('Ujian ditutup.');tampilDaftar()}
    else if(d){await hasil(false,d.dataset.detail)} /* tampil di halaman yang sama */
   }catch(err){toast('Gagal: '+err.message,false)}}
 }

 async function buat(){const P=pairs();if(!P.length)return shell('Buat Ujian','<div class="card">Admin belum menetapkan penugasan kelas dan mata pelajaran.</div>');await loadBank(P[0].key);pool=[];
 shell('Buat Ujian',`<form id="uj-form" class="card"><div class="uj-grid">
  <div class="uj-field"><label>Judul ujian *</label><input id="uj-judul" required maxlength="120" placeholder="Contoh: Ulangan Harian Pythagoras"></div>
  <div class="uj-field"><label>Kelas dan mata pelajaran *</label><select id="uj-pair">${P.map(p=>`<option value="${esc(p.key)}">${esc(p.kelas)} — ${esc(p.mapel)}</option>`).join('')}</select></div>
  <div class="uj-field full"><label>Masuk ke nilai *</label><select id="uj-tujuan" required>${SAKTINilaiOnline.opsi('ujian')}</select></div>
  <div class="uj-field"><label>Waktu mulai *</label><input id="uj-mulai" type="datetime-local" required></div>
  <div class="uj-field"><label>Waktu selesai *</label><input id="uj-selesai" type="datetime-local" required></div>
  <div class="uj-field"><label>Durasi (menit) *</label><input id="uj-durasi" type="number" min="5" max="300" value="60" required></div>
  <div class="uj-field"><label>Petunjuk</label><input id="uj-petunjuk" maxlength="500" placeholder="Baca soal dengan teliti"></div>
  <div class="uj-field"><label>Sumber soal *</label><select id="uj-sumber"><option value="bank">Bank Soal (soal manual)</option><option value="paket">Paket DOCX (Google Drive)</option></select></div>
  <div class="uj-field" id="uj-paket-wrap" hidden><label>Paket soal</label><select id="uj-paket"></select></div>
  <div class="uj-field full"><label id="uj-lbl">Pilih soal *</label><div id="uj-bank" class="uj-list">Memuat soal...</div></div></div>
  <div class="uj-note" style="margin:14px 0">Ujian disimpan sebagai draf. <b>Bank Soal manual:</b> siswa hanya menerima pertanyaan dan pilihan; kunci tersimpan di dokumen privat guru. <b>Paket DOCX:</b> soal dibaca siswa langsung dari Google Drive (gambar ikut, jenis soal: pilihan ganda, PG kompleks, benar/salah, menjodohkan) dan dinilai otomatis; guru menyetujui nilai di Daftar Ujian (Lihat hasil). Waktu ujian dicek di halaman siswa dan dibatasi lagi oleh Firestore Rules.</div><button class="btn" id="uj-save" type="submit">Simpan sebagai Draf</button></form>`);
 const drawBank=()=>{const pair=$('uj-pair').value,src=$('uj-sumber').value;$('uj-paket-wrap').hidden=src!=='paket';$('uj-lbl').textContent=src==='paket'?'Soal':'Pilih soal *';
  if(src==='paket'){const ps=paketList,cur=$('uj-paket').value;$('uj-paket').innerHTML=ps.length?ps.map(x=>`<option value="${esc(x.id)}">${esc((x.jenis?x.jenis+' · ':'')+(x.nama||x.mapel))}</option>`).join(''):'<option value="">Belum ada paket</option>';if(cur&&ps.some(x=>x.id===cur))$('uj-paket').value=cur;pool=[];
   $('uj-bank').innerHTML=ps.length?'<p class="uj-muted">Semua soal dalam paket ini dipakai. Soal dibaca siswa langsung dari DOCX saat ujian, jadi tidak perlu dimuat atau dipilih di sini.</p>':'<p class="uj-muted">Belum ada paket DOCX untuk tingkat dan mapel ini. Tambahkan di Bank Soal.</p>';return}
  pool=bank.filter(x=>cocok(x,pair));
  $('uj-bank').innerHTML=pool.length?pool.map(x=>`<label class="uj-q uj-choice"><input type="checkbox" value="${esc(x.id)}"><span><b>${esc(x.tipe==='pilihan_ganda'?'Pilihan ganda':'Uraian')}</b> · ${Number(x.bobot)||1} poin<br>${esc(x.pertanyaan)}</span></label>`).join(''):'<p class="uj-muted">Belum ada soal aktif untuk tingkat dan mapel ini. Tambahkan di Bank Soal.</p>'};
 $('uj-pair').onchange=async()=>{await loadBank($('uj-pair').value);drawBank()};
 $('uj-sumber').onchange=drawBank;
 drawBank();
 $('uj-form').onsubmit=async ev=>{ev.preventDefault();const pair=$('uj-pair').value,[kelas,mapel]=pair.split('|'),src=$('uj-sumber').value,start=new Date($('uj-mulai').value),end=new Date($('uj-selesai').value),dur=Number($('uj-durasi').value);
 if(isNaN(start)||isNaN(end)||end<=start)return toast('Waktu selesai harus setelah waktu mulai.',false);if(!Number.isInteger(dur)||dur<5||dur>300)return toast('Durasi harus 5–300 menit.',false);if(end-start<dur*60000)return toast('Rentang jadwal harus cukup untuk durasi ujian.',false);
 const tujuanNilai=$('uj-tujuan').value;if(!await SAKTINilaiOnline.bolehPakai('ujian',tujuanNilai,kelas,mapel))return;
 const dasar={tujuanNilai,guruId:ME.uid,guru:ME.nama,kelas,mapel,tingkat:tingkat(kelas),ta:TA(),sem:SEM(),judul:$('uj-judul').value.trim(),petunjuk:$('uj-petunjuk').value.trim(),mulai:firebase.firestore.Timestamp.fromDate(start),selesai:firebase.firestore.Timestamp.fromDate(end),durasiMenit:dur,status:'draft',dibuat:firebase.firestore.FieldValue.serverTimestamp()};
 const btn=$('uj-save');
 if(src==='paket'){
  const p=paketList.find(x=>x.id===$('uj-paket').value);if(!p||!p.file)return toast('Pilih paket DOCX terlebih dahulu.',false);
  btn.disabled=true;btn.textContent='Menyimpan...';
  try{await fs.collection('ujian').doc().set({...dasar,soalFile:p.file,soalSumber:p.sumber||'drive',soalPaketId:p.id,soalPaketNama:p.nama||'',jumlahSoal:0,totalBobot:0});examsT=0;toast('Ujian tersimpan sebagai draf.');window.SAKTIRouter?.go(new URL('daftar-ujian.html',location.href).href)}
  catch(err){console.error(err);btn.disabled=false;btn.textContent='Simpan sebagai Draf';toast('Gagal menyimpan ujian: '+err.message,false)}
  return}
 const ids=[...$('uj-bank').querySelectorAll('input:checked')].map(x=>x.value),selected=pool.filter(x=>ids.includes(x.id));if(!selected.length)return toast('Pilih minimal satu soal.',false);
 btn.disabled=true;btn.textContent='Menyimpan...';try{const ref=fs.collection('ujian').doc(),publicQuestions=[],keys=[];selected.forEach((q,i)=>{const no=i+1;publicQuestions.push({nomor:no,bankSoalId:q.id,tipe:q.tipe,pertanyaan:q.pertanyaan,opsi:q.tipe==='pilihan_ganda'?(q.opsi||[]).map(o=>({id:o.id,teks:o.teks})):[],bobot:Number(q.bobot)||1,materiId:q.materiId||'',tpId:q.tpId||'',tpKode:q.tpKode||''});keys.push({nomor:no,tipe:q.tipe,kunci:q.kunci??'',bobot:Number(q.bobot)||1,pembahasan:q.pembahasan||''})});
 await ref.set({...dasar,jumlahSoal:publicQuestions.length,totalBobot:publicQuestions.reduce((s,q)=>s+q.bobot,0)});
 const batch=fs.batch();publicQuestions.forEach(q=>batch.set(ref.collection('soal').doc(String(q.nomor).padStart(3,'0')),q));batch.set(ref.collection('kunci').doc('privat'),{items:keys});await batch.commit();examsT=0;toast('Ujian tersimpan sebagai draf.');window.SAKTIRouter?.go(new URL('daftar-ujian.html',location.href).href);
 }catch(err){console.error(err);btn.disabled=false;btn.textContent='Simpan sebagai Draf';toast('Gagal menyimpan ujian: '+err.message,false)}}}

 /* ---- HASIL UJIAN (tabel), tampil di halaman Daftar Ujian ---- */
 async function hasil(paksa,idArg){
  const id=idArg||new URLSearchParams(location.search).get('id');if(!id)return daftar();
  let H=cacheHasil[id];
  if(!H||paksa||Date.now()-H.t>TTL){
   const ref=col(id);
   /* data ujian diambil dari daftar yang sudah dimuat (sudah difilter guruId) -> hemat 1 read */
   let e=exams.find(x=>x.id===id);
   if(!e){const snap=await ref.get();if(!snap.exists)return shell('Hasil Ujian','<div class="card">Ujian tidak ditemukan.</div>');
    e={id,...snap.data()};if(e.guruId!==ME.uid)throw Error('Anda bukan pemilik ujian ini.')}
   const docx=!!e.soalFile;
   const [qs,keys,subs]=docx?[null,null,await ref.collection('jawaban').get()]:await Promise.all([ref.collection('soal').orderBy('nomor').get(),ref.collection('kunci').doc('privat').get(),ref.collection('jawaban').get()]);
   H={t:Date.now(),e,docx,Q:qs?qs.docs.map(d=>d.data()):[],K:keys&&keys.exists?keys.data().items:[],subs:subs.docs.map(d=>({_id:d.id,...d.data()}))};
   if(!docx&&H.Q.length&&H.K.length&&H.Q.every(q=>q.tipe==='pilihan_ganda'))await nilaiPG(ref,H);
   cacheHasil[id]=H;
  }
  tampilHasil(id,H);
  window.scrollTo(0,0);
 }
 async function nilaiPG(ref,H){
  const max=H.Q.reduce((a,q)=>a+q.bobot,0);
  for(const s of H.subs.filter(x=>x.status==='terkumpul')){
   const pg=H.Q.reduce((a,q)=>a+(String(s.jawaban?.[q.nomor]??'')===String(H.K.find(k=>k.nomor===q.nomor)?.kunci)?q.bobot:0),0);
   const patch={nilai:Math.round(pg/max*10000)/100,nilaiPoin:pg,nilaiMaks:max,nilaiPG:pg,status:'dinilai'};
   try{await ref.collection('jawaban').doc(s._id).update({...patch,diperiksaPada:firebase.firestore.FieldValue.serverTimestamp()});Object.assign(s,patch)}catch(err){console.error(err);toast('Nilai otomatis gagal disimpan: '+err.message,false)}
  }
 }
 function tampilHasil(id,H){
  const {e,docx,Q,K,subs}=H,ref=col(id);
  const sorted=subs.slice().sort((a,b)=>String(a.nama||a.nis||'').localeCompare(String(b.nama||b.nis||''),'id'));
  const nums=subs.map(s=>s.nilai!=null?Number(s.nilai):NaN).filter(n=>Number.isFinite(n));
  const rata=nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:null,fx=n=>n==null?'-':(Math.round(n*100)/100).toString();
  const belum=subs.length-nums.length;
  const kls=n=>n>=75?'tinggi':n>=60?'sedang':'rendah';
  const warna=t=>`hsl(${[...String(t)].reduce((h,c)=>(h*31+c.charCodeAt(0))%360,7)} 55% 45%)`;
  const rowHtml=(s,i)=>{
   const nama=s.nama||s.nis||'',ini=String(nama).trim().charAt(0).toUpperCase()||'?',ok=s.status==='dinilai';
   const nilai=s.nilai!=null?`<span class="uj-nilai ${kls(Number(s.nilai))}">${esc(fx(Number(s.nilai)))}</span>`:(s.nilaiOtomatis!=null?`<span class="uj-nilai oto">${esc(fx(Number(s.nilaiOtomatis)))}</span><span class="uj-sub">belum dikonfirmasi</span>`:'<span class="uj-sub">Belum dinilai</span>');
   const benar=s.jumlahSoal!=null?`<b>${esc(s.benar??'-')}</b> / ${esc(s.jumlahSoal)}`:'-';
   const pel=Number(s.pelanggaran)||0;
   return `<tr><td class="c">${i+1}</td><td><div class="uj-sis"><span class="uj-ava" style="background:${warna(nama)}">${esc(ini)}</span><div><b>${esc(nama)}</b><small>NIS ${esc(s.nis)}</small></div></div></td><td><span class="uj-st ${ok?'ok':'tunggu'}">${esc(s.status||'dikerjakan')}</span></td><td>${fmt(s.dikumpulkan||s.diperbarui)}</td><td class="c">${nilai}</td><td class="c">${benar}</td>${docx?`<td class="c">${pel>0?`<span class="uj-st tunggu">${pel}×</span>`:'0'}</td>`:''}<td class="c"><button class="btn2" data-open="${esc(s._id)}">Periksa</button></td></tr>`};
  const isi=q=>{q=String(q||'').trim().toLowerCase();const arr=q?sorted.filter(s=>(String(s.nama||'')+' '+String(s.nis||'')).toLowerCase().includes(q)):sorted;return arr.length?arr.map(rowHtml).join(''):`<tr><td colspan="8" class="uj-kosong">Tidak ada siswa yang cocok.</td></tr>`};
  const tabel=subs.length?`<div class="uj-bar"><input class="uj-cari" id="uj-cari" type="search" placeholder="🔍 Cari nama atau NIS..."><span class="uj-muted">Daftar nilai siswa</span></div><div class="uj-tabel-wrap"><table class="uj-tabel"><thead><tr><th class="c">No</th><th>Siswa</th><th>Status</th><th>Dikumpulkan</th><th class="c">Nilai</th><th class="c">Benar</th>${docx?'<th class="c">Keluar halaman</th>':''}<th class="c">Aksi</th></tr></thead><tbody id="uj-tbody">${isi('')}</tbody></table></div>`:'<div class="card uj-muted">Belum ada siswa mengumpulkan jawaban.</div>';
  shell('Hasil Ujian',`<div class="uj-hhead"><div><h2>${esc(e.judul)}</h2><div class="uj-chips"><span class="uj-chip">${esc(e.kelas)}</span><span class="uj-chip">${esc(e.mapel)}</span><span class="uj-chip">${docx?esc(e.soalPaketNama||'Paket DOCX'):Q.length+' soal'}</span></div></div><div class="uj-actions"><button class="btn2" id="uj-back" type="button">← Kembali</button><button class="btn2" id="uj-reload" type="button">↻ Muat ulang</button></div></div>
   <div class="uj-stats"><div class="uj-stat biru"><span>Pengumpul</span><b>${subs.length}</b></div><div class="uj-stat hijau"><span>Rata-rata</span><b>${fx(rata!=null?rata:null)}</b></div><div class="uj-stat"><span>Tertinggi</span><b>${nums.length?fx(Math.max(...nums)):'-'}</b></div><div class="uj-stat merah"><span>Terendah</span><b>${nums.length?fx(Math.min(...nums)):'-'}</b></div><div class="uj-stat kuning"><span>Belum dinilai</span><b>${belum}</b></div></div>
   <div id="uj-tujuan-panel"></div>
   <div id="uj-results" class="uj-list">${tabel}</div>`,'Hasil dan penilaian ujian');
  $('uj-back').onclick=async()=>{try{await daftar();window.scrollTo(0,0)}catch(err){console.error(err);toast('Gagal: '+err.message,false)}}; /* pakai cache daftar, tanpa baca ulang bila belum kedaluwarsa */
  $('uj-reload').onclick=async()=>{try{await hasil(true,id);toast('Hasil ujian dimuat ulang.')}catch(err){toast('Gagal: '+err.message,false)}};
  if($('uj-cari'))$('uj-cari').oninput=ev=>{$('uj-tbody').innerHTML=isi(ev.target.value)}; /* filter lokal, tanpa baca Firestore */
  $('uj-results').onclick=ev=>{const b=ev.target.closest('[data-open]');if(!b)return;const s=subs.find(x=>x._id===b.dataset.open);if(!s)return;
   const done=patch=>{Object.assign(s,patch);tampilHasil(id,H)}; /* perbarui baris lokal, tanpa baca ulang Firestore */
   if(docx)reviewDocx(ref,s,e,done);else review(ref,s,Q,K,e,done)}
  try{SAKTINilaiOnline.pasang({el:$('uj-tujuan-panel'),sumber:'ujian',ref,doc:e,ambil:()=>subs.filter(s=>s.status==='dinilai'&&s.nilai!=null).map(s=>({nis:s.nis||s._id,nama:s.nama,nilai:s.nilai}))});}catch(err){console.error(err);toast('Panel kolom nilai gagal dimuat: '+err.message,false)}
 }

 /* Jendela penilaian: memakai komponen modal global (.sakti-modal) agar selalu di tengah layar
    dan mengikuti warna tema terang/gelap. */
 function buatDialog(lebar){
  if(window.SAKTIUI&&typeof SAKTIUI.buka==='function')return SAKTIUI.buka(lebar||720); /* modal global: tengah layar, Esc, tutup saat pindah halaman */
  const ov=document.createElement('div');ov.className='sakti-modal-layer';
  const dlg=document.createElement('div');dlg.className='sakti-modal lebar';dlg.style.width=`min(100%,${lebar||720}px)`;
  ov.append(dlg);dlg.remove=()=>ov.remove();ov.onclick=ev=>{if(ev.target===ov)ov.remove()};
  document.body.append(ov);requestAnimationFrame(()=>ov.classList.add('sakti-modal-show'));
  return dlg;
 }

 /* Kirim nilai ujian ke Penilaian Akademik. Dipisah dari penyimpanan nilai ujian:
    bila pengiriman gagal, nilai ujian tetap tersimpan dan guru mendapat pesan yang jelas. */
 async function kirimAkademik(ref,e,s,nilai){
  try{
   await SAKTINilaiOnline.simpan({sumber:'ujian',sumberId:ref.id,ta:e.ta,sem:e.sem,tujuan:e.tujuanNilai,nis:s.nis,nama:s.nama,kelas:e.kelas,mapel:e.mapel,judul:e.judul,nilai});
   toast('Nilai tersimpan dan masuk ke Penilaian Akademik.');
  }catch(err){console.error(err);toast('Nilai ujian tersimpan, tetapi gagal masuk ke Penilaian Akademik: '+(err.code||err.message),false)}
 }

 /* ---- penilaian ujian DOCX: nilai otomatis dari siswa, guru menyetujui / mengubah ---- */
 function reviewDocx(ref,s,e,done){
  const dlg=buatDialog(560);
  dlg.innerHTML=`<div class="uj-actions" style="justify-content:space-between"><h2>Penilaian ${esc(s.nama||s.nis)}</h2><button class="btn2" id="rev-close">Tutup</button></div><p class="uj-note">Nilai otomatis dihitung di perangkat siswa dari soal DOCX. Simpan untuk mengonfirmasi, atau ubah bila perlu.</p><div class="uj-q"><p>Benar ${esc(s.benar??'-')} dari ${esc(s.jumlahSoal??'-')} soal · Pelanggaran keluar halaman: ${esc(s.pelanggaran??0)}</p><label>Nilai (0–100) <input id="rev-nilai" type="number" min="0" max="100" step="0.5" value="${s.nilai??s.nilaiOtomatis??''}"></label><label>Catatan guru <textarea id="rev-note" rows="3">${esc(s.catatanGuru||'')}</textarea></label><button class="btn" id="rev-save">Simpan Penilaian</button></div>`;
  dlg.querySelector('#rev-close').onclick=()=>dlg.remove();
  dlg.querySelector('#rev-save').onclick=async()=>{const raw=dlg.querySelector('#rev-nilai').value,n=Number(raw);if(raw===''||!Number.isFinite(n)||n<0||n>100)return toast('Masukkan nilai 0–100.',false);const b=dlg.querySelector('#rev-save');b.disabled=true;
   try{const patch={nilai:n,nilaiPoin:n,nilaiMaks:100,catatanGuru:dlg.querySelector('#rev-note').value.trim(),status:'dinilai'};
    await ref.collection('jawaban').doc(String(s.nis)).update({...patch,diperiksaPada:firebase.firestore.FieldValue.serverTimestamp()});
    await kirimAkademik(ref,e,s,n);dlg.remove();done(patch)}catch(err){b.disabled=false;toast('Gagal menyimpan nilai: '+err.message,false)}}}

 /* ---- penilaian ujian Bank Soal manual (pilihan ganda otomatis, uraian manual) ---- */
 function review(ref,s,Q,K,e,done){const ans=s.jawaban||{};let pg=0,pgMax=0,essayMax=0;const blocks=Q.map(q=>{const k=K.find(x=>x.nomor===q.nomor)||{},a=ans[q.nomor]??'';if(q.tipe==='pilihan_ganda'){pgMax+=q.bobot;if(String(a)===String(k.kunci))pg+=q.bobot;return `<div class="uj-q"><b>${q.nomor}. ${esc(q.pertanyaan)}</b><div class="uj-muted">Jawaban siswa: ${esc((q.opsi||[]).find(x=>String(x.id)===String(a))?.teks||'Belum dijawab')}</div><div class="uj-muted">Kunci: ${esc((q.opsi||[]).find(x=>String(x.id)===String(k.kunci))?.teks||'-')}</div><span class="uj-pill">${String(a)===String(k.kunci)?'Benar':'Belum benar'}</span></div>`}essayMax+=q.bobot;return `<div class="uj-q"><b>${q.nomor}. ${esc(q.pertanyaan)}</b><div class="uj-muted">Jawaban siswa</div><div>${esc(a||'Belum dijawab')}</div><div class="uj-note">Pedoman: ${esc(k.pembahasan||'Belum ada pedoman jawaban.')}</div><label>Nilai uraian (maks. ${q.bobot}) <input type="number" min="0" max="${q.bobot}" step="0.5" class="uj-essay-score" data-no="${q.nomor}" value="${Number(s.nilaiUraian?.[q.nomor]??0)}"></label></div>`}).join('');
 const totalMax=pgMax+essayMax,old=s.nilai??'';const dlg=buatDialog(760);dlg.innerHTML=`<div class="uj-actions" style="justify-content:space-between"><h2>Periksa ${esc(s.nama||s.nis)}</h2><button class="btn2" id="rev-close">Tutup</button></div><p class="uj-note">Koreksi pilihan ganda dihitung pada perangkat guru menggunakan kunci privat. Periksa nilai uraian secara manual.</p>${blocks}<div class="uj-q"><b>Ringkasan nilai</b><p>PG: ${pg} / ${pgMax}</p><label>Nilai uraian total (maks. ${essayMax}) <input id="rev-essay-total" type="number" min="0" max="${essayMax}" step="0.5" value="${Number(s.nilaiUraianTotal||0)}"></label><label>Catatan guru <textarea id="rev-note" rows="3">${esc(s.catatanGuru||'')}</textarea></label><p>Nilai akhir: <b id="rev-total">${old!==''?old:'Belum disimpan'} / ${totalMax}</b></p><button class="btn" id="rev-save">Simpan Penilaian</button></div>`;dlg.querySelector('#rev-close').onclick=()=>dlg.remove();const calc=()=>{const v=Math.max(0,Math.min(essayMax,Number(dlg.querySelector('#rev-essay-total').value)||0));dlg.querySelector('#rev-total').textContent=(pg+v)+' / '+totalMax};dlg.querySelector('#rev-essay-total').oninput=calc;dlg.querySelector('#rev-save').onclick=async()=>{const v=Number(dlg.querySelector('#rev-essay-total').value)||0;if(v<0||v>essayMax)return toast('Nilai uraian di luar rentang.',false);const scores={};dlg.querySelectorAll('.uj-essay-score').forEach(x=>scores[x.dataset.no]=Number(x.value)||0);for(const q of Q.filter(x=>x.tipe==='uraian'))if(scores[q.nomor]<0||scores[q.nomor]>q.bobot)return toast('Nilai soal uraian nomor '+q.nomor+' tidak valid.',false);const b=dlg.querySelector('#rev-save');b.disabled=true;try{const nilaiAkhir=Math.round((pg+v)/totalMax*100*100)/100;const patch={nilai:nilaiAkhir,nilaiPoin:pg+v,nilaiMaks:totalMax,nilaiPG:pg,nilaiUraianTotal:v,nilaiUraian:scores,catatanGuru:dlg.querySelector('#rev-note').value.trim(),status:'dinilai'};await ref.collection('jawaban').doc(String(s.nis)).update({...patch,diperiksaPada:firebase.firestore.FieldValue.serverTimestamp()});await kirimAkademik(ref,e,s,nilaiAkhir);dlg.remove();done(patch)}catch(err){b.disabled=false;toast('Gagal menyimpan nilai: '+err.message,false)}}}
 /* mode 'hasil' (tautan lama hasil-ujian.html): bila ada ?id= buka hasilnya, bila tidak tampilkan daftar */
 async function render(m){if(ME.role!=='guru')throw Error('Menu ini khusus guru.');mode=m;if(m==='buat')return buat();if(m==='hasil')return hasil();return daftar()}
 return {render};
})();