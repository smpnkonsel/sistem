/* SAKTI Tahap 4 — Penugasan Online Guru
   Soal opsional dapat disisipkan ke tugas dari: (1) Bank Soal manual (bank_soal), (2) Paket DOCX Google Drive (bank_soal_paket).
   Soal dicocokkan per TINGKAT + mapel, jadi soal kelas VII bisa dipakai di VII A maupun VII B.
   Mode teks   : hanya teks soal dan pilihan jawaban disisipkan ke deskripsi; kunci jawaban dan pembahasan TIDAK ikut.
   Mode online : bila "Dikerjakan online" dicentang pada sumber Paket DOCX, tugas menyimpan soalFile/soalSumber/menit
                 sehingga siswa mengerjakan seperti remedial (timer, navigasi, nilai otomatis). */
window.SAKTITugasGuru=(()=>{
 const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const PATH_DUKUNG='../../assets/js/soal/';   // lokasi storage.js, parser.js (modul bersama GURU & SISWA)
 const KOLEKSI_PAKET='bank_soal_paket', MAKS_DESKRIPSI=8000;
 const col=()=>fs.collection('tugas_online'); let rows=[],bank=[],paketList=[],paketPool=[],pool=[];
 const pairs=()=> (ME.pairs||[]).map(s=>{const [kelas,mapel]=s.split('|');return {kelas,mapel,key:s}});
 const cocok=(x,pair)=>{const [kelas,mapel]=pair.split('|');return x.mapel===mapel&&String(tingkat(x.kelas))===String(tingkat(kelas))};
 const dt=v=>v?.toDate?v.toDate():v?new Date(v):null;
 const fmt=v=>{const d=dt(v);return d&&!isNaN(d)?d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'-'};
 const css=`<style>.tg-wrap{display:grid;gap:14px}.tg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tg-field{display:grid;gap:6px}.tg-field.full{grid-column:1/-1}.tg-field label{font-weight:600;font-size:13px}.tg-field input,.tg-field select,.tg-field textarea,.tg-card textarea,.tg-card input{width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--nm-line);border-radius:10px;background:var(--nm-card);color:var(--nm-text);font:inherit}.tg-list{display:grid;gap:11px}.tg-card{padding:15px;border:1px solid var(--nm-line);border-radius:14px;background:var(--nm-card);display:grid;gap:10px}.tg-card h2,.tg-card h3{margin:0}.tg-meta{display:flex;gap:8px;flex-wrap:wrap;color:var(--nm-muted);font-size:12px}.tg-pill{border-radius:30px;background:var(--nm-bg);padding:4px 9px}.tg-actions{display:flex;gap:8px;flex-wrap:wrap}.tg-muted{color:var(--nm-muted);font-size:13px}.tg-note{padding:12px;border-radius:10px;background:var(--nm-bg);font-size:12px;color:var(--nm-muted)}.tg-q{display:flex;gap:8px;align-items:flex-start;padding:10px;border:1px solid var(--nm-line);border-radius:12px}.tg-q input{width:auto;margin-top:3px}.tg-online-wrap[hidden]{display:none}
.tg-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.tg-status{font-size:12px;font-weight:700;border-radius:30px;padding:5px 12px;background:#b7791f;color:#fff}.tg-status.ok{background:#23875a}
.tg-jawab{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:12px;border-radius:10px;background:var(--nm-bg);line-height:1.6}
.tg-nilai{display:grid;grid-template-columns:130px minmax(0,1fr) auto;gap:10px;align-items:end;border-top:1px solid var(--nm-line);padding-top:12px}.tg-nilai label{display:grid;gap:5px;font-size:13px;font-weight:600}
.tg-pesan{font-size:13px;margin:0}.tg-pesan:empty{display:none}.tg-pesan.err{color:#c53d3d}.tg-pesan.ok{color:#23875a}
@media(max-width:650px){.tg-grid,.tg-nilai{grid-template-columns:1fr}.tg-field.full{grid-column:auto}}
.tg-wrap a.btn,.tg-wrap a.btn2{text-decoration:none;text-align:center}
.tg-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.tg-kisi{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))}
.tg-tugas{--w:#1d6fd1;display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:16px;background:var(--nm-card);border:1px solid rgba(127,127,127,.25);border-top:5px solid var(--w);box-shadow:6px 6px 14px rgba(30,50,90,.14)}
.tg-tugas.draf{--w:#b7791f}.tg-tugas.ditutup{--w:#6b7280}
.tg-tugas h3{margin:0;font-size:19px;overflow-wrap:anywhere}
.tg-label{font-size:12px;font-weight:700;border-radius:30px;padding:4px 11px;background:var(--w);color:#fff}
.tg-label.garis{background:transparent;color:inherit;border:1px solid var(--w)}
.tg-desk{margin:0;white-space:pre-line;overflow-wrap:anywhere;line-height:1.55;font-size:14px;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}
.tg-kaki{margin-top:auto;display:grid;gap:12px;padding-top:12px;border-top:1px dashed rgba(127,127,127,.4)}
.tg-kaki .tg-actions>*{flex:1 1 140px}
.tg-panel{--w:#1d6fd1;display:grid;gap:14px;padding:20px;border-radius:16px;background:var(--nm-card);border:1px solid rgba(127,127,127,.25);border-left:6px solid var(--w);box-shadow:6px 6px 14px rgba(30,50,90,.14)}
.tg-panel.belum{--w:#b7791f}.tg-panel.sudah{--w:#23875a}
.tg-panel h2,.tg-panel h3{margin:0;overflow-wrap:anywhere}
.tg-siswa{display:flex;align-items:center;gap:12px;min-width:0}
.tg-inisial{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--w);color:#fff;font-weight:700;font-size:18px}
.tg-panel .tg-jawab{background:rgba(127,127,127,.09);border:1px solid rgba(127,127,127,.2)}
.tg-panel .tg-nilai input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid rgba(127,127,127,.4);border-radius:10px;background:transparent;color:inherit;font:inherit}
.tg-panel input[name=nilai]{font-size:18px;font-weight:700;text-align:center}
.tg-gulir{overflow-x:auto}.tg-tabel{width:100%;border-collapse:collapse;font-size:14px}
.tg-tabel th,.tg-tabel td{padding:11px 12px;text-align:left;border-bottom:1px solid rgba(127,127,127,.25);white-space:nowrap}
.tg-tabel th{background:#1d6fd1;color:#fff;font-size:13px}.tg-tabel tbody tr:nth-child(even){background:rgba(127,127,127,.07)}
.tg-tabel .angka{text-align:center}.tg-tabel td.skor{text-align:center;font-weight:700;font-size:16px}
</style>`;
 function shell(title,body){$('main').innerHTML=css+`<div class="tg-wrap"><div><h1>${title}</h1><p class="tg-muted">Penugasan dan pengumpulan tugas online SAKTI</p></div>${body}</div>`}
 async function load(paksa=false){rows=await Memo.ambilTTL('guru:tugas-online:'+ME.uid,45e3,async()=>{const s=await col().where('guruId','==',ME.uid).get();return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(dt(b.dibuat)?.getTime()||0)-(dt(a.dibuat)?.getTime()||0))},paksa,{deps:['tugas_online']})}

 /* ---- sumber soal: bank manual + paket DOCX ---- */
 async function loadBank(pair){
  const all=await DB.list('bank_soal',{paksa:true});
  bank=all.filter(x=>x.aktif!==false&&x.tipe!=='paket_docx'&&cocok(x,pair));
  try{paketList=(await DB.list(KOLEKSI_PAKET,{paksa:true})).filter(x=>cocok(x,pair))}catch(e){console.error(e);paketList=[]}
 }
 const polos=s=>String(s??'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
 // Ubah soal hasil parser.parseSoalBaru ke bentuk soal bank (nama kolom dibuat toleran; sesuaikan bila parser Anda berbeda).
 function norm(q,i,pid){
  const raw=q.opsi??q.pilihan??q.options??q.choices??q.opts??[];
  const opsi=raw.map((o,j)=>({id:String(j),teks:polos(typeof o==='string'?o:(o?.teks??o?.text??o?.isi??''))}));
  const pg=opsi.length>=2;
  return {id:`paket:${pid}:${i}`,tipe:pg?'pilihan_ganda':'uraian',pertanyaan:polos(q.pertanyaan??q.soal??q.teks??q.question??q.q??''),opsi:pg?opsi:[],bobot:Number(q.bobot)||1};
 }
 function muatMammoth(){
  if(typeof mammoth!=='undefined')return Promise.resolve();
  return new Promise((ok,gagal)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';s.onload=ok;s.onerror=()=>gagal(new Error('Library Mammoth gagal dimuat.'));document.head.appendChild(s)});
 }
 async function bacaPaket(p){
  let storage,parser;
  try{[storage,parser]=await Promise.all([import(PATH_DUKUNG+'storage.js'),import(PATH_DUKUNG+'parser.js')])}
  catch(e){console.error('Gagal import modul pendukung:',e);throw new Error('Gagal memuat storage.js / parser.js: '+(e.message||e))}
  await muatMammoth();
  const buffer=await storage.ambilDokumen(p),hasil=await mammoth.convertToHtml({arrayBuffer:buffer}),qs=parser.parseSoalBaru(hasil.value);
  if(!qs||!qs.length)throw new Error('Tidak ada soal yang terbaca. Periksa format DOCX.');
  const ok=qs.map((q,i)=>norm(q,i,p.id)).filter(q=>q.pertanyaan);
  if(!ok.length)throw new Error('Tidak ada soal valid pada paket ini.');
  return ok;
 }
 // Susun teks soal untuk disisipkan ke deskripsi tugas (tanpa kunci/pembahasan).
 const teksSoal=list=>list.map((q,i)=>`${i+1}. ${q.pertanyaan}`+(q.tipe==='pilihan_ganda'?'\n'+(q.opsi||[]).map((o,j)=>`   ${String.fromCharCode(65+j)}. ${o.teks}`).join('\n'):'')).join('\n\n');

 const LABEL={draf:'Draf',terbit:'Terbit',ditutup:'Ditutup'};
 function card(t){
  const st=t.status||'draf';
  return `<article class="tg-tugas ${esc(st)}">
   <div class="tg-top"><b class="tg-meta">${esc(t.kelas)} · ${esc(t.mapel)}</b><span class="tg-actions">${t.soalFile?'<span class="tg-label garis">Soal online</span>':''}<span class="tg-label">${esc(LABEL[st]||st)}</span></span></div>
   <h3>${esc(t.judul)}</h3>
   <p class="tg-desk">${esc(t.deskripsi||'')}</p>
   <div class="tg-kaki"><div class="tg-meta"><span>🕒 Batas: ${fmt(t.batasWaktu)}</span><span>${esc(t.nilaiMaks||100)} poin</span><span>📘 ${esc((t.tujuanNilai||'').split('|')[1]||'Kolom nilai belum dipilih')}</span></div>
   <div class="tg-actions"><button class="btn2" data-result="${esc(t.id)}">Pengumpulan & Nilai</button>${st==='draf'?`<button class="btn" data-pub="${esc(t.id)}">Terbitkan</button>`:''}${st==='terbit'?`<button class="btn2" data-end="${esc(t.id)}">Tutup Tugas</button>`:''}</div></div></article>`;
 }
 async function daftar(){await load();shell('Daftar Penugasan',`<div class="tg-top"><span class="tg-muted">${rows.length} tugas</span><a class="btn" href="buat-tugas.html">+ Buat Tugas</a></div><div class="tg-kisi" id="tg-list">${rows.length?rows.map(card).join(''):'<div class="card tg-muted">Belum ada tugas yang dibuat.</div>'}</div>`);$('tg-list').onclick=async e=>{const p=e.target.closest('[data-pub]'),x=e.target.closest('[data-end]'),r=e.target.closest('[data-result]');try{if(p){if(!(await SAKTIUI.confirm('Terbitkan tugas ini untuk siswa kelas '+rows.find(t=>t.id===p.dataset.pub)?.kelas+'?')))return;await col().doc(p.dataset.pub).update({status:'terbit',diterbitkan:firebase.firestore.FieldValue.serverTimestamp()});toast('Tugas diterbitkan.');daftar()}else if(x){await col().doc(x.dataset.end).update({status:'ditutup'});toast('Tugas ditutup.');daftar()}else if(r)window.SAKTIRouter?.go(new URL('hasil-tugas.html?id='+encodeURIComponent(r.dataset.result),location.href).href)}catch(err){toast('Gagal: '+err.message,false)}}}

 async function buat(){const P=pairs();if(!P.length)return shell('Buat Tugas','<div class="card">Admin belum menetapkan penugasan kelas dan mata pelajaran untuk akun ini.</div>');await loadBank(P[0].key);paketPool=[];pool=[];
 shell('Buat Tugas',`<form id="tg-form" class="tg-card"><div class="tg-grid">
  <div class="tg-field"><label>Judul tugas *</label><input id="tg-title" required maxlength="140" placeholder="Contoh: Latihan soal Pythagoras"></div>
  <div class="tg-field"><label>Kelas dan mata pelajaran *</label><select id="tg-pair">${P.map(p=>`<option value="${esc(p.key)}">${esc(p.kelas)} — ${esc(p.mapel)}</option>`).join('')}</select></div>
  <div class="tg-field full"><label>Masuk ke nilai (LM - TG) *</label><select id="tg-tujuan" required>${SAKTINilaiOnline.opsi('tugas')}</select></div>
  <div class="tg-field full"><label>Petunjuk / deskripsi *</label><textarea id="tg-desc" rows="4" required maxlength="4000" placeholder="Tuliskan instruksi, langkah pengerjaan, dan ketentuan tugas..."></textarea></div>
  <div class="tg-field full"><label>Sisipkan soal dari Bank Soal (opsional)</label>
   <div class="tg-grid"><select id="tg-sumber"><option value="bank">Bank Soal (soal manual)</option><option value="paket">Paket DOCX (Google Drive)</option></select>
   <div class="tg-actions" id="tg-paket-wrap" hidden><select id="tg-paket" style="flex:1 1 180px;width:auto"></select><button class="btn2" type="button" id="tg-muat">Muat soal</button></div></div>
   <div id="tg-online-wrap" class="tg-grid tg-online-wrap" hidden>
    <label class="tg-q"><input type="checkbox" id="tg-online"><span><b>Dikerjakan online di aplikasi</b><br><small class="tg-muted">Siswa mengerjakan soal paket ini langsung (timer, navigasi soal, nilai otomatis), seperti remedial. Soal tidak disalin ke deskripsi.</small></span></label>
    <div class="tg-field"><label>Waktu mengerjakan (menit, opsional)</label><input id="tg-menit" type="number" min="5" max="240" step="1" placeholder="Kosong = sampai batas pengumpulan"></div></div>
   <div id="tg-bank" class="tg-list">Memuat soal...</div></div>
  <div class="tg-field"><label>Batas pengumpulan *</label><input id="tg-due" type="datetime-local" required></div>
  <div class="tg-field"><label>Nilai maksimal</label><input id="tg-max" type="number" min="1" max="100" value="100" required></div>
  <div class="tg-field full"><label>Link bahan / lampiran (opsional)</label><input id="tg-link" type="url" placeholder="https://..." maxlength="1000"></div></div>
  <p class="tg-note">Tugas disimpan sebagai draf. Tanpa centang "Dikerjakan online", soal yang dipilih ditambahkan ke deskripsi sebagai teks bernomor (tanpa kunci). Jangan tempel tautan paket DOCX di kolom lampiran, karena dokumennya memuat kunci jawaban.</p><button class="btn" id="tg-save">Simpan Draf</button></form>`);
 const drawBank=()=>{const pair=$('tg-pair').value,src=$('tg-sumber').value;$('tg-paket-wrap').hidden=src!=='paket';$('tg-online-wrap').hidden=src!=='paket';let empty='';
  if(src==='paket'){const ps=paketList,cur=$('tg-paket').value;$('tg-paket').innerHTML=ps.length?ps.map(x=>`<option value="${esc(x.id)}">${esc((x.jenis?x.jenis+' · ':'')+(x.nama||x.mapel))}</option>`).join(''):'<option value="">Belum ada paket</option>';if(cur&&ps.some(x=>x.id===cur))$('tg-paket').value=cur;pool=paketPool;empty=ps.length?'Pilih paket lalu klik “Muat soal”.':'Belum ada paket DOCX untuk tingkat dan mapel ini. Tambahkan di Bank Soal.'}
  else{pool=bank.filter(x=>cocok(x,pair));empty='Belum ada soal aktif untuk tingkat dan mapel ini. Soal boleh dilewati.'}
  $('tg-bank').innerHTML=pool.length?pool.map(x=>`<label class="tg-q"><input type="checkbox" value="${esc(x.id)}"><span><b>${x.tipe==='pilihan_ganda'?'Pilihan ganda':'Uraian'}</b><br>${esc(x.pertanyaan)}</span></label>`).join(''):`<p class="tg-muted">${empty}</p>`;
  const on=src==='paket'&&$('tg-online').checked;$('tg-bank').hidden=on;$('tg-muat').hidden=on};
 $('tg-pair').onchange=async()=>{await loadBank($('tg-pair').value);paketPool=[];drawBank()};
 $('tg-sumber').onchange=drawBank;
 $('tg-online').onchange=drawBank;
 $('tg-paket').onchange=()=>{paketPool=[];drawBank()};
 $('tg-muat').onclick=async()=>{const p=paketList.find(x=>x.id===$('tg-paket').value);if(!p)return toast('Pilih paket terlebih dahulu.',false);const b=$('tg-muat');b.disabled=true;b.textContent='Memuat...';try{paketPool=await bacaPaket(p)}catch(err){console.error(err);paketPool=[];toast(err.message,false)}b.disabled=false;b.textContent='Muat soal';drawBank()};
 drawBank();
 $('tg-form').onsubmit=async e=>{e.preventDefault();const [kelas,mapel]=$('tg-pair').value.split('|'),due=new Date($('tg-due').value),max=Number($('tg-max').value);if(isNaN(due)||due<=new Date())return toast('Batas waktu harus setelah waktu sekarang.',false);if(!Number.isInteger(max)||max<1||max>100)return toast('Nilai maksimal 1–100.',false);
  const online=$('tg-sumber').value==='paket'&&$('tg-online').checked;
  let deskripsi=$('tg-desc').value.trim(),extra={};
  if(online){
   const p=paketList.find(x=>x.id===$('tg-paket').value);if(!p||!p.file)return toast('Pilih paket DOCX untuk dikerjakan online.',false);
   const mt=$('tg-menit').value.trim();let menit=0;
   if(mt!==''){menit=Number(mt);if(!Number.isInteger(menit)||menit<5||menit>240)return toast('Waktu mengerjakan 5–240 menit, atau kosongkan.',false)}
   extra={soalFile:p.file,soalSumber:p.sumber||'drive',soalPaketId:p.id,soalPaketNama:p.nama||'',...(menit?{menit}:{})};
  }else{
   const ids=[...$('tg-bank').querySelectorAll('input:checked')].map(x=>x.value),selected=pool.filter(x=>ids.includes(x.id));
   if(selected.length)deskripsi+=`\n\nSoal (${selected.length}):\n\n`+teksSoal(selected);
  }
  if(deskripsi.length>MAKS_DESKRIPSI)return toast(`Deskripsi dan soal terlalu panjang (${deskripsi.length} dari ${MAKS_DESKRIPSI} karakter). Kurangi jumlah soal.`,false);
  const tujuanNilai=$('tg-tujuan').value;const b=$('tg-save');b.disabled=true;try{if(!await SAKTINilaiOnline.bolehPakai('tugas_online',tujuanNilai,kelas,mapel)){b.disabled=false;return}await col().add({tujuanNilai,guruId:ME.uid,guru:ME.nama,kelas,mapel,tingkat:tingkat(kelas),ta:TA(),sem:SEM(),judul:$('tg-title').value.trim(),deskripsi,batasWaktu:firebase.firestore.Timestamp.fromDate(due),nilaiMaks:max,linkMateri:$('tg-link').value.trim(),status:'draf',dibuat:firebase.firestore.FieldValue.serverTimestamp(),...extra});toast('Draf tugas berhasil disimpan.');window.SAKTIRouter?.go(new URL('daftar-tugas.html',location.href).href)}catch(err){b.disabled=false;toast('Gagal menyimpan: '+err.message,false)}}}

 /* ---- pengumpulan & penilaian ---- */
 function kartuSiswa(d,t){
  const a=d.data(),sudah=a.status==='dinilai',maks=Number(t.nilaiMaks)||100;
  return `<article class="tg-panel ${sudah?'sudah':'belum'}" data-id="${esc(d.id)}">
   <div class="tg-head"><div class="tg-siswa"><span class="tg-inisial" aria-hidden="true">${esc(String(a.nama||a.nis||'?').charAt(0).toUpperCase())}</span><div><h3>${esc(a.nama||a.nis)}</h3><div class="tg-meta">NIS ${esc(a.nis||d.id)}</div></div></div><span class="tg-status${sudah?' ok':''}">${sudah?'Sudah dinilai':'Belum dinilai'}</span></div>
   <div class="tg-meta"><span>🕒 Dikumpulkan ${fmt(a.dikumpulkan)}</span>${a.jumlahSoal!=null?`<span>Benar ${esc(a.benar??'-')} dari ${esc(a.jumlahSoal)}, nilai otomatis ${esc(a.nilaiOtomatis??'-')}</span>`:''}</div>
   <b class="tg-meta">Jawaban siswa</b><p class="tg-jawab">${esc(a.jawaban||'Tidak ada teks jawaban.')}</p>
   ${/^https:\/\//i.test(a.linkJawaban||'')?`<a href="${esc(a.linkJawaban)}" target="_blank" rel="noopener">Buka tautan jawaban</a>`:''}
   <form class="tg-nilai">
    <label>Nilai (0–${maks})<input name="nilai" type="number" min="0" max="${maks}" step="0.01" required value="${esc(a.nilai??a.nilaiOtomatis??'')}"></label>
    <label>Umpan balik (opsional)<input name="umpan" maxlength="1000" value="${esc(a.umpanBalik||'')}"></label>
    <button class="btn" type="submit">${sudah?'Ubah Nilai':'Simpan Nilai'}</button>
   </form><p class="tg-pesan" role="status"></p></article>`;
 }
 async function simpanNilai(form,ref,t,subs){
  const kartu=form.closest('[data-id]'),pesan=kartu.querySelector('.tg-pesan'),b=form.querySelector('button');
  const tulis=(cls,teks)=>{pesan.className='tg-pesan '+cls;pesan.textContent=teks};
  const maks=Number(t.nilaiMaks)||100,isi=form.elements.nilai.value,n=Number(isi);
  if(isi===''||!Number.isFinite(n)||n<0||n>maks)return tulis('err',`Isi nilai antara 0 dan ${maks}.`);
  const sub=ref.collection('pengumpulan').doc(kartu.dataset.id);
  b.disabled=true;tulis('','Menyimpan...');
  let a;
  // Langkah 1: nilai pada pengumpulan (ini yang dilihat siswa), dipastikan sampai ke server.
  try{
   await sub.update({nilai:n,umpanBalik:form.elements.umpan.value.trim(),status:'dinilai',dinilaiPada:firebase.firestore.FieldValue.serverTimestamp()});
   a=(await sub.get({source:'server'})).data();
   if(a.status!=='dinilai'||Number(a.nilai)!==n)throw new Error('Data di server belum berubah.');
  }catch(err){console.error(err);b.disabled=false;return tulis('err','Nilai BELUM tersimpan: '+(err.code||err.message))}
  Object.assign(subs.find(x=>x._id===kartu.dataset.id),a);
  kartu.querySelector('.tg-status').textContent='Sudah dinilai';kartu.querySelector('.tg-status').classList.add('ok');kartu.classList.replace('belum','sudah');b.textContent='Ubah Nilai';
  // Langkah 2: salin ke Penilaian Akademik.
  try{
   await SAKTINilaiOnline.simpan({sumber:'tugas',sumberId:ref.id,ta:t.ta,sem:t.sem,tujuan:t.tujuanNilai,nis:a.nis||kartu.dataset.id,nama:a.nama,kelas:t.kelas,mapel:t.mapel,judul:t.judul,nilai:Math.round(n/maks*10000)/100});
   tulis('ok','Nilai tersimpan dan masuk ke Penilaian Akademik.');
  }catch(err){console.error(err);tulis('err','Nilai tugas tersimpan, tetapi gagal masuk ke Penilaian Akademik: '+(err.code||err.message))}
  b.disabled=false;
 }
/* Tugas soal (pilihan ganda): nilai otomatis langsung dipakai, tanpa koreksi guru. */
 const nilaiAkhir=a=>a.status==='dinilai'&&a.nilai!=null?a.nilai:a.nilaiOtomatis;
 function tabelNilai(docs){
  const urut=[...docs].sort((x,y)=>String(x.data().nama||'').localeCompare(String(y.data().nama||''),'id'));
  return `<div class="tg-panel"><p class="tg-pesan" id="tg-info" role="status"></p><div class="tg-gulir"><table class="tg-tabel"><thead><tr><th class="angka">No</th><th>Nama siswa</th><th>NIS</th><th>Dikumpulkan</th><th class="angka">Benar</th><th class="angka">Nilai</th></tr></thead><tbody>${urut.map((d,i)=>{const a=d.data();return `<tr><td class="angka">${i+1}</td><td>${esc(a.nama||a.nis)}</td><td>${esc(a.nis||d.id)}</td><td>${fmt(a.dikumpulkan)}</td><td class="angka">${esc(a.benar??'-')} / ${esc(a.jumlahSoal??'-')}</td><td class="skor">${esc(nilaiAkhir(a)??'-')}</td></tr>`}).join('')}</tbody></table></div></div>`;
 }
 // Tandai nilai otomatis sebagai dinilai. Pengiriman ke Penilaian dilakukan oleh panel SAKTINilaiOnline.
 async function sahkanOtomatis(subs,ref){
  let gagal=0;
  for(const a of subs.filter(a=>a.status!=='dinilai'&&a.nilaiOtomatis!=null)){
   try{const patch={nilai:Number(a.nilaiOtomatis),status:'dinilai'};
    await ref.collection('pengumpulan').doc(a._id).update({...patch,dinilaiPada:firebase.firestore.FieldValue.serverTimestamp()});Object.assign(a,patch);
   }catch(err){console.error(err);gagal++}
  }
  if(gagal)toast(gagal+' nilai otomatis gagal disahkan. Muat ulang halaman.',false);
 }
 async function hasil(){
  const id=new URLSearchParams(location.search).get('id');if(!id)return daftar();
  const ref=col().doc(id),snap=await ref.get();if(!snap.exists)return shell('Pengumpulan Tugas','<div class="card">Tugas tidak ditemukan.</div>');
  const t={id,...snap.data()};if(t.guruId!==ME.uid)throw Error('Anda bukan pemilik tugas ini.');
  const s=await ref.collection('pengumpulan').get();
  shell('Pengumpulan & Penilaian',`<div class="tg-panel"><div class="tg-head"><div><h2>${esc(t.judul)}</h2><div class="tg-meta">${esc(t.kelas)} · ${esc(t.mapel)} · Batas ${fmt(t.batasWaktu)} · ${s.docs.length} siswa mengumpulkan</div></div><a class="btn2" href="daftar-tugas.html">← Kembali</a></div></div><div id="tg-tujuan-panel"></div><div id="tg-results" class="tg-list">${s.empty?'<div class="card tg-muted">Belum ada siswa mengumpulkan tugas.</div>':t.soalFile?tabelNilai(s.docs):s.docs.map(d=>kartuSiswa(d,t)).join('')}</div>`);
  const subs=s.docs.map(d=>({_id:d.id,...d.data()}));
  $('tg-results').onsubmit=e=>{e.preventDefault();simpanNilai(e.target,ref,t,subs)};
  if(t.soalFile)await sahkanOtomatis(subs,ref);
  const maks=Number(t.nilaiMaks)||100;
  // Pengaman: panel pemilih kolom nilai hanya dipasang bila SAKTINilaiOnline.pasang tersedia.
  if(typeof SAKTINilaiOnline!=='undefined'&&typeof SAKTINilaiOnline.pasang==='function'){
   await SAKTINilaiOnline.pasang({el:$('tg-tujuan-panel'),sumber:'tugas',ref,doc:t,ambil:()=>subs.filter(a=>a.status==='dinilai'&&a.nilai!=null).map(a=>({nis:a.nis||a._id,nama:a.nama,nilai:Number(a.nilai)/maks*100}))});
  }else{
   console.warn('SAKTINilaiOnline.pasang belum tersedia; panel kolom nilai dilewati. Pastikan nilai-online.js versi terbaru sudah di-deploy.');
  }
 }
 async function render(mode){if(ME.role!=='guru')throw Error('Menu ini khusus guru.');if(mode==='buat')return buat();if(mode==='hasil')return hasil();return daftar()}
 return {render};
})();