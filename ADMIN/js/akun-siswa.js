/* ADMIN > AKUN SISWA: akun dibuat dari data master berdasarkan NIS.
   Sandi awal disimpan di sagu_kredensial/{uid} (hanya admin yang boleh membaca/menulis).
   Revisi: sandi disembunyikan secara default (tombol Lihat per baris / Tampilkan semua)
   dan ditambah fitur Reset sandi per akun. */
const AkunSiswa=(()=>{
 const TTL=5*60*1000;
 const TITIK='••••••••••••';
 const email=nis=>String(nis).trim()+'@siswa.sagu.id';
 const acak=()=>{const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';const a=new Uint32Array(12);crypto.getRandomValues(a);return Array.from(a,x=>chars[x%chars.length]).join('')};
 const escA=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tunggu=ms=>new Promise(r=>setTimeout(r,ms));
 let rows=[],akun=new Map(),sandi=new Map(),tMuat=0,sibuk=false,batal=false,panelBuka=false;
 let lihat=new Set(),lihatSemua=false;

 function pasangCSS(){
  let st=document.getElementById('as-style');
  if(!st){st=document.createElement('style');st.id='as-style';document.head.appendChild(st)}
  st.textContent=`
  .as-wrap{width:100%;max-width:100%;min-width:0;box-sizing:border-box;overflow-x:hidden}
  .as-wrap *{box-sizing:border-box}
  .as-wrap h1{margin:0 0 4px}
  .as-sub{opacity:.75;margin:0 0 16px}
  .as-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:14px;width:100%}
  .as-stat{border-radius:14px;padding:14px 16px;background:rgba(37,99,235,.08);border:1px solid rgba(37,99,235,.18)}
  .as-stat b{display:block;font-size:26px;line-height:1.1}
  .as-stat span{font-size:12px;opacity:.75}
  .as-stat.ok{background:rgba(22,128,74,.09);border-color:rgba(22,128,74,.25)}
  .as-stat.no{background:rgba(217,119,6,.09);border-color:rgba(217,119,6,.28)}
  .as-card{width:100%;border-radius:16px;padding:16px;margin:0 0 14px;background:var(--card,#fff);box-shadow:0 2px 10px rgba(0,0,0,.06)}
  .as-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .as-search{flex:1 1 240px;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font:inherit}
  .as-sel{padding:10px;border-radius:10px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font:inherit}
  .as-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;cursor:pointer;background:#2563eb;color:#fff;transition:.15s}
  .as-btn:hover{filter:brightness(1.1)}
  .as-btn:disabled{opacity:.55;cursor:not-allowed}
  .as-btn.sec{background:rgba(128,128,128,.18);color:inherit}
  .as-btn.ok{background:#16804a}
  .as-btn.bad{background:#c0392b}
  .as-btn.sm{padding:6px 12px;font-size:13px}
  .as-note{font-size:12px;opacity:.75;margin:8px 0 0}
  .as-scroll{width:100%;overflow:auto;max-height:65vh;border-radius:12px}
  .as-table{width:100%;border-collapse:collapse;font-size:14px}
  .as-table th{position:sticky;top:0;background:rgba(37,99,235,.10);backdrop-filter:blur(6px);text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.4px;padding:10px;z-index:1}
  .as-table td{padding:9px 10px;border-bottom:1px solid rgba(128,128,128,.18)}
  .as-table tr:hover td{background:rgba(37,99,235,.05)}
  .as-badge{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700}
  .as-badge.ok{background:rgba(22,128,74,.14);color:#16804a}
  .as-badge.no{background:rgba(217,119,6,.15);color:#b45309}
  .as-prog{height:10px;border-radius:99px;background:rgba(128,128,128,.2);overflow:hidden;margin:10px 0 6px}
  .as-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2563eb,#16a34a);transition:width .2s}
  .as-result{width:100%;border-radius:14px;padding:14px;margin-top:12px;background:rgba(22,128,74,.07);border:1px solid rgba(22,128,74,.25)}
  .as-pw{font-family:ui-monospace,Consolas,monospace;font-weight:700;user-select:all}
  .as-mask{letter-spacing:2px;opacity:.55}
  .as-cell{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .as-warn{background:rgba(217,119,6,.10);border:1px solid rgba(217,119,6,.3);border-radius:10px;padding:9px 12px;font-size:13px;margin:10px 0}
  @media(max-width:700px){.as-stats{grid-template-columns:1fr}.as-table{min-width:620px}}
  `;
 }

 async function muat(paksa = false) {
  if (!ADM()) {
    throw new Error('Hanya admin yang dapat mengelola akun siswa.');
  }

  if (!paksa && rows.length && Date.now() - tMuat < TTL) {
    render();
    return;
  }

  try {
    console.group('PEMUATAN AKUN SISWA');

    console.log('UID admin:', auth.currentUser?.uid);
    console.log('Project:', firebase.app().options.projectId);

    // TAHAP 1: Membaca data master siswa.
    console.log('1. Membaca sagu_siswa...');

    const ss = await DB.list('siswa', {
      all: true,
      paksa: !!paksa
    });

    console.log('Siswa berhasil dibaca:', ss.length);

    // TAHAP 2: Membaca akun siswa.
    console.log('2. Membaca sagu_users...');

    const us = await fs.collection('users')
      .where('role', '==', 'siswa')
      .get();

    console.log('Akun siswa berhasil dibaca:', us.size);

    // TAHAP 3: Membaca kredensial siswa.
    console.log('3. Membaca sagu_kredensial...');

    const ks = await fs.collection('kredensial').get();

    console.log('Kredensial berhasil dibaca:', ks.size);

    // Susun data siswa.
    rows = ss.slice().sort((a, b) =>
      String(a.nama || '').localeCompare(
        String(b.nama || ''),
        'id'
      )
    );

    // Susun indeks akun berdasarkan NIS.
    akun = new Map(
      us.docs.map(d => {
        const data = d.data();

        return [
          String(data.nis || ''),
          {
            uid: d.id,
            ...data
          }
        ];
      })
    );

    // Susun indeks kredensial berdasarkan NIS.
    sandi = new Map(
      ks.docs.map(d => {
        const data = d.data();

        return [
          String(data.nis || ''),
          data.pw || ''
        ];
      })
    );

    tMuat = Date.now();

    render();

    console.log('PEMUATAN AKUN SISWA BERHASIL');
    console.groupEnd();

  } catch (e) {
    console.error(
      'GAGAL MEMUAT AKUN SISWA:',
      e.code,
      e.message,
      e
    );

    console.groupEnd();

    toast(
      'Gagal memuat akun siswa: ' +
      (e.message || 'Kesalahan Firestore')
    );

    throw e;
  }
 }

 function render(){
  pasangCSS();panelBuka=false;lihat.clear();lihatSemua=false;
  const kelas=[...new Set(rows.map(s=>s.kelas||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
  Q('main').innerHTML=`<div class="as-wrap"><h1>Akun Siswa Berdasarkan NIS</h1><p class="as-sub">Admin membuat akun dari data master siswa. Siswa masuk memakai NIS dan kata sandi awal yang dibuat sistem.</p>
  <div class="as-stats" id="as-stats"></div>
  <div class="as-card"><b>Petunjuk keamanan</b><p class="as-note">Kata sandi awal tersimpan di koleksi khusus yang hanya dapat dibaca admin. Jika siswa sudah mengganti sandinya, sandi awal ini tidak berlaku lagi. Sampaikan langsung kepada siswa; jangan bagikan di grup publik.</p>
   <div class="as-tools" style="margin-top:12px"><button class="as-btn ok" id="as-all" type="button"></button><button class="as-btn sec" id="as-show" type="button"></button><button class="as-btn sec" id="as-reload" type="button">Muat ulang</button></div>
   <div id="as-progress"></div><div id="as-result"></div></div>
  <div class="as-card"><div class="as-tools" style="margin-bottom:10px"><input id="as-q" class="as-search" placeholder="Cari nama, NIS, atau kelas..."><select id="as-kelas" class="as-sel"><option value="">Semua kelas</option>${kelas.map(k=>`<option>${escA(k)}</option>`).join('')}</select><select id="as-status" class="as-sel"><option value="">Semua status</option><option value="belum">Belum ada akun</option><option value="sudah">Sudah dibuat</option></select></div>
   <div class="as-scroll"><table class="as-table"><thead><tr><th>No.</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Status Akun</th><th>Aksi</th></tr></thead><tbody id="as-body"></tbody></table></div><p class="as-note" id="as-count"></p></div></div>`;
  let tm;Q('as-q').addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(gambar,150)});
  Q('as-kelas').onchange=gambar;Q('as-status').onchange=gambar;
  Q('as-reload').onclick=()=>{if(sibuk)return toast('Tunggu proses pembuatan selesai.',false);muat(true).catch(e=>toast(e.message,false))};
  Q('as-all').onclick=buatSemua;
  Q('as-show').onclick=()=>panelKred();
  ringkas();gambar();
 }

 function target(){return rows.filter(s=>!akun.has(String(s.nis).trim())&&/^[0-9]+$/.test(String(s.nis).trim()))}
 function ringkas(){
  const total=rows.length,sudah=rows.filter(s=>akun.has(String(s.nis).trim())).length,t=target().length;
  Q('as-stats').innerHTML=`<div class="as-stat"><b>${total}</b><span>Total siswa</span></div><div class="as-stat ok"><b>${sudah}</b><span>Akun sudah dibuat</span></div><div class="as-stat no"><b>${total-sudah}</b><span>Belum punya akun</span></div>`;
  const b=Q('as-all');if(b){b.textContent=`Buat semua akun (${t})`;b.disabled=sibuk||!t}
  const sh=Q('as-show');if(sh)sh.textContent=`Tampilkan daftar user (${sudah})`;
 }

 function gambar(){
  const q=Q('as-q').value.toLowerCase(),kl=Q('as-kelas').value,st=Q('as-status').value;
  const L=rows.filter(s=>{const a=akun.has(String(s.nis).trim());return(!kl||(s.kelas||'')===kl)&&(!st||(st==='sudah')===a)&&(String(s.nis)+' '+String(s.nama)+' '+String(s.kelas)).toLowerCase().includes(q)});
  Q('as-body').innerHTML=L.map((s,i)=>{const a=akun.has(String(s.nis).trim());return `<tr><td>${i+1}</td><td>${escA(s.nis)}</td><td>${escA(s.nama)}</td><td>${escA(s.kelas||'-')}</td><td>${a?'<span class="as-badge ok">Sudah dibuat</span>':'<span class="as-badge no">Belum ada</span>'}</td><td>${a?'<small>Akun aktif</small>':`<button class="as-btn sm" data-nis="${escA(s.nis)}" type="button">Buat akun</button>`}</td></tr>`}).join('')||'<tr><td colspan="6">Data siswa tidak ditemukan.</td></tr>';
  Q('as-count').textContent=`Menampilkan ${L.length} dari ${rows.length} siswa.`;
  Q('as-body').querySelectorAll('[data-nis]').forEach(b=>b.onclick=()=>buat(b.dataset.nis,b));
 }

 /* Satu akun: Auth + sagu_users/{uid} + sagu_kredensial/{uid}. Gagal di tengah → semua dibatalkan. */
 async function buatSatu(app,s){
  const nis=String(s.nis).trim(),pw=acak();let uid='',user=null;
  try{
   const cr=await app.auth().createUserWithEmailAndPassword(email(nis),pw);user=cr.user;uid=user.uid;
   await fs.collection('sagu_users').doc(uid).set({uid,nama:s.nama||nis,email:email(nis),role:'siswa',nis,aktif:true,dibuat:Date.now()});
   await fs.collection('sagu_kredensial').doc(uid).set({nis,pw,diubah:Date.now()});
   akun.set(nis,{uid,nis,nama:s.nama,email:email(nis),role:'siswa'});
   sandi.set(nis,pw);
   await app.auth().signOut().catch(()=>{});
   return{ok:true};
  }catch(e){
   console.error(e);
   if(uid){
    await fs.collection('sagu_kredensial').doc(uid).delete().catch(()=>{});
    await fs.collection('sagu_users').doc(uid).delete().catch(()=>{});
   }
   if(user)await user.delete().catch(()=>{});
   await app.auth().signOut().catch(()=>{});
   return{ok:false,e};
  }
 }
 const pesanGagal=e=>e.code==='auth/email-already-in-use'?'Akun Auth untuk NIS ini sudah ada, tetapi profil SAGU belum tersinkron. Perlu pemeriksaan admin.':(e.code==='auth/too-many-requests'?'Terlalu banyak permintaan ke Firebase. Tunggu beberapa menit lalu coba lagi.':(e.message||'Gagal membuat akun.'));
 async function bukaApp(){const app=firebase.initializeApp(CFG,'sagu_siswa_'+Date.now());await app.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);return app}
 async function tutupApp(app){if(!app)return;try{await app.auth().signOut()}catch(_){}await app.delete().catch(()=>{})}
 function segarkanPanel(){if(panelBuka)panelKred()}

 async function buat(nis,btn){
  if(sibuk)return toast('Tunggu proses lain selesai.',false);
  const s=rows.find(x=>String(x.nis).trim()===String(nis).trim());if(!s)return;
  if(akun.has(String(nis).trim()))return toast('Akun untuk NIS ini sudah tersedia.',false);
  if(!/^[0-9]+$/.test(String(nis).trim()))return toast('NIS harus berupa angka agar dapat digunakan untuk login.',false);
  sibuk=true;btn.disabled=true;btn.textContent='Membuat…';let app=null;
  try{
   app=await bukaApp();const r=await buatSatu(app,s);
   if(r.ok)toast('Akun berhasil dibuat. Klik "Tampilkan daftar user" untuk melihat sandinya.');
   else{toast(pesanGagal(r.e),false);btn.disabled=false;btn.textContent='Coba lagi'}
  }catch(e){console.error(e);toast(e.message||'Gagal membuat akun.',false);btn.disabled=false;btn.textContent='Coba lagi'}
  finally{await tutupApp(app);sibuk=false;ringkas();gambar();segarkanPanel()}
 }

 async function buatSemua(){
  if(sibuk)return;
  const T=target();if(!T.length)return toast('Semua siswa sudah punya akun.',false);
  const lewat=rows.filter(s=>!akun.has(String(s.nis).trim())&&!/^[0-9]+$/.test(String(s.nis).trim())).length;
  if(!confirm(`Buat ${T.length} akun siswa sekarang?${lewat?`\n${lewat} siswa dilewati karena NIS bukan angka.`:''}\nSetelah selesai, klik "Tampilkan daftar user" untuk melihat sandinya.`))return;
  sibuk=true;batal=false;ringkas();
  const P=Q('as-progress');let app=null,ok=0,gagal=[],i=0;
  P.innerHTML=`<div class="as-prog"><i id="as-bar"></i></div><div class="as-tools"><span class="as-note" id="as-ptxt" style="margin:0"></span><button class="as-btn bad sm" id="as-cancel" type="button">Batalkan</button></div>`;
  Q('as-cancel').onclick=()=>{batal=true;Q('as-cancel').disabled=true;Q('as-cancel').textContent='Membatalkan…'};
  try{
   app=await bukaApp();
   for(const s of T){
    if(batal)break;
    Q('as-ptxt').textContent=`Memproses ${++i} dari ${T.length}: ${s.nama||s.nis}`;
    const r=await buatSatu(app,s);
    if(r.ok)ok++;else{gagal.push({s,e:r.e});if(r.e?.code==='auth/too-many-requests'||r.e?.code==='auth/network-request-failed')break}
    Q('as-bar').style.width=Math.round(i/T.length*100)+'%';
    await tunggu(250);
   }
  }catch(e){console.error(e);toast(e.message||'Proses terhenti.',false)}
  finally{
   await tutupApp(app);sibuk=false;
   P.innerHTML=gagal.length?`<div class="as-warn"><b>${gagal.length} akun gagal:</b> ${gagal.slice(0,5).map(x=>escA(x.s.nama)+' ('+escA(pesanGagal(x.e))+')').join('; ')}${gagal.length>5?' …':''}</div>`:'';
   ringkas();gambar();segarkanPanel();
  }
  toast(`${ok} akun berhasil dibuat${gagal.length?`, ${gagal.length} gagal`:''}${batal?' (dibatalkan)':''}.`,!gagal.length);
 }

 /* ===== Panel daftar user: sandi tersembunyi secara default ===== */
 const dataKred=()=>rows.filter(s=>akun.has(String(s.nis).trim())).map(s=>{const n=String(s.nis).trim();return{nis:n,nama:s.nama||n,kelas:s.kelas||'',pw:sandi.get(n)||''}});

 function barisKred(){
  const A=dataKred();
  Q('as-kbody').innerHTML=A.map((k,i)=>{
   const t=lihatSemua||lihat.has(k.nis);
   const sel=k.pw
    ?`<div class="as-cell"><span class="${t?'as-pw':'as-mask'}">${t?escA(k.pw):TITIK}</span><button class="as-btn sec sm" data-eye="${escA(k.nis)}" type="button">${t?'Sembunyikan':'Lihat'}</button></div>`
    :'<small>tidak tersimpan (akun lama)</small>';
   const aksi=`<button class="as-btn bad sm" data-reset="${escA(k.nis)}" type="button" ${k.pw&&!sibuk?'':'disabled'} ${k.pw?'':'title="Sandi awal tidak tersimpan, reset tidak dapat dilakukan dari sini"'}>Reset sandi</button>`;
   return `<tr><td>${i+1}</td><td>${escA(k.nama)}</td><td>${escA(k.kelas||'-')}</td><td>${escA(k.nis)}</td><td>${sel}</td><td>${aksi}</td></tr>`;
  }).join('')||'<tr><td colspan="6">Belum ada akun.</td></tr>';
  const b=Q('as-eyeall');if(b)b.textContent=lihatSemua?'Sembunyikan semua sandi':'Tampilkan semua sandi';
 }

 function panelKred(){
  panelBuka=true;
  const A=dataKred(),n=A.filter(k=>k.pw).length;
  Q('as-result').innerHTML=`<div class="as-result"><b>Daftar user (${A.length} akun, ${n} sandi awal tersimpan)</b>
  <div class="as-warn">Sandi disembunyikan secara default. Klik "Lihat" pada baris yang diperlukan. Sandi yang tampil adalah sandi awal; jika siswa sudah menggantinya, sandi ini tidak berlaku lagi dan reset tidak dapat dilakukan dari sini. Rahasiakan data ini.</div>
  <div class="as-tools" style="margin-bottom:10px"><button class="as-btn sec sm" id="as-eyeall" type="button"></button><button class="as-btn sec sm" id="as-copy" type="button">Salin semua</button><button class="as-btn sec sm" id="as-csv" type="button">Unduh CSV</button><button class="as-btn sec sm" id="as-print" type="button">Cetak</button><button class="as-btn sec sm" id="as-tutup" type="button">Tutup</button></div>
  <div class="as-scroll" style="max-height:45vh"><table class="as-table"><thead><tr><th>No.</th><th>Nama</th><th>Kelas</th><th>User (NIS)</th><th>Sandi awal</th><th>Aksi</th></tr></thead><tbody id="as-kbody"></tbody></table></div></div>`;
  barisKred();
  Q('as-kbody').onclick=e=>{
   const eye=e.target.closest('[data-eye]'),rs=e.target.closest('[data-reset]');
   if(eye){const k=eye.dataset.eye;lihat.has(k)?lihat.delete(k):lihat.add(k);barisKred()}
   else if(rs&&!rs.disabled)reset(rs.dataset.reset,rs);
  };
  Q('as-eyeall').onclick=()=>{
   if(!lihatSemua&&!confirm('Tampilkan semua sandi awal di layar? Pastikan tidak ada orang lain yang melihat.'))return;
   lihatSemua=!lihatSemua;if(!lihatSemua)lihat.clear();barisKred();
  };
  Q('as-tutup').onclick=()=>{panelBuka=false;lihat.clear();lihatSemua=false;Q('as-result').innerHTML=''};
  const daftar=()=>dataKred().filter(k=>k.pw);
  Q('as-copy').onclick=()=>{const L=daftar();if(!L.length)return toast('Belum ada sandi tersimpan.',false);const t=L.map(k=>`${k.nama}${k.kelas?' ('+k.kelas+')':''}\nNIS: ${k.nis}\nKata sandi awal: ${k.pw}`).join('\n\n');navigator.clipboard?.writeText(t).then(()=>toast('Kredensial disalin.')).catch(()=>toast('Gagal menyalin. Gunakan Unduh CSV.',false))};
  Q('as-csv').onclick=()=>{const L=daftar();if(!L.length)return toast('Belum ada sandi tersimpan.',false);const c=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\ufeff'+['No,Nama,Kelas,User (NIS),Sandi Awal'].concat(L.map((k,i)=>[i+1,c(k.nama),c(k.kelas),c(k.nis),c(k.pw)].join(','))).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='akun-siswa-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
  Q('as-print').onclick=()=>{const L=daftar();if(!L.length)return toast('Belum ada sandi tersimpan.',false);const w=window.open('','_blank');if(!w)return toast('Pop-up diblokir browser.',false);w.document.write(`<html><head><title>Akun Siswa</title><style>body{font-family:Arial;padding:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:6px;font-size:13px;text-align:left}th{background:#eee}</style></head><body><h3>Kredensial Awal Akun Siswa</h3><table><tr><th>No.</th><th>Nama</th><th>Kelas</th><th>User (NIS)</th><th>Sandi Awal</th></tr>${L.map((k,i)=>`<tr><td>${i+1}</td><td>${escA(k.nama)}</td><td>${escA(k.kelas||'-')}</td><td>${escA(k.nis)}</td><td>${escA(k.pw)}</td></tr>`).join('')}</table><p>Rahasia. Serahkan langsung kepada siswa yang bersangkutan.</p></body></html>`);w.document.close();w.print()};
 }

 /* ===== Reset sandi: login sebagai siswa dengan sandi tersimpan → updatePassword → simpan sandi baru =====
    Hanya berhasil jika siswa belum mengganti sandinya sendiri. */
 async function reset(nis,btn){
  if(sibuk)return toast('Tunggu proses lain selesai.',false);
  const s=rows.find(x=>String(x.nis).trim()===String(nis).trim()),lama=sandi.get(nis);
  if(!s||!akun.has(nis))return toast('Akun tidak ditemukan.',false);
  if(!lama)return toast('Sandi awal tidak tersimpan, reset tidak dapat dilakukan dari sini.',false);
  if(!confirm(`Reset sandi ${s.nama||nis} (NIS ${nis})?\nSandi baru dibuat acak dan sandi lama tidak berlaku lagi.`))return;
  sibuk=true;ringkas();btn.disabled=true;btn.textContent='Mereset…';
  let app=null,baru=acak(),uid=akun.get(nis).uid,diganti=false;
  try{
   app=await bukaApp();
   const cr=await app.auth().signInWithEmailAndPassword(email(nis),lama);
   uid=uid||cr.user.uid;
   await cr.user.updatePassword(baru);diganti=true;
   try{await fs.collection('sagu_kredensial').doc(uid).set({nis,pw:baru,diubah:Date.now()})}
   catch(e1){
    await tunggu(500);
    try{await fs.collection('sagu_kredensial').doc(uid).set({nis,pw:baru,diubah:Date.now()})}
    catch(e2){alert(`Sandi sudah diganti tetapi gagal tersimpan di database.\nCatat sekarang:\nNIS: ${nis}\nSandi baru: ${baru}`);throw e2}
   }
   sandi.set(nis,baru);lihat.add(nis);
   toast(`Sandi ${s.nama||nis} berhasil direset.`);
  }catch(e){
   console.error(e);
   const c=e.code;
   if(!diganti&&(c==='auth/wrong-password'||c==='auth/invalid-credential'||c==='auth/invalid-login-credentials'))
    toast('Reset gagal: siswa sudah mengganti sandinya sendiri. Perlu reset lewat Cloud Function/Admin SDK.',false);
   else if(c==='auth/too-many-requests')toast('Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.',false);
   else if(c==='auth/user-not-found')toast('Akun Auth tidak ditemukan untuk NIS ini.',false);
   else toast(e.message||'Gagal mereset sandi.',false);
  }finally{
   await tutupApp(app);sibuk=false;ringkas();if(panelBuka)barisKred();
  }
 }

 return{muat};
})();