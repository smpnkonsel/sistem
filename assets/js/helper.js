/* =====================================================
   HELPER UMUM: tema, periode, foto profil, mesin halaman (Page),
   form tunggal, profil saya, dan dasbor.
===================================================== */
// Periode yang dipilih pengguna di bilah atas (jika belum memilih, memakai periode aktif dari Pengaturan Aplikasi).
const TA=()=>LS.get('taPilih')||AKTIF.ta,SEM=()=>LS.get('semPilih')||AKTIF.sem;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(t,ok=true){if(window.SAKTIUI){window.SAKTIUI.toast(t,ok);return}const e=document.createElement('div');e.id='toast';e.textContent=t;e.style.background=ok?'var(--nm-bg)':'var(--nm-warn)';if(!ok)e.style.color='#fff';document.body.append(e);setTimeout(()=>e.remove(),2800)}
function exportCSV(name,head,rows){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const b=new Blob(['\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'});
 const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name+'.csv';a.click()}

/* ---------- Kelas: urutan wajar (VII < VIII < IX) ---------- */
const kunciKelas=k=>String(k??'').replace(/\s+/g,' ').trim().toUpperCase().replace(/[.\-_\s]+/g,'');
function urutKelas(a,b){const R={VII:7,VIII:8,IX:9,'7':7,'8':8,'9':9},f=k=>{const m=String(k).toUpperCase().replace(/[.\-_]+/g,' ').trim().match(/^(VIII|VII|IX|7|8|9)\s*(.*)$/);return m?[R[m[1]],m[2]]:[99,k]},x=f(a),y=f(b);
 return(x[0]-y[0])||String(x[1]).localeCompare(String(y[1]),'id',{numeric:true})}

/* ---------- Foto profil dari tautan Google Drive ---------- */
// Tautan "Bagikan > Siapa saja yang memiliki link" diubah menjadi alamat gambar yang bisa ditampilkan.
function fotoUrl(u){u=String(u||'').trim();if(!u)return'';
 const m=u.match(/\/file\/d\/([\w-]{10,})/)||u.match(/[?&]id=([\w-]{10,})/)||u.match(/\/d\/([\w-]{10,})/);
 if(m&&/google\.com/i.test(u))return'https://drive.google.com/thumbnail?id='+m[1]+'&sz=w400';
 return/^https:\/\//i.test(u)?u:''}
// Lingkaran foto; bila foto kosong/gagal dimuat, tampil huruf awal nama.
const avatar=(foto,nama,cls='')=>{const u=fotoUrl(foto);return`<span class="ava ${cls}"><i>${esc(String(nama||'?').trim().charAt(0).toUpperCase()||'?')}</i>${u?`<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</span>`};

/* ---------- Pilihan isian ---------- */
// Daftar tetap, atau @kelas / @mapel / @guru / @binaan (sesuai penugasan; admin semua).
async function opts(o){const nm=async c=>(await DB.list(c,{all:true})).map(x=>x.nama).filter(Boolean);
 if(Array.isArray(o))return o.map(v=>[v,v]);
 if(o=='@kelas'){let l;
  if(ADM()){const m=new Map();(await nm('kelas')).forEach(k=>m.set(kunciKelas(k),k));(await DB.list('siswa')).forEach(s=>{if(s.kelas&&!m.has(kunciKelas(s.kelas)))m.set(kunciKelas(s.kelas),s.kelas)});l=[...m.values()]}
  else l=SCOPE=='wali'?ME.waliKelas:ME.kelasAll;
  return[...l].sort(urutKelas).map(v=>[v,v])}
 if(o=='@mapel')return(ADM()?await nm('mapel'):ME.mapel).sort().map(v=>[v,v]);
 if(o=='@guru')return(await DB.list('users')).map(x=>[x.uid,x.nama]);
 if(o=='@binaan')return ME.binaan.map(b=>[b.nis,b.nama+' ('+b.kelas+')']);
 return[]}

// Pemeriksaan isian per koleksi (selain atribut required/min/max pada form).
// Data Mapel (admin) tidak memeriksa bobot: bobot nilai diisi guru di Guru > Pembelajaran > Mata Pelajaran
// (disimpan di koleksi kktp, jumlah formatif + sumatif + ujian harus 100% di sana).
const VALID={
 kalender:d=>d.sampai&&d.sampai<d.tanggal?'Tanggal "sampai" tidak boleh sebelum tanggal mulai.':''};

/* ---------- Perubahan data siswa merambat ke catatannya (relasi lewat NIS) ----------
   NAMA berubah  -> nama pada seluruh catatan (presensi, nilai, catatan, pelanggaran, remedial, pengayaan) ikut diperbarui.
   KELAS berubah -> kelas pada catatan LAMA dibiarkan (snapshot konteks saat dicatat: guru tetap melihat kelas yang ia ajar,
                    dan aturan Rules yang mengikat kelas+guru tidak terputus). Yang diperbarui hanya relasi AKTIF:
                    penugasan wali siswa (binaan) dan akun orang tua. Riwayat kelas dicatat di dokumen siswa (riwayatKelas).
   Dipanggil otomatis oleh Sinkron.setelahUbah (DB.update) dan oleh impor siswa. lama = data siswa sebelum diubah. */
async function rambatSiswa(nis,baru,lama={}){
 if(!nis)return 0;nis=String(nis);let n=0,b=fs.batch(),o=0;
 const rp=s=>String(s??'').replace(/\s+/g,' ').trim(),namaBerubah=lama.nama===undefined||rp(lama.nama)!==rp(baru.nama);
 const tulis=async(ref,d)=>{b.update(ref,d);n++;if(++o==400){await b.commit();b=fs.batch();o=0}};
 if(namaBerubah)for(const c of['presensi','nilai','catatan','pelanggaran','remedial','pengayaan'])
  for(const d of(await fs.collection(c).where('nis','==',nis).get()).docs)if(d.data().nama!==baru.nama)await tulis(d.ref,{nama:baru.nama});
 for(const d of(await fs.collection('penugasan').where('nis','==',nis).get()).docs){const x=d.data();
  if(x.jenis=='wali_siswa'&&(x.nama!==baru.nama||x.kelas!==baru.kelas))await tulis(d.ref,{nama:baru.nama,kelas:baru.kelas})}
 if(o)await b.commit();
 // Salinan profil siswa pada akun login siswa ikut diperbarui (bukan hanya akun orang tua).
 for(const d of(await fs.collection('users').where('nis','==',nis).get()).docs){
  if(d.data().role==='siswa'&&d.data().nama!==baru.nama){await d.ref.update({nama:baru.nama});n++}
 }
 // Salinan anak pada akun orang tua ikut diperbarui; catatan lama tetap snapshot kelas.
 for(const d of(await fs.collection('users').where('anakNis','array-contains',nis).get()).docs){const a=(d.data().anak||[]).map(x=>String(x.nis)==nis?{...x,nama:baru.nama,kelas:baru.kelas}:x);await d.ref.update({anak:a});n++}
 return n}

/* ---------- Mesin halaman ----------
   c={t,col,f:[[key,label,type,opsi]],ro,mon,acc,wa,opt:[kunci opsional],jenis}
   type: text|number|date|time|textarea|select|siswa (pilih siswa menurut kelas)|ro (tampil saja). */
async function Page(c){
 const m=document.getElementById('main'),$=id=>document.getElementById(id),F=c.f.filter(x=>x[2]!='ro'),OPT=c.opt||[];let rows=[],GN={},SIS=[],lim=200;   // lim: jumlah baris yang digambar (tabel ribuan baris tidak membekukan browser)
 const fil=c.fil?`<select id=fl aria-label="Saring"><option value="">Semua ${c.fil[1]}</option>${c.fil[2].map(v=>`<option>${esc(v)}</option>`).join('')}</select>`:'',
  extra=(c.extra||[]).map((x,i)=>`<button class=btn2 id=xb${i}>${x[0]}</button>`).join('');
 m.innerHTML=`<h1>${c.t}</h1>${c.ket?`<p><small>${c.ket}</small></p>`:''}<div class=alat><input id=q placeholder="Cari...">${fil}<span class=sp></span>${extra}${DB.canAdd(c.col,c)?'<button class=btn id=add>Tambah data</button>':''}<button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 id=pr>Cetak</button></div><div class=card><table><thead><tr>${c.f.map(x=>`<th>${x[1]}</th>`).join('')}<th></th></tr></thead><tbody id=tb><tr><td colspan=${c.f.length+1}>Memuat...</td></tr></tbody></table></div><div class=modal id=md hidden></div>`;document.body.append($('md'));
 const BN={};
 const cell=(r,x)=>esc(x[3]=='@guru'?GN[r[x[0]]]||r[x[0]]:x[3]=='@binaan'?(BN[r[x[0]]]||r.nama||r[x[0]]):r[x[0]]);
 async function load(paksa){try{
  if(c.f.some(x=>x[3]=='@guru'))(await opts('@guru')).forEach(([u,n])=>GN[u]=n);
  ME.binaan.forEach(b=>BN[b.nis]=b.nama);
  rows=(await DB.list(c.col,{paksa:!!paksa})).filter(r=>(!c.jenis||(r.jenis||'mapel')==c.jenis)&&(c.col!='siswa'||SCOPE!='wali'||ME.waliKelas.includes(r.kelas)));if(typeof c.sort=='function')rows.sort(c.sort);else if(c.sort)rows.sort((a,b)=>String(a[c.sort]||'').localeCompare(String(b[c.sort]||''),'id',{numeric:true}));draw()}catch(e){$('tb').innerHTML=`<tr><td colspan=${c.f.length+1}>Gagal memuat data.</td></tr>`;toast('Gagal memuat data: '+e.message,false)}}
 function draw(){const q=$('q').value.toLowerCase(),v=rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q)&&(!c.fil||!$('fl').value||(r[c.fil[0]]||c.fil[2][0])==$('fl').value));
  $('tb').innerHTML=v.slice(0,lim).map(r=>`<tr>${c.f.map(x=>`<td>${cell(r,x)}</td>`).join('')}<td>${c.wa?`<button class=btn2 data-w="${r.id}">Kirim WA</button> `:''}${!c.ro&&DB.can(c.col,r)?`<button class=btn2 data-e="${r.id}">Ubah</button> <button class="btn2 bahaya" data-d="${r.id}">Hapus</button>`:''}</td></tr>`).join('')||`<tr><td colspan=${c.f.length+1}>Belum ada data.</td></tr>`;
  if(v.length>lim)$('tb').insertAdjacentHTML('beforeend',`<tr><td colspan=${c.f.length+1}><button class=btn2 data-more=1>Tampilkan lebih banyak (${v.length-lim} baris lagi)</button></td></tr>`)}
 const attr=(k,t)=>(OPT.includes(k)?'':' required')+(t=='number'?(' min=0'+(['nilai','kktp','bf','bs','bu','batasHadir'].includes(k)?' max=100':'')+' step=any'):'');
 async function form(r={}){const md=$('md'),O={};
  for(const x of F)if(x[2]=='select')O[x[0]]=await opts(x[3]);
  if(F.some(x=>x[2]=='siswa'))SIS=await DB.list('siswa');
  md.hidden=false;
  md.innerHTML=`<form>${F.map(([k,l,t])=>`<label>${l}${t=='select'?`<select name=${k}${attr(k,t)}>${O[k].map(([v,n])=>`<option value="${esc(v)}"${r[k]==v?' selected':''}>${esc(n)}</option>`).join('')}</select>`:t=='siswa'?`<select name=${k} data-siswa${attr(k,t)}></select>`:t=='textarea'?`<textarea name=${k} rows=3${attr(k,t)}>${esc(r[k])}</textarea>`:`<input name=${k} type="${t||'text'}" value="${esc(c.col=='siswa'&&k=='nis'?(r.nis||r.id):r[k])}"${c.col=='siswa'&&k=='nis'&&r.id?' readonly title="NIS merupakan ID dokumen dan tidak dapat diubah di formulir ini"':''}${attr(k,t)}>`}</label>`).join('')}<div class=alat><button class=btn>Simpan</button><button type=button class=btn2 id=cn>Batal</button></div></form>`;
  const fm=md.firstChild,ss=fm.querySelector('[data-siswa]'),kl=fm.querySelector('[name=kelas]');
  // Daftar siswa mengikuti kelas yang dipilih.
  const isiSiswa=()=>{if(!ss)return;const cur=ss.value||r.nama;ss.innerHTML=SIS.filter(s=>!kl||s.kelas==kl.value).sort((a,b)=>a.nama>b.nama?1:-1).map(s=>`<option value="${esc(s.nama)}"${s.nama==cur?' selected':''}>${esc(s.nama)}</option>`).join('')||'<option value="">(belum ada siswa di kelas ini)</option>'};
  if(kl)kl.onchange=()=>{if(ss)ss.value='';isiSiswa()};isiSiswa();
  $('cn').onclick=()=>md.hidden=true;
  fm.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));const bt=fm.querySelector('.btn');
   try{
    const msg=VALID[c.col]&&VALID[c.col](d);if(msg)throw Error(msg);
    // Siswa dipilih dari daftar: simpan juga NIS (dipakai wali siswa & hak akses). Wali siswa memilih lewat NIS.
    if(F.some(x=>x[2]=='siswa')){const s=SIS.find(s=>s.nama==d.nama&&(!d.kelas||s.kelas==d.kelas));if(s){d.nis=s.nis||'';if(!d.kelas)d.kelas=s.kelas}}
    if(d.nis&&!d.nama){const b=ME.binaan.find(b=>b.nis==d.nis);if(b){d.nama=b.nama;d.kelas=b.kelas}}
    bt.disabled=true;
    if(c.col=='siswa'){
     if(!window.SiswaUmum)throw Error('SiswaUmum belum dimuat. Periksa tag script siswa-umum.js.');
     const ix=await SiswaUmum.muatIndeks(),hasil=SiswaUmum.terapkan(ix,d);
     if(hasil.status=='galat')throw Error(hasil.galat);
     if(hasil.status=='tetap'){md.hidden=true;toast('Siswa sudah ada dan datanya sama.');return}
     const simpan=await SiswaUmum.simpan([hasil.tulis]);
     if(simpan.rambatGagal)toast('Data siswa tersimpan, tetapi sinkronisasi catatan terkait gagal. Jalankan Pemeliharaan Data > Periksa & selaraskan relasi.',false);
    }else if(r.id)await DB.update(c.col,r.id,d);else if(c.acc)await buatAkun(d.email,d.password,d.nama,{nip:d.nip||''});else await DB.add(c.col,d,IDFROM[c.col]?String(d[IDFROM[c.col]]).trim().replace(/[\/\s]+/g,''):undefined);
    if(c.col=='penugasan')syncAkses().catch(()=>{});
    md.hidden=true;toast('Data tersimpan');load()}catch(x){bt.disabled=false;toast('Gagal menyimpan: '+x.message,false)}}}
 $('q').oninput=()=>{lim=200;draw()};if($('fl'))$('fl').onchange=()=>{lim=200;draw()};if($('add'))$('add').onclick=()=>form();
 $('pr').onclick=()=>{lim=1e9;draw();print()};   // cetak selalu memuat semua baris
 $('ex').onclick=()=>exportCSV(c.col,c.f.map(x=>x[1]),rows.map(r=>c.f.map(x=>cell(r,x))));
 $('tb').onclick=async e=>{const b=e.target,r=id=>rows.find(x=>x.id==id);
  if(b.dataset.more){lim+=200;draw()}
  if(b.dataset.e)form(r(b.dataset.e));
  if(b.dataset.d&&await SAKTIUI.confirm('Hapus data ini?',{judul:'Hapus data',bahaya:true,ok:'Ya, hapus'})){try{if(c.col=='siswa'){if(!window.SiswaUmum)throw Error('SiswaUmum belum dimuat. Periksa tag script siswa-umum.js.');await SiswaUmum.hapus(r(b.dataset.d))}else await DB.remove(c.col,b.dataset.d);if(c.col=='penugasan')syncAkses().catch(()=>{});toast('Data dihapus');load()}catch(x){toast('Gagal menghapus: '+x.message,false)}}
  if(b.dataset.w){const x=r(b.dataset.w);open('https://wa.me/'+String(x.hp).replace(/\D/g,'').replace(/^0/,'62')+'?text='+encodeURIComponent(x.pesan||''))}};
 load();const api={reload:()=>load(true),rows:()=>rows};(c.extra||[]).forEach((x,i)=>{const b=$('xb'+i);if(b)b.onclick=()=>x[1](api)});return api}

/* ---------- Form tunggal (satu dokumen): Profil Sekolah, Pengaturan Aplikasi ---------- */
// Baca dokumen tertentu; bila belum ada, pakai dokumen lama (ID acak) agar data lama tetap terbaca.
async function getSingle(col,id){return(await getDok(col,id))||{}}
async function ProfilSaya(){
 const m=document.getElementById('main'),adm=ADM(),role=ME.role;
 const guru=!adm&&role==='guru';   // PERBAIKAN: dipindah ke lingkup fungsi agar terbaca oleh handler simpan
 const fotoAwal=ME.foto||'';
 const izin=adm || !(typeof AKTIF!=='undefined' && AKTIF.ctl && AKTIF.ctl.izinKoreksiSendiri===false);
 const note=!izin?'<p class="card" style="border-left:4px solid var(--nm-warn)">Pengubahan data diri dinonaktifkan sementara oleh admin sekolah.</p>':'';
 if(guru && !window.GuruUmum)throw Error('GuruUmum belum dimuat. Periksa tag script guru-umum.js pada halaman ini.');
 if(!adm && role==='wali_murid' && !window.SiswaUmum)throw Error('SiswaUmum belum dimuat. Periksa tag script siswa-umum.js pada halaman ini.');
 // OPTIMASI: salinan data profil saat halaman dibuka, untuk mendeteksi perubahan tanpa membaca Firestore lagi.
 const snapProfil=()=>({nama:String(ME.nama||'').trim(),nip:String(ME.nip||'').trim(),hp:String(ME.hp||'').trim(),foto:String(ME.foto||'').trim()});
 let awal=snapProfil();
 if(role==='wali_murid'){
  m.innerHTML=`<h1>Profil Saya</h1>${note}<div class="grid g2"><div class=card><h3>Data Orang Tua</h3><form id=pf class=fm>
   <label>Nama<input name=nama value="${esc(ME.nama)}" ${izin?'required':'readonly'}></label>
   <label>Email (untuk masuk)<input value="${esc(ME.email)}" readonly></label>
   <label>No. HP<input name=hp value="${esc(ME.hp)}" inputmode=tel ${izin?'':'readonly'}></label>
   <label>Tautan foto profil<input name=foto id=ft value="${esc(fotoAwal)}" placeholder="https://drive.google.com/file/d/.../view" ${izin?'':'readonly'}></label>
   <div class=alat><button class=btn ${izin?'':'disabled'}>Simpan profil</button></div></form></div>
   <div class=card><h3>Ganti kata sandi</h3><form id=pw class=fm><label>Kata sandi lama<input type=password name=lama required autocomplete=current-password></label><label>Kata sandi baru (min. 6)<input type=password name=baru minlength=6 required autocomplete=new-password></label><label>Ulangi kata sandi baru<input type=password name=ulang minlength=6 required autocomplete=new-password></label><div class=alat><button class=btn>Ganti kata sandi</button></div></form></div></div>
   <h2>Data Anak</h2><div id=anak-profil><p>Memuat biodata anak...</p></div>`;
  const anakData=[];
  for(const a of (ME.anak||[])){
   try{const d=await fs.collection('siswa').doc(String(a.nis)).get();anakData.push({nis:String(a.nis),...(d.exists?d.data():{}),nama:(d.exists&&d.data().nama)||a.nama||'',kelas:(d.exists&&d.data().kelas)||a.kelas||'',jk:(d.exists&&d.data().jk)||a.jk||''})}
   catch(e){anakData.push({...a,nis:String(a.nis),gagal:true})}
  }
  const agama=['','Islam','Kristen','Katolik','Hindu','Buddha','Konghucu'];
  Q('anak-profil').innerHTML=anakData.length?anakData.map((a,i)=>`<section class="card" style="margin:12px 0"><h3>${esc(a.nama||'Anak')} — ${esc(a.kelas||'Kelas belum tercatat')}</h3>${a.gagal?'<p>Data anak belum dapat dimuat.</p>':''}
   <div class="grid g2"><div class=pr-row><span>NIS/NISN</span><b>${esc(a.nis)}</b></div><div class=pr-row><span>Kelas</span><b>${esc(a.kelas||'-')}</b></div><div class=pr-row><span>No. KK</span><b>${esc(a.nokk||'-')}</b></div></div>
   <form class="fm anak-edit" data-nis="${esc(a.nis)}"><label>Nama anak<input name=nama value="${esc(a.nama)}" ${izin?'required':'readonly'}></label>
   <label>Jenis kelamin<select name=jk ${izin?'':'disabled'}><option value="L" ${a.jk==='L'?'selected':''}>Laki-laki</option><option value="P" ${a.jk==='P'?'selected':''}>Perempuan</option></select></label>
   <label>Agama<select name=agama ${izin?'':'disabled'}>${agama.map(v=>`<option value="${v}" ${String(a.agama||'')===v?'selected':''}>${v||'Pilih agama'}</option>`).join('')}</select></label>
   <label>No. HP anak<input name=hp value="${esc(a.hp||'')}" inputmode=tel ${izin?'':'readonly'}></label>
   <div class=alat><button class=btn type=submit ${izin?'':'disabled'}>Simpan biodata anak</button></div></form>
   <div class=alat><button type=button class=btn2 data-koreksi-anak="${esc(a.nis)}">Ajukan koreksi</button></div><div id="status-koreksi-${esc(a.nis)}"><small>Memuat status permintaan...</small></div>
   <small>NIS, kelas, dan No. KK hanya dapat diubah melalui permintaan koreksi admin.</small></section>`).join(''):'<div class=card>Belum ada anak yang terhubung pada akun ini.</div>';
  document.querySelectorAll('[data-koreksi-anak]').forEach(b=>{const nis=b.dataset.koreksiAnak,a=anakData.find(x=>String(x.nis)===String(nis));b.onclick=()=>SiswaUmum.bukaFormKoreksi(ME,nis,a||{});SiswaUmum.tampilkanStatusKoreksi(Q('status-koreksi-'+nis),ME,nis)});
  document.querySelectorAll('.anak-edit').forEach(f=>f.onsubmit=async e=>{e.preventDefault();if(!izin)return;const nis=f.dataset.nis,v=Object.fromEntries(new FormData(f)),bt=f.querySelector('button');bt.disabled=true;
   try{const h=await SiswaUmum.sinkronProfil(ME,nis,v);toast(h.berubah?'Biodata anak tersimpan. Sinkronisasi catatan akan diproses admin.':'Tidak ada perubahan data.');}
   catch(x){toast('Gagal menyimpan biodata anak: '+x.message,false)}bt.disabled=false});
 }else{
  m.innerHTML=`<h1>Profil Saya</h1>${note}<div class="grid g2"><div class=card><h3>Data akun</h3><form id=pf class=fm>
   <div style="display:flex;gap:16px;align-items:center" id=pv>${avatar(ME.foto,ME.nama,'ava-lg')}<div><b>${esc(ME.nama)}</b><br><small>${adm?'Admin Sekolah':'Guru'}</small></div></div>
   <label>Nama<input name=nama value="${esc(ME.nama)}" ${izin?'required':'readonly'}></label>
   <label>Email (untuk masuk)<input value="${esc(ME.email)}" readonly></label>
   ${adm||guru?`<label>NIP<input name=nip value="${esc(ME.nip)}" ${adm?'required':(izin?'':'readonly')}></label>`:''}
   <label>No. HP<input name=hp value="${esc(ME.hp)}" inputmode=tel ${izin?'':'readonly'}></label>
   <label>Tautan foto profil (Google Drive)<input name=foto id=ft value="${esc(fotoAwal)}" placeholder="https://drive.google.com/file/d/..../view" ${izin?'':'readonly'}></label>
   <small>Cara: unggah foto ke Google Drive → Bagikan → Siapa saja yang memiliki link → Salin link.</small>
   <div class=alat><button class=btn type=submit ${izin?'':'disabled'}>Simpan profil</button></div></form></div>
   <div class=card><h3>Ganti kata sandi</h3><form id=pw class=fm><label>Kata sandi lama<input type=password name=lama required autocomplete=current-password></label><label>Kata sandi baru (min. 6)<input type=password name=baru minlength=6 required autocomplete=new-password></label><label>Ulangi kata sandi baru<input type=password name=ulang minlength=6 required autocomplete=new-password></label><div class=alat><button class=btn>Ganti kata sandi</button></div></form></div></div>`;
 }
 const pv=()=>{const el=Q('pv');if(el)el.firstElementChild.outerHTML=avatar(Q('ft').value,ME.nama,'ava-lg')};
 if(Q('ft'))Q('ft').onchange=pv;
 if(Q('pf'))Q('pf').onsubmit=async e=>{e.preventDefault();if(!izin)return;const v=Object.fromEntries(new FormData(e.target)),bt=e.target.querySelector('.btn');bt.disabled=true;
  try{
   const foto=String(v.foto||'').trim();if(foto&&!fotoUrl(foto))throw Error('Tautan foto harus berupa alamat https (disarankan tautan Google Drive).');
   const baru={nama:String(v.nama||'').trim(),hp:String(v.hp||'').trim(),foto,...((adm||guru)?{nip:String(v.nip||'').trim()}:{})};
   // OPTIMASI: tidak ada field yang berubah -> tidak ada query NIP dan tidak ada write sama sekali.
   if(Object.keys(baru).every(k=>baru[k]===awal[k])){toast('Tidak ada perubahan data.');bt.disabled=false;return}
   if(adm){await fs.collection('users').doc(ME.uid).update(baru);Object.assign(ME,baru);toast('Profil tersimpan');}
   else if(guru){const h=await GuruUmum.sinkronProfil(ME,{nama:baru.nama,nip:baru.nip,hp:baru.hp,foto});Object.assign(ME,h.profil);if(!h.adminIkut)toast('Profil tersimpan. Sebagian data terkait menunggu sinkronisasi admin.',false);else toast('Profil tersimpan dan data terkait diperbarui.');}
   else{if(baru.nama.length<2)throw Error('Nama minimal 2 karakter.');await fs.collection('users').doc(ME.uid).update(baru);Object.assign(ME,baru);toast('Profil orang tua tersimpan.');}
   awal=snapProfil();
   isiProfilSidebar();pv();
  }catch(x){toast('Gagal menyimpan: '+x.message,false)}bt.disabled=false};
 if(Q('pw'))Q('pw').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target)),bt=e.target.querySelector('.btn');
  if(v.baru!==v.ulang)return toast('Kata sandi baru dan ulangannya tidak sama.',false);bt.disabled=true;
  try{const us=auth.currentUser;await us.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(us.email,v.lama));await us.updatePassword(v.baru);
   if(!adm&&role==='guru'&&ME.guruDocId)await fs.collection('guru').doc(ME.guruDocId).update({sandi:'',sandiDiganti:true}).catch(()=>{});
   e.target.reset();toast('Kata sandi berhasil diganti')}
  catch(x){toast(['auth/wrong-password','auth/invalid-credential'].includes(x.code)?'Kata sandi lama salah.':'Gagal: '+(x.code||x.message),false)}bt.disabled=false}
}

/* Jalankan daftar operasi batch Firestore (tiap item: b => b.set/update/delete(...)), maks 400 per batch.
   Satu-satunya pelaksana batch bersama (dulu ada salinan di akademik.js dan tugas-jurnal.js). */
async function jalankanBatch(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = fs.batch();
    ops.slice(i, i + 400).forEach(f => f(b));
    await b.commit();
  }
}
