/* SAKTI Tahap 4 — Daftar tugas siswa. Tombol membuka kerjakan.html?id=... */
window.SAKTITugasSiswa=(()=>{
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const col=()=>fs.collection('tugas_online');
 const KERJAKAN='kerjakan.html';
 const dt=v=>v?.toDate?v.toDate():v?new Date(v):null;
 const ms=v=>dt(v)?.getTime()||0;
 const fmt=v=>{const d=dt(v);return d&&!isNaN(d)?d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'-'};
 // Hanya tautan https yang boleh dibuka (mencegah javascript: dan sejenisnya).
 const amanURL=u=>/^https:\/\//i.test(String(u||''));
 const tautan=u=>amanURL(u)?`<a class="ts-link" href="${esc(u)}" target="_blank" rel="noopener">📎 Buka bahan / lampiran</a>`:'';

 const STATUS={belum:'Belum dikerjakan',kumpul:'Sudah dikumpulkan',nilai:'Sudah dinilai',lewat:'Terlewat'};
 const FILTER={semua:'Semua',belum:'Belum',kumpul:'Dikumpulkan',nilai:'Dinilai',lewat:'Terlewat'};
 const URUTAN=['belum','kumpul','nilai','lewat'];
 let tasks=[],aktif='semua';

 const css=`<style>
 .ts-wrap{display:grid;gap:18px}
 .ts-wrap h1{margin:0 0 4px}
 .ts-muted{color:var(--nm-muted);font-size:13px;margin:0}
 .ts-filter{display:flex;flex-wrap:wrap;gap:8px}
 .ts-chip{font:inherit;font-size:13px;color:inherit;cursor:pointer;border:1px solid var(--nm-line);border-radius:30px;background:var(--nm-card);padding:8px 14px}
 .ts-chip[aria-pressed=true]{background:#1d6fd1;border-color:#1d6fd1;color:#fff;font-weight:600}
 .ts-list{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))}
 .ts-card{--w:#1d6fd1;display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:16px;background:var(--nm-card);border:1px solid var(--nm-line);border-top:5px solid var(--w);box-shadow:6px 6px 14px rgba(30,50,90,.14)}
 .ts-card.kumpul{--w:#b7791f}.ts-card.nilai{--w:#23875a}.ts-card.lewat{--w:#c53d3d}
 .ts-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
 .ts-mapel{font-size:13px;font-weight:600}
 .ts-pill{font-size:12px;font-weight:600;border-radius:30px;padding:4px 11px;background:var(--w);color:#fff}
 .ts-card h3{margin:0;font-size:19px;overflow-wrap:anywhere}
 .ts-desc{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
 .ts-link{font-size:13px;align-self:flex-start}
 .ts-info{margin-top:auto;display:grid;gap:5px;padding-top:12px;border-top:1px dashed var(--nm-line);font-size:13px;color:var(--nm-muted)}
 .ts-sisa{color:var(--w);font-weight:600}
 .ts-skor{font-size:15px;font-weight:700;color:var(--w)}
 .ts-card a.btn{display:block;text-align:center;text-decoration:none}
 .ts-wrap a:focus-visible,.ts-chip:focus-visible{outline:3px solid #1d6fd1;outline-offset:2px}
 </style>`;

 function shell(body){
  $('main').innerHTML=css+`<div class="ts-wrap"><div><h1>Tugas Saya</h1><p class="ts-muted">Daftar tugas dan pengumpulan jawaban</p></div>${body}</div>`;
 }

 function jenis(t){
  const a=t.submission;
  if(a&&a.status==='dinilai')return 'nilai';
  if(a)return 'kumpul';
  return Date.now()>ms(t.batasWaktu)?'lewat':'belum';
 }

 function sisa(t){
  const m=Math.floor((ms(t.batasWaktu)-Date.now())/60000);
  if(m<0)return '';
  const h=Math.floor(m/1440),j=Math.floor(m%1440/60);
  return h?`Sisa ${h} hari ${j} jam`:j?`Sisa ${j} jam ${m%60} menit`:`Sisa ${m} menit`;
 }

 function kartu(t){
  const a=t.submission,k=jenis(t),waktu=k==='belum'||k==='kumpul'?sisa(t):'';
  const tombol=k==='nilai'||k==='lewat'?'Lihat Tugas':k==='kumpul'?'Lihat / Perbaiki Jawaban':'Kerjakan Tugas';
  return `<article class="ts-card ${k}">
   <div class="ts-head"><span class="ts-mapel">${esc(t.mapel)} · ${esc(t.kelas)}</span><span class="ts-pill">${STATUS[k]}</span></div>
   <h3>${esc(t.judul)}</h3>
   ${t.deskripsi?`<p class="ts-desc">${esc(t.deskripsi)}</p>`:''}
   ${tautan(t.linkMateri)}
   <div class="ts-info">
    <span>👤 ${esc(t.guru||'-')}</span>
    <span>🕒 Batas: ${fmt(t.batasWaktu)}</span>
    ${waktu?`<span class="ts-sisa">${waktu}</span>`:''}
    ${k==='nilai'&&a.nilai!=null?`<span class="ts-skor">Nilai: ${esc(a.nilai)}/${esc(t.nilaiMaks||100)}</span>`:''}
   </div>
   <a class="btn" href="${KERJAKAN}?id=${encodeURIComponent(t.id)}">${tombol}</a>
  </article>`;
 }

 function tampil(){
  const jumlah=k=>k==='semua'?tasks.length:tasks.filter(t=>jenis(t)===k).length;
  const list=tasks.filter(t=>aktif==='semua'||jenis(t)===aktif)
   .sort((a,b)=>URUTAN.indexOf(jenis(a))-URUTAN.indexOf(jenis(b))||ms(a.batasWaktu)-ms(b.batasWaktu));
  const kosong=tasks.length?'Tidak ada tugas pada kategori ini.':'Belum ada tugas yang diterbitkan untuk kelas Anda.';
  shell(`<div class="ts-filter">${Object.entries(FILTER).map(([k,v])=>`<button type="button" class="ts-chip" data-f="${k}" aria-pressed="${k===aktif}">${v} (${jumlah(k)})</button>`).join('')}</div>
   ${list.length?`<div class="ts-list">${list.map(kartu).join('')}</div>`:`<div class="card ts-muted">${kosong}</div>`}`);
  document.querySelectorAll('.ts-chip').forEach(b=>b.onclick=()=>{aktif=b.dataset.f;tampil();document.querySelector(`.ts-chip[data-f="${aktif}"]`).focus()});
 }

 async function daftar(){
  shell('<div class="card ts-muted">Memuat tugas...</div>');
  try{
   const list=await Memo.ambilTTL(`siswa:tugas:daftar:${ME.nis}:${ME.kelas}`,30e3,async()=>{const s=await col().where('kelas','==',ME.kelas).where('status','==','terbit').get();return s.docs.map(d=>({id:d.id,...d.data()}))},false,{deps:['tugas_online']});
   // Status pengumpulan dicache singkat; perubahan siswa membuang cache ini setelah simpan berhasil.
   const subs=await Promise.all(list.map(t=>Memo.ambilTTL(`siswa:tugas:pengumpulan:${t.id}:${ME.nis}`,15e3,async()=>{try{const d=await col().doc(t.id).collection('pengumpulan').doc(String(ME.nis)).get();return d.exists?d.data():null}catch(e){console.warn('pengumpulan',e.message);return null}},false,{deps:['tugas_online'],persist:false})));
   tasks=list.map((t,i)=>({...t,submission:subs[i]}));
   tampil();
  }catch(err){
   console.warn(err);
   shell(`<div class="card ts-muted">Tugas gagal dimuat (${esc(err.code||err.message||'error')}). Periksa koneksi internet. <button class="btn" id="ts-ulang">Coba lagi</button></div>`);
   $('ts-ulang').onclick=daftar;
  }
 }

 async function render(){if(ME.role!=='siswa')throw Error('Menu ini khusus siswa.');aktif='semua';return daftar()}
 return {render};
})();