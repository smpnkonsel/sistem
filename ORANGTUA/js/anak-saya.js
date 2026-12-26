/* =====================================================
   ORANG TUA > ANAK SAYA  (versi dioptimalkan)
   Beranda, Profil Anak, Kehadiran, Pelanggaran, Jadwal & Informasi (jadwal, pesan, surat, kalender).
   - Orang tua hanya membaca data anaknya (hak akses diatur firestore.rules lewat sagu_users.anakNis).
   - Nama peran di database tetap "wali_murid"; tampilan memakai istilah "Orang Tua".
   - Semua query memakai where('nis','==',NIS anak) / where('kelas','==',kelas anak),
     hasilnya di-cache selama sesi (tombol "Muat ulang" untuk menyegarkan manual).
   - Tidak ada listener realtime (onSnapshot).
   - Banyak anak (No. KK): daftar anak otomatis mengikuti indeks sagu_kk (dicek sekali per sesi tab,
     ortuSinkronKK); kelas/jk/nama dilengkapi dari sagu_siswa sekali per muat halaman (ortuLengkapi);
     anak terpilih disimpan di sessionStorage.
   - Tidak ada fitur "Hubungkan anak": anak dengan No. KK sama langsung muncul di akun orang tua.
===================================================== */

/* ---------- Helper lama (nama & perilaku dipertahankan) ---------- */
const pilihAnak=()=>ME.anak.length>1?`<label>Anak<select id=an>${ME.anak.map(a=>`<option value="${esc(a.nis)}"${String(a.nis)==String(ORTU.pilih)?' selected':''}>${esc(a.nama)} (${esc(a.kelas)})</option>`).join('')}</select></label>`:`<input type=hidden id=an value="${esc(ME.anak[0]?.nis||'')}">`;
const ortuAnakLabel=x=>{const a=ME.anak.find(z=>String(z.nis)==String(x.nis));return a?`${a.nama} (${a.kelas})`:(x.nama||'-')};
const anakDipilih=()=>{const a=ME.anak.find(x=>String(x.nis)==String(Q('an')?.value))||ME.anak[0];if(a)ortuSimpanPilih(a.nis);return a};
const ortuPasangPilih=fn=>{const el=Q('an');if(el)el.onchange=()=>fn(anakDipilih())};
const kosongAnak=j=>{ortuCss();Q('main').innerHTML=`<h1>${j}</h1><div class=card>Akun Anda belum terhubung dengan data anak. Pastikan No. KK yang Anda daftarkan sama dengan data sekolah, atau hubungi admin sekolah.</div>`};

/* ---------- Cache sesi + loader per NIS ---------- */
// Pilihan anak dibaca dari sessionStorage (cache memori hilang tiap pindah halaman)
const ORTU={sig:'',c:new Map(),pilih:(()=>{try{return sessionStorage.getItem('ortuPilih')||''}catch(_){return''}})()};
const ortuSimpanPilih=n=>{ORTU.pilih=String(n);try{sessionStorage.setItem('ortuPilih',ORTU.pilih)}catch(_){}};
const ortuBersih=()=>ORTU.c.clear();
const ortuAmbil=(kunci,fn)=>{
 const sig=ME.anak.map(a=>String(a.nis)).sort().join(',');   // diurutkan, agar pengurutan anak tidak membuang cache
 if(ORTU.sig!==sig){ORTU.c.clear();ORTU.sig=sig}            // ganti akun/anak => cache dibuang
 if(!ORTU.c.has(kunci)){const p=Promise.resolve().then(fn);ORTU.c.set(kunci,p);p.catch(()=>{if(ORTU.c.get(kunci)===p)ORTU.c.delete(kunci)})}
 return ORTU.c.get(kunci)};
const ortuDoc=(kol,nis)=>ortuAmbil(kol+':'+nis,async()=>(await fs.collection(kol).where('nis','==',String(nis)).get()).docs.map(d=>({id:d.id,...d.data()})));
const ortuLibur=()=>ortuAmbil('libur',()=>hariLibur());

/* PRESENSI: ada dua format di Firestore (lihat ratakanPresensi di util.js).
   lama = satu dokumen per siswa (field nis di level atas)  -> where('nis','==',...)
   baru = satu dokumen per PERTEMUAN kelas (rows[] berisi seluruh siswa) -> TIDAK dibaca orang tua
          (Rules tidak bisa memastikan orang tua hanya melihat anaknya dari dokumen gabungan).
   Sebagai gantinya guru juga menulis ringkasan per siswa per bulan di koleksi presensi_siswa
   (id "nis_YYYY-MM", field nis di level atas, isi data{kunciPertemuan:{tanggal,mapel,pertemuan,status,...}}).
   Orang tua membaca 1 dokumen per anak per bulan lewat where('nis','==',...), memakai aturan sanak() yang sama. */
const ortuPresensiRingkas=nis=>ortuAmbil('presensiRingkas:'+nis,async()=>{
 const s=await fs.collection('presensi_siswa').where('nis','==',String(nis)).get(),out=[];
 s.docs.forEach(d=>{const x=d.data();Object.values(x.data||{}).forEach(r=>out.push({nis:x.nis,nama:x.nama,...r,kelas:r.kelas||x.kelas}))});
 return out});
const ortuPresensi=nis=>ortuAmbil('presensiOk:'+nis,async()=>{
 const [lb,lama,baru]=await Promise.all([ortuLibur(),ortuDoc('presensi',nis),ortuPresensiRingkas(nis)]);
 const k=p=>`${p.tanggal}|${p.kelas}|${p.mapel}|${+p.pertemuan||1}`,ada=new Set(baru.map(k));
 return [...baru,...lama.filter(p=>!ada.has(k(p)))]
  .filter(x=>!lb(x.tanggal))
  .sort((x,y)=>String(y.tanggal||'').localeCompare(String(x.tanggal||''))||(+y.pertemuan||0)-(+x.pertemuan||0))});

const ortuWali=kelas=>ortuAmbil('kelas:'+kelas,async()=>{if(!kelas)return'';const s=await fs.collection('kelas').where('nama','==',kelas).limit(1).get();return s.empty?'':(s.docs[0].data().wali||'')});
// Wali siswa dibaca terpisah: bila data penugasan tidak bisa dibaca, halaman tetap tampil
const ortuWaliSiswa=nis=>ortuAmbil('ws:'+nis,async()=>{try{
 const s=await fs.collection('penugasan').where('nis','==',String(nis)).where('jenis','==','wali_siswa').get();
 return [...new Set(s.docs.map(d=>d.data()).filter(x=>pnBerlaku(x)).map(x=>x.guru).filter(Boolean))].join(', ')}catch(_){return''}});
const ortuSiswa=a=>ortuAmbil('siswa:'+a.nis,async()=>{const s=await fs.collection('siswa').where('nis','==',String(a.nis)).limit(1).get();return s.empty?a:{...a,...s.docs[0].data()}});
const ortuKalender=()=>ortuAmbil('kalender',async()=>(await DB.list('kalender')).slice().sort((a,b)=>String(a.tanggal||'').localeCompare(String(b.tanggal||''))));
const ortuJadwal=k=>ortuAmbil('jadwal:'+k,async()=>(await fs.collection('jadwal').where('kelas','==',k).get()).docs.map(d=>({id:d.id,...d.data()})).filter(x=>jadwalBerlaku(x)).filter(j=>!j.ta||j.ta==AKTIF.ta));

/* Sinkron daftar anak dengan indeks sagu_kk/{nokk}: SEKALI per sesi tab.
   Biaya: 1 read; 1 write hanya bila daftar anak berbeda (mis. adik ditambahkan admin setelah pendaftaran).
   ME.anak/ME.anakNis diperbarui di tempat, jadi tidak perlu memuat ulang halaman.
   Bila Rules belum mengizinkan update, gagal diam-diam (console.warn) dan tidak diulang pada sesi ini. */
const ortuSinkronKK=async()=>{
 const kk=String(ME.nokk||'');
 if(!/^\d{16}$/.test(kk))return false;                    // akun lama tanpa No. KK: dilewati
 const kunci='ortuKK:'+kk;
 try{if(sessionStorage.getItem(kunci))return false}catch(_){}
 try{
  const idx=await fs.collection('kk').doc(kk).get();        // 1 read
  try{sessionStorage.setItem(kunci,'1')}catch(_){}
  const peta=idx.exists?(idx.data().anak||{}):{},nis=Object.keys(peta);
  if(!nis.length)return false;
  const sama=nis.length===ME.anak.length&&nis.every(n=>ME.anak.some(a=>String(a.nis)===n));
  if(sama)return false;                                     // tidak berubah: tidak menulis
  const uid=ortuUid();if(!uid)return false;
  const anak=nis.map(n=>{const lama=ME.anak.find(a=>String(a.nis)===n);return lama||{nis:n,nama:peta[n]||'',kelas:'',jk:''}});
  await fs.collection('users').doc(uid).update({anakNis:nis,anak:anak.map(a=>({nis:a.nis,nama:a.nama||'',kelas:a.kelas||'',jk:a.jk||''}))});   // 1 write
  ME.anak.splice(0,ME.anak.length,...anak);ME.anakNis=nis;  // dasbor langsung memakai daftar baru
  ortuBersih();return true}
 catch(e){console.warn('Sinkron anak dari KK gagal:',e&&e.code||e);return false}};

/* Lengkapi kelas/jk/nama semua anak dari sagu_siswa (1 read per anak, sekali per muat halaman; dipakai ulang oleh ortuSiswa).
   Profil dari No. KK hanya berisi NIS + nama, jadi kelas harus diambil di sini. Anak diurutkan: kelas kecil -> besar, lalu nama. */
const ortuLengkapi=async()=>{
 await ortuSinkronKK();
 return ortuAmbil('lengkap',async()=>{
  await Promise.all(ME.anak.map(async a=>{try{const s=await ortuSiswa(a);if(s.kelas)a.kelas=s.kelas;if(s.jk)a.jk=s.jk;if(s.nama)a.nama=s.nama}catch(_){}}));
  ME.anak.sort((x,y)=>urutKelas(String(x.kelas||''),String(y.kelas||''))||String(x.nama||'').localeCompare(String(y.nama||''),'id'));
  return true})};

const ortuUid=()=>ME.uid||ME.id||(typeof auth!='undefined'&&auth&&auth.currentUser&&auth.currentUser.uid)||(typeof firebase!='undefined'&&firebase.auth&&firebase.auth().currentUser&&firebase.auth().currentUser.uid)||'';
const ortuWkt=v=>v&&v.toMillis?v.toMillis():(+v||0);
const ortuUrut=L=>L.sort((x,y)=>ortuWkt(y.dibuat)-ortuWkt(x.dibuat)||String(y.tanggal||'').localeCompare(String(x.tanggal||'')));
async function pesanAnak(){const L=await Promise.all(ME.anak.map(a=>ortuDoc('pesan',a.nis)));return ortuUrut(L.flat().filter(x=>ME.anak.some(a=>String(a.nis)==String(x.nis))))}
async function suratAnak(){const L=await Promise.all(ME.anak.map(a=>ortuDoc('surat',a.nis)));return ortuUrut(L.flat().filter(x=>ME.anak.some(a=>String(a.nis)==String(x.nis))))}

/* ---------- Helper tampilan ---------- */
const ox=v=>esc(v==null?'':String(v));
const otgl=t=>t?tglID(t,1):'-';
const otglp=t=>t?tglID(t):'-';
const ortuPoin=L=>L.reduce((s,x)=>s+(+x.poin||0),0);
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const IKON={
 check:'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
 x:'<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
 warn:'<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
 mail:'<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
 cal:'<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
 file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
 user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
 refresh:'<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
 bar:'<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
 info:'<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'};
const ortuIk=n=>`<svg class=ortu-ic viewBox="0 0 24 24" aria-hidden="true">${IKON[n]||''}</svg>`;
const ortuMuat=t=>`<div class=ortu-load><span class=ortu-spin></span>${t||'Memuat data...'}</div>`;
const ortuKosong=(i,t)=>`<div class=ortu-kosong>${ortuIk(i)}<div>${t}</div></div>`;
const ortuTb=(h,r)=>`<div class=ortu-scroll>${tabel(h,r)}</div>`;
const ortuMore=(kunci,sisa)=>sisa>0?`<p style="text-align:center"><button class=btn2 data-more="${ox(kunci)}">Tampilkan lebih banyak (${sisa} lagi)</button></p>`:'';
function ortuGalat(el,e,ulang){
 el.innerHTML=`<div class=card><p class=bahaya>Gagal memuat data${e&&e.message?': '+ox(e.message):''}.</p><button class=btn2 data-ulang=1>Coba lagi</button></div>`;
 el.querySelector('[data-ulang]').onclick=ulang;toast('Gagal memuat: '+((e&&e.message)||e),false)}
function ortuCss(){
 if(document.getElementById('ortu-css'))return;
 const s=document.createElement('style');s.id='ortu-css';
 s.textContent=`
.ortu-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}
.ortu-head h3{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}
.ortu-ava{width:42px;height:42px;border-radius:50%;background:#0f766e;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;flex:0 0 auto}
.ortu-badge{display:inline-block;padding:2px 10px;border-radius:999px;background:#ccfbf1;color:#115e59;font-size:.78rem;font-weight:600;white-space:nowrap}
.ortu-badge.w{background:#fef3c7;color:#92400e}.ortu-badge.r{background:#fee2e2;color:#991b1b}
.ortu-ic{width:18px;height:18px;vertical-align:-3px;margin-right:6px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ortu-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
.ortu-scroll table{min-width:480px}
.ortu-bar{display:flex;height:14px;border-radius:7px;overflow:hidden;background:#e5e7eb;margin-top:10px}
.ortu-bar i{display:block;height:100%}
.ortu-leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.82rem;margin:6px 0 10px}
.ortu-leg span:before{content:"";display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;background:var(--c)}
.ortu-bln{display:flex;align-items:stretch;gap:6px;height:130px;overflow-x:auto;padding-top:4px}
.ortu-bln>div{flex:1 0 38px;display:flex;flex-direction:column;align-items:center;font-size:.7rem;text-align:center}
.ortu-col{flex:1;min-height:0;width:100%;display:flex;align-items:flex-end;justify-content:center}
.ortu-col b{display:block;width:100%;max-width:28px;border-radius:4px 4px 0 0;background:#0f766e;min-height:2px}
.ortu-tab{display:flex;gap:6px;overflow-x:auto;margin:0 0 14px;padding-bottom:4px;-webkit-overflow-scrolling:touch}
.ortu-tab button{flex:0 0 auto;border:1px solid #99f6e4;background:#fff;color:#0f766e;border-radius:999px;padding:7px 14px;cursor:pointer;font:inherit;font-size:.88rem;white-space:nowrap}
.ortu-tab button.on{background:#0f766e;color:#fff;border-color:#0f766e}
.ortu-load,.ortu-kosong{text-align:center;padding:22px 12px;color:#64748b}
.ortu-kosong .ortu-ic{width:30px;height:30px;display:block;margin:0 auto 8px;opacity:.6}
.ortu-spin{display:inline-block;width:16px;height:16px;border:2px solid #99f6e4;border-top-color:#0f766e;border-radius:50%;margin-right:8px;vertical-align:-3px;animation:ortuspin .8s linear infinite}
@keyframes ortuspin{to{transform:rotate(360deg)}}
.ortu-filter{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin:0 0 12px}
.ortu-info{border-left:4px solid #0f766e;padding:10px 14px;border-radius:14px;box-shadow:var(--nm-in-s);margin:8px 0;font-size:.9rem;overflow-wrap:anywhere}
.ortu-info.w{border-color:var(--nm-warn,#d97706)}.ortu-info.r{border-color:#dc2626}
.ortu-meter{height:10px;border-radius:5px;background:#e5e7eb;overflow:hidden;margin:6px 0 4px}
.ortu-meter i{display:block;height:100%;background:#0f766e}
.ortu-meter.w i{background:#d97706}.ortu-meter.r i{background:#dc2626}
.pesan-ortu{overflow-wrap:anywhere}
@media(max-width:600px){.ortu-ava{width:36px;height:36px}.ortu-tab button{padding:6px 11px}}`;
 document.head.appendChild(s)}
const ortuPesanHtml=x=>{
 const adm=x.peran=='admin',nm=adm?'Kepala Sekolah':(x.guru||x.dari||'Sekolah'),per=adm?'Kepala Sekolah':x.peran=='guru'?'Guru':(x.peran||'');
 return`<div class=pesan-ortu><small>${ox(otgl(x.tanggal))} &middot; <b>${ox(nm)}</b>${per&&per!=nm?' ('+ox(per)+')':''} &middot; Untuk: <b>${ox(ortuAnakLabel(x))}</b></small><div style="white-space:pre-line">${ox(x.pesan)}</div></div>`};
const ortuBar=f=>{
 const n=f.length;if(!n)return'';
 const S=[['Hadir','#0f766e'],['Izin','#2563eb'],['Sakit','#d97706'],['Alpa','#dc2626']],c=S.map(([s])=>f.filter(x=>x.status==s).length);
 return`<div class=ortu-bar role=img aria-label="Komposisi kehadiran">${S.map(([s,col],i)=>c[i]?`<i style="width:${c[i]/n*100}%;background:${col}" title="${s}: ${c[i]}"></i>`:'').join('')}</div><div class=ortu-leg>${S.map(([s,col],i)=>`<span style="--c:${col}">${s} ${c[i]} (${Math.round(c[i]/n*100)}%)</span>`).join('')}</div>`};
const ortuBarisKal=(k,lalu,hari)=>{
 const akhir=k.sampai||k.tanggal,jalan=k.tanggal<=hari&&akhir>=hari;
 return`<tr${lalu?' style="opacity:.6"':''}><td>${ox(otglp(k.tanggal))}${k.sampai&&k.sampai!=k.tanggal?' s.d. '+ox(otglp(k.sampai)):''}${jalan?' <span class=ortu-badge>Berlangsung</span>':''}</td><td>${ox(k.jenis)}</td><td>${ox(k.ket)}</td></tr>`};

/* ---------- Lihat Detail anak (dari Beranda) ---------- */
async function ortuDetailAnak(nis){
 const a=ME.anak.find(x=>String(x.nis)==String(nis));if(!a)return;
 ortuSimpanPilih(a.nis);   // menu Kehadiran & Pelanggaran akan langsung membuka anak ini (tersimpan lintas halaman)
 const m=bukaModal(`<div class="bt-head"><h3>${ox(a.nama)} &mdash; ${ox(a.kelas)}</h3><button class=btn2 id=dx>Tutup</button></div><div id=dd>${ortuMuat()}</div>`,760);
 m.querySelector('#dx').onclick=tutupModal;
 try{
  const bp=+AKTIF.batasPoin||50,s=await ortuSiswa(a);
  const [p,pl,ps,wk,ws]=await Promise.all([ortuPresensi(a.nis),ortuDoc('pelanggaran',a.nis),ortuDoc('pesan',a.nis),ortuWali(s.kelas),ortuWaliSiswa(a.nis)]);
  const c=t=>p.filter(x=>x.status==t).length,poin=ortuPoin(pl),pl3=[...pl].sort((x,y)=>String(y.tanggal||'').localeCompare(String(x.tanggal||''))).slice(0,3),ps3=ortuUrut([...ps]).slice(0,3);
  m.querySelector('#dd').innerHTML=ortuTb(['Data','Keterangan'],[['NIS/NISN',s.nis],['Kelas',s.kelas],['Wali kelas',wk||'-'],['Wali siswa',ws||'-']].map(r=>`<tr><td>${r[0]}</td><td>${ox(r[1])}</td></tr>`))
   +`<div class=grid>${[['Hadir',c('Hadir')],['Izin',c('Izin')],['Sakit',c('Sakit')],['Alpa',c('Alpa')]].map(([l,v])=>`<div class="card stat"><span>${l}</span><b>${v}</b></div>`).join('')}</div>`
   +`<p>Kehadiran ${p.length?pct(c('Hadir'),p.length)+'%':'-'} dari ${p.length} pertemuan.</p>${ortuBar(p)}`
   +`<h4>Pelanggaran (total ${poin} dari ${bp} poin)</h4>${pl3.length?ortuTb(['Tanggal','Pelanggaran','Poin'],pl3.map(x=>`<tr><td>${ox(otgl(x.tanggal))}</td><td>${ox(x.jenis)}</td><td>${ox(x.poin)}</td></tr>`)):'<small>Belum ada catatan.</small>'}`
   +`<h4>Pesan terbaru</h4>${ps3.map(ortuPesanHtml).join('')||'<small>Belum ada pesan.</small>'}`
   +`<small>Menu Kehadiran dan Pelanggaran akan membuka ${ox(a.nama)} terlebih dahulu.</small>`}
 catch(e){const d=m.querySelector('#dd');if(d)d.innerHTML='<p class=bahaya>Gagal memuat detail: '+ox(e.message)+'</p>'}}

/* ---------- Unduh surat sebagai PDF ---------- */
// Pustaka html2pdf baru dimuat saat tombol "Unduh PDF" pertama kali ditekan
const ORTU_PDF_LIB='https://cdn.jsdelivr.net/npm/html2pdf.js@0.14.0/dist/html2pdf.bundle.min.js';
let ortuPdfJanji=null;
const ortuPdfLib=()=>window.html2pdf?Promise.resolve():ortuPdfJanji||(ortuPdfJanji=new Promise((ok,gagal)=>{
 const s=document.createElement('script');s.src=ORTU_PDF_LIB;
 s.onload=ok;s.onerror=()=>{s.remove();ortuPdfJanji=null;gagal(new Error('pembuat PDF tidak bisa dimuat, periksa koneksi internet'))};
 document.head.appendChild(s)}));
const ortuNamaPdf=x=>['Surat',x.perihal,x.nama||ortuAnakLabel(x),x.tanggal].filter(Boolean).join('_').replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,120)+'.pdf';
// Logo/ttd/stempel dari Google Drive harus diubah menjadi data URL agar bisa disalin ke PDF
const ortuIdDrive=u=>/^https:\/\/(drive|lh3)\.google(usercontent)?\.com\//.test(u)?(u.match(/(?:\/d\/|[?&]id=)([\w-]{10,})/)||[])[1]:'';
const ortuDataUrl=async u=>{
 const id=ortuIdDrive(u),r=await fetch(id?`https://lh3.googleusercontent.com/d/${id}=w1000`:u,{referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const b=await r.blob();if(!b.type.startsWith('image/'))throw Error('bukan gambar');
 return new Promise((ok,gagal)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>gagal(f.error);f.readAsDataURL(b)})};
// HTML diurai tanpa memuat gambar dulu, jadi onerror bawaan kop/ttd tidak sempat menyembunyikan gambar
async function ortuTanamGambar(html){
 const d=new DOMParser().parseFromString(html,'text/html');let gagal=0;
 await Promise.all([...d.images].map(async g=>{
  const u=g.getAttribute('src')||'';if(!u||u.startsWith('data:'))return;
  try{g.setAttribute('src',await ortuDataUrl(new URL(u,location.href).href))}
  catch(e){gagal++;console.warn('Gambar surat gagal dimuat:',u,e&&e.message||e)}}));
 return{html:d.body.innerHTML,gagal}}
async function ortuUnduhSurat(x,tombol){
 const teks=tombol.innerHTML;tombol.disabled=true;tombol.textContent='Menyiapkan...';
 try{
  await ortuPdfLib();
  const {html,gagal}=await ortuTanamGambar(htmlSurat(x));
  const el=document.createElement('div');el.style.cssText='background:#fff;color:#000';el.innerHTML=html;
  await window.html2pdf().set({
   margin:15,filename:ortuNamaPdf(x),
   image:{type:'jpeg',quality:.98},
   html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff'},
   jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},
   pagebreak:{mode:['css','legacy'],avoid:['tr','img']}
  }).from(el).save();
  if(gagal)toast(`PDF terunduh, tetapi ${gagal} gambar (logo/tanda tangan/stempel) gagal dimuat`,false)}
 catch(e){toast('Gagal mengunduh PDF: '+((e&&e.message)||e),false)}
 finally{tombol.disabled=false;tombol.innerHTML=teks}}

const OrtuAnakSaya={

/* ---------- Beranda ---------- */
async beranda(){
 SCOPE='anak';ortuCss();
 Q('main').innerHTML=`<div class=ortu-head><h1 style="margin:0;flex:1">Beranda Orang Tua</h1><button class=btn2 id=rf>${ortuIk('refresh')}Muat ulang</button></div><div id=ds>${ortuMuat()}</div>`;
 Q('rf').onclick=()=>{ortuBersih();OrtuAnakSaya.beranda()};
 Q('ds').onclick=e=>{const b=e.target.closest('[data-d]');if(b)ortuDetailAnak(b.dataset.d)};
 await ortuSinkronKK();   // sebelum cek kosong: akun yang daftar anaknya belum terisi bisa langsung terisi dari KK
 if(!ME.anak.length){Q('ds').innerHTML='<div class=card>Akun Anda belum terhubung dengan data anak. Pastikan No. KK yang Anda daftarkan sama dengan data sekolah, atau hubungi admin sekolah.</div>';return}
 try{
  await ortuLengkapi();   // kelas/jk/nama semua anak (dipakai untuk wali kelas, label, dll.)
  const hari=hariIni(),bp=+AKTIF.batasPoin||50,gagal=[],aman=(p,n)=>p.catch(()=>{gagal.push(n);return[]}),
   kelas=[...new Set(ME.anak.map(a=>a.kelas).filter(Boolean))];
  const [data,w,pesan,kal]=await Promise.all([
   Promise.all(ME.anak.map(async a=>{const [p,pl,ws,rp]=await Promise.all([ortuPresensi(a.nis),ortuDoc('pelanggaran',a.nis),ortuWaliSiswa(a.nis),fs.collection('rapor').where('nis','==',String(a.nis)).where('status','==','terbit').get().then(s=>s.docs.map(d=>d.data()).filter(DB.inPeriode)).catch(()=>[])]);return{a,p,pl,ws,rp}})),
   Promise.all(kelas.map(k=>ortuWali(k))),
   aman(pesanAnak(),'pesan'),
   aman(ortuKalender(),'kalender')]);
  const wali=Object.fromEntries(kelas.map((k,i)=>[k,w[i]])),info=[];
  const kartu=data.map(({a,p,pl,ws,rp})=>{
   if(rp.length)info.push(['w',`${a.nama}: rapor semester ini sudah terbit. Buka menu Rapor Digital.`]);
   const h=p.filter(x=>x.status=='Hadir').length,alpa=p.filter(x=>x.status=='Alpa').length,poin=ortuPoin(pl);
   if(poin>=bp)info.push(['r',`${a.nama}: total poin pelanggaran (${poin}) telah mencapai batas sekolah (${bp}). Mohon menghubungi pihak sekolah.`]);
   else if(poin>=bp*0.8)info.push(['w',`${a.nama}: total poin pelanggaran (${poin}) mendekati batas sekolah (${bp}).`]);
   if(alpa>0)info.push(['w',`${a.nama}: tercatat ${alpa} kali Alpa.`]);
   return`<div class=card><div class=ortu-head><span class=ortu-ava>${ox((a.nama||'?').trim().charAt(0).toUpperCase())}</span><h3>${ox(a.nama)} &mdash; ${ox(a.kelas)}</h3></div>
    <div class=grid>
     <div class="card stat"><span>${ortuIk('bar')}Kehadiran</span><b>${p.length?pct(h,p.length)+'%':'-'}</b></div>
     <div class="card stat"><span>${ortuIk('x')}Alpa</span><b>${alpa}</b></div>
     <div class="card stat"><span>${ortuIk('warn')}Poin pelanggaran</span><b${poin>=bp?' class=low':''}>${poin}<small> / ${bp}</small></b></div>
    </div>${ortuBar(p)}
    <p>Wali kelas: <b>${ox(wali[a.kelas]||'-')}</b><br>Wali siswa: <b>${ox(ws||'-')}</b></p><p><button class=btn data-d="${ox(a.nis)}">Lihat Detail</button></p></div>`}).join('');
  kal.filter(k=>k.tanggal<=hari&&(k.sampai||k.tanggal)>=hari).forEach(k=>info.push(['',`Hari ini: ${k.jenis||'Kegiatan'}${k.ket?' - '+k.ket:''}`]));
  const depan=kal.filter(k=>(k.sampai||k.tanggal)>=hari).slice(0,6);
    Q('ds').innerHTML=`<div class=ortu-anak>${kartu}</div>`
   +`<div class=card><h3>${ortuIk('info')}Informasi penting</h3>${info.length?info.map(([c,t])=>`<div class="ortu-info ${c}">${ox(t)}</div>`).join(''):'<small>Tidak ada informasi penting saat ini.</small>'}</div>`
   +`<div class=card><h3>${ortuIk('mail')}Pesan terbaru dari sekolah</h3>${gagal.includes('pesan')?'<small>Pesan gagal dimuat. Coba "Muat ulang".</small>':pesan.slice(0,4).map(ortuPesanHtml).join('')||'<small>Belum ada pesan.</small>'}<p><a href="${ROOT}ORANGTUA/anak-saya/jadwal.html#pesan">Lihat semua pesan, surat, dan jadwal</a></p></div>`
   +`<div class=card><h3>${ortuIk('cal')}Kalender akademik mendatang</h3>${gagal.includes('kalender')?'<small>Kalender gagal dimuat. Coba "Muat ulang".</small>':depan.length?ortuTb(['Tanggal','Jenis','Keterangan'],depan.map(k=>ortuBarisKal(k,false,hari))):ortuKosong('cal','Belum ada kegiatan mendatang.')}</div>`;
  if(gagal.length)toast('Sebagian data gagal dimuat: '+gagal.join(', '),false)}
 catch(e){ortuGalat(Q('ds'),e,()=>OrtuAnakSaya.beranda())}},

/* ---------- Profil Anak (read-only) ---------- */
async profilAnak(){
 SCOPE='anak';ortuCss();if(!ME.anak.length)return kosongAnak('Profil Anak');
 Q('main').innerHTML=`<div class=ortu-head><h1 style="margin:0;flex:1">Profil Anak</h1><button class=btn2 id=rf>${ortuIk('refresh')}Muat ulang</button></div><div id=ds>${ortuMuat()}</div>`;
 Q('rf').onclick=()=>{ortuBersih();OrtuAnakSaya.profilAnak()};
 try{
  await ortuLengkapi();
  const jk=v=>({L:'Laki-laki',P:'Perempuan'})[String(v||'').toUpperCase()]||v||'-';
  const L=await Promise.all(ME.anak.map(async a=>{const s=await ortuSiswa(a),[wk,ws]=await Promise.all([ortuWali(s.kelas),ortuWaliSiswa(a.nis)]);return{s,wk,ws}}));
  Q('ds').innerHTML=L.map(({s,wk,ws})=>`<div class=card><div class=ortu-head><span class=ortu-ava>${ox((s.nama||'?').trim().charAt(0).toUpperCase())}</span><h3>${ox(s.nama)}</h3><span class=ortu-badge>${ox(s.kelas)}</span></div>`
   +ortuTb(['Data','Keterangan'],[['NIS/NISN',s.nis],['Kelas',s.kelas],['Jenis kelamin',jk(s.jk)],['Agama',s.agama||'-'],['Wali kelas',wk||'-'],['Wali siswa',ws||'-']].map(r=>`<tr><td>${r[0]}</td><td>${ox(r[1])}</td></tr>`))
   +`<small>Data profil hanya dapat diubah oleh sekolah.</small></div>`).join('')}
 catch(e){ortuGalat(Q('ds'),e,()=>OrtuAnakSaya.profilAnak())}},

/* ---------- Kehadiran ---------- */
async kehadiran(){
 SCOPE='anak';ortuCss();if(!ME.anak.length)return kosongAnak('Kehadiran');
 Q('main').innerHTML=ortuMuat();await ortuLengkapi();   // label pemilih anak memuat kelas
 shell('Kehadiran Anak',`<div class=ortu-filter>${pilihAnak()}
  <label>Bulan<select id=bl><option value="">Semua</option>${BLN.map((b,i)=>`<option value="${String(i+1).padStart(2,'0')}">${b}</option>`).join('')}</select></label>
  <label>Tahun<select id=th><option value="">Semua</option></select></label>
  <button class=btn id=go>Tampilkan</button><button class=btn2 id=rf>${ortuIk('refresh')}Muat ulang</button></div>`);
 let tok=0,batas=30,data=[];
 const gambar=a=>{
  const th=Q('th').value,bl=Q('bl').value,tg=x=>String(x.tanggal||''),
   f=data.filter(x=>(!th||tg(x).startsWith(th))&&(!bl||tg(x).slice(5,7)==bl)),c=t=>f.filter(x=>x.status==t).length,n=f.length,h=c('Hadir'),
   periode=bl||th?[bl?BLN[+bl-1]:'',th].filter(Boolean).join(' '):'Semua periode',
   fy=data.filter(x=>!th||tg(x).startsWith(th)),per={};
  fy.forEach(x=>{const k=tg(x).slice(0,7);if(/^\d{4}-\d{2}$/.test(k)){(per[k]=per[k]||{n:0,h:0}).n++;if(x.status=='Hadir')per[k].h++}});
  const kb=Object.keys(per).sort().slice(-12);
  Q('hasil').innerHTML=`<h3>${ox(a.nama)} &mdash; ${ox(a.kelas)}</h3><small>${ox(periode)} &middot; Tahun ajaran aktif: ${ox(TA())} ${ox(SEM())}</small>
   <div class=grid style="margin-top:10px">${[['check','Hadir',c('Hadir')],['info','Izin',c('Izin')],['warn','Sakit',c('Sakit')],['x','Alpa',c('Alpa')],['cal','Total pertemuan',n],['bar','Kehadiran',n?pct(h,n)+'%':'-']].map(([i,l,v])=>`<div class="card stat"><span>${ortuIk(i)}${l}</span><b>${v}</b></div>`).join('')}</div>
   <p>Kehadiran ${n?pct(h,n)+'%':'-'} dari ${n} pertemuan.${a.nama?'':''}</p>${ortuBar(f)}
   ${kb.length>1?`<h4>Persentase hadir per bulan</h4><div class=ortu-bln>${kb.map(k=>{const v=Math.round(per[k].h/per[k].n*100);return`<div title="${BLN[+k.slice(5)-1]} ${k.slice(0,4)}: ${v}% (${per[k].h}/${per[k].n})"><small>${v}%</small><span class=ortu-col><b style="height:${v}%"></b></span><small>${BLN[+k.slice(5)-1].slice(0,3)}</small></div>`}).join('')}</div>`:''}
   <h4>Riwayat kehadiran</h4>${n?ortuTb(['Tanggal','Mata pelajaran','Pertemuan','Status'],f.slice(0,batas).map(x=>`<tr><td>${ox(otgl(x.tanggal))}</td><td>${ox(x.mapel)}</td><td>${ox(x.pertemuan)}</td><td${x.status=='Alpa'?' class=low':''}>${ox(x.status)}</td></tr>`))+ortuMore('riwayat',n-batas):ortuKosong('cal','Belum ada data kehadiran pada periode ini.')}`};
 const muat=async paksa=>{
  const my=++tok,a=anakDipilih();Q('hasil').innerHTML=ortuMuat();
  try{if(paksa)ortuBersih();const p=await ortuPresensi(a.nis);if(my!==tok)return;data=p;
   const thn=[...new Set(p.map(x=>String(x.tanggal||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse(),cur=Q('th').value;
   Q('th').innerHTML='<option value="">Semua</option>'+thn.map(y=>`<option value="${y}">${y}</option>`).join('');Q('th').value=thn.includes(cur)?cur:'';
   gambar(a)}
  catch(e){if(my===tok)ortuGalat(Q('hasil'),e,()=>muat())}};
 Q('go').onclick=()=>{batas=30;muat()};ortuPasangPilih(()=>{batas=30;Q('bl').value='';Q('th').value='';data=[];muat()});Q('rf').onclick=()=>{batas=30;muat(true)};
 Q('th').onchange=Q('bl').onchange=()=>{batas=30;gambar(anakDipilih())};
 Q('hasil').onclick=e=>{if(e.target.closest('[data-more]')){batas+=30;gambar(anakDipilih())}};
 muat()},

/* ---------- Pelanggaran (satu anak per tampilan) ---------- */
async pelanggaran(){
 SCOPE='anak';ortuCss();if(!ME.anak.length)return kosongAnak('Pelanggaran');
 Q('main').innerHTML=ortuMuat();await ortuLengkapi();
 shell('Pelanggaran',`<div class=ortu-filter>${pilihAnak()}<button class=btn2 id=rf>${ortuIk('refresh')}Muat ulang</button></div>`);
 const bp=+AKTIF.batasPoin||50,tl=x=>x.tindakLanjut||x.tindak_lanjut||x.pembinaan||x.tl||'';
 let tok=0,batas=15,L=[];
 const gambar=a=>{
  const poin=ortuPoin(L),ada=L.some(x=>tl(x)),st=poin>=bp?'r':poin>=bp*0.8?'w':'',persen=Math.min(100,Math.round(poin/bp*100));
  Q('hasil').innerHTML=`<div class=ortu-head><span class=ortu-ava>${ox((a.nama||'?').trim().charAt(0).toUpperCase())}</span><h3>${ox(a.nama)} &mdash; ${ox(a.kelas)}</h3>${st?`<span class="ortu-badge ${st}">${st=='r'?'Mencapai batas':'Mendekati batas'}</span>`:''}</div>`
   +(L.length?`<div class=grid><div class="card stat"><span>Jumlah catatan</span><b>${L.length}</b></div><div class="card stat"><span>Total poin</span><b${poin>=bp?' class=low':''}>${poin}</b></div><div class="card stat"><span>Batas poin sekolah</span><b>${bp}</b></div></div>
    <div class="ortu-meter ${st}" role=img aria-label="Poin ${poin} dari batas ${bp}"><i style="width:${persen}%"></i></div><small>${poin} dari ${bp} poin (${persen}%)</small>`
    +ortuTb(['Tanggal','Pelanggaran','Keterangan','Poin','Guru pencatat'].concat(ada?['Tindak lanjut']:[]),L.slice(0,batas).map(x=>`<tr><td>${ox(otgl(x.tanggal))}</td><td>${ox(x.jenis)}</td><td>${ox(x.ket||x.keterangan||'-')}</td><td>${ox(x.poin)}</td><td>${ox(x.guru||'-')}</td>${ada?`<td>${ox(tl(x)||'-')}</td>`:''}</tr>`))
    +ortuMore('pel',L.length-batas)
    +(poin>=bp?`<p class=bahaya>Total poin telah mencapai batas sekolah (${bp}). Mohon menghubungi pihak sekolah.</p>`:poin>=bp*0.8?`<div class="ortu-info w">Total poin mendekati batas sekolah (${bp}). Mohon dampingi anak Anda dan hubungi pihak sekolah bila perlu.</div>`:'')
   :ortuKosong('check','Belum ada catatan pelanggaran. Catatan akan muncul di sini bila guru mencatat pelanggaran anak Anda.'))};
 const muat=async paksa=>{
  const my=++tok,a=anakDipilih();L=[];Q('hasil').innerHTML=ortuMuat();
  try{if(paksa)ortuBersih();const d=[...await ortuDoc('pelanggaran',a.nis)].sort((x,y)=>String(y.tanggal||'').localeCompare(String(x.tanggal||'')));if(my!==tok)return;L=d;gambar(a)}
  catch(e){if(my===tok)ortuGalat(Q('hasil'),e,()=>muat())}};
 ortuPasangPilih(()=>{batas=15;muat()});Q('rf').onclick=()=>{batas=15;muat(true)};
 Q('hasil').onclick=e=>{if(e.target.closest('[data-more]')){batas+=15;gambar(anakDipilih())}};
 muat()},

/* ---------- Jadwal & Informasi: jadwal, pesan, surat, kalender ---------- */
async jadwal(){
 SCOPE='anak';ortuCss();if(!ME.anak.length)return kosongAnak('Jadwal & Informasi Sekolah');
 Q('main').innerHTML=ortuMuat();await ortuLengkapi();   // daftar kelas untuk jadwal & label anak
 const TAB=[['jadwal','Jadwal Pelajaran','clock'],['pesan','Pesan Sekolah','mail'],['surat','Surat Sekolah','file'],['kalender','Kalender Akademik','cal']];
 Q('main').innerHTML=`<div class=ortu-head><h1 style="margin:0;flex:1">Jadwal & Informasi Sekolah</h1><button class=btn2 id=rf>${ortuIk('refresh')}Muat ulang</button></div>
  <div class=ortu-tab id=tb>${TAB.map(([k,l,i])=>`<button data-t="${k}">${ortuIk(i)}${l}</button>`).join('')}</div><div id=ds></div>`;
 let tab='jadwal',tok=0,fa='',lama=false,suratData=[];const lim={pesan:20,surat:20};
 const hash=(location.hash||'').slice(1);if(TAB.some(t=>t[0]==hash))tab=hash;
 const filterAnak=()=>ME.anak.length>1?`<div class=ortu-filter><label>Anak<select id=fa><option value="">Semua anak</option>${ME.anak.map(a=>`<option value="${ox(a.nis)}"${String(a.nis)==fa?' selected':''}>${ox(a.nama)} (${ox(a.kelas)})</option>`).join('')}</select></label></div>`:'';
 const R={
  async jadwal(){
   const ks=[...new Set(ME.anak.map(a=>a.kelas).filter(Boolean))];if(!ks.length)return`<div class=card>${ortuKosong('clock','Kelas anak belum tercatat.')}</div>`;
   const L=await Promise.all(ks.map(ortuJadwal)),HR=HARI_SEK,ckH=cekHari(hariIni()),namaHari=ckH.efektif?namaHariDari(hariIni()):'';   // WITA + kalender: tidak menandai "hari ini" bila libur
   const infoLibur=ckH.efektif?'':`<div class=card><b>Hari ini bukan hari efektif belajar</b><br><small>${ox(ckH.alasan||'Libur')}</small></div>`;
   return infoLibur+ks.map((k,i)=>{const rows=[...L[i]].sort((a,b)=>HR.indexOf(a.hari)-HR.indexOf(b.hari)||String(a.jam).localeCompare(String(b.jam),'id',{numeric:true}));
    return`<div class=card><h3>Jadwal pelajaran ${ox(k)}</h3><small>${ox(ME.anak.filter(a=>a.kelas==k).map(a=>a.nama).join(', '))}</small>${rows.length?ortuTb(['Hari','Jam','Mata pelajaran','Guru','Kelas'],rows.map(j=>`<tr${j.hari==namaHari?' style="background:#f0fdfa"':''}><td>${ox(j.hari)}${j.hari==namaHari?' <span class=ortu-badge>Hari ini</span>':''}</td><td>${ox(j.jam)}</td><td>${ox(j.mapel)}</td><td>${ox(j.guru||'-')}</td><td>${ox(j.kelas||k)}</td></tr>`)):ortuKosong('clock','Jadwal belum tersedia.')}</div>`}).join('')},
  async pesan(){
   const L=(await pesanAnak()).filter(x=>!fa||String(x.nis)==fa);
   return`<div class=card><h3>Pesan dari sekolah dan guru</h3>${filterAnak()}${L.slice(0,lim.pesan).map(ortuPesanHtml).join('')||ortuKosong('mail','Belum ada pesan.')}${ortuMore('pesan',L.length-lim.pesan)}</div>`},
  async surat(){
   suratData=(await suratAnak()).filter(x=>!fa||String(x.nis)==fa);
   const L=suratData.slice(0,lim.surat);
   return`<div class=card><h3>Surat dari sekolah</h3>${filterAnak()}${L.length?ortuTb(['Tanggal','Nama siswa','Perihal',''],L.map(x=>`<tr><td>${ox(otgl(x.tanggal))}</td><td>${ox(ortuAnakLabel(x))}</td><td>${ox(x.perihal)}</td><td style="white-space:nowrap"><button class=btn2 data-s="${ox(x.id)}">Buka</button> <button class=btn2 data-p="${ox(x.id)}">Unduh PDF</button></td></tr>`))+ortuMore('surat',suratData.length-lim.surat):ortuKosong('file','Belum ada surat dari sekolah.')}</div>`},
  async kalender(){
   const kal=await ortuKalender(),hari=hariIni(),sel=lama?kal:kal.filter(k=>(k.sampai||k.tanggal)>=hari);
   return`<div class=card><h3>Kalender akademik</h3><p><button class=btn2 id=lm>${lama?'Sembunyikan kegiatan yang sudah lewat':'Tampilkan kegiatan yang sudah lewat'}</button></p>${sel.length?ortuTb(['Tanggal','Jenis','Keterangan'],sel.map(k=>ortuBarisKal(k,(k.sampai||k.tanggal)<hari,hari))):ortuKosong('cal','Belum ada kegiatan mendatang.')}</div>`}};
 const buka=async(t,diam)=>{
  tab=t;const my=++tok;Q('tb').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));
  if(!diam)Q('ds').innerHTML=ortuMuat();
  try{const h=await R[t]();if(my===tok)Q('ds').innerHTML=h}
  catch(e){if(my===tok)ortuGalat(Q('ds'),e,()=>buka(t))}};
 Q('tb').onclick=e=>{const b=e.target.closest('button');if(b)buka(b.dataset.t)};
 Q('rf').onclick=()=>{ortuBersih();buka(tab)};
 Q('ds').onchange=e=>{if(e.target.id=='fa'){fa=e.target.value;lim.pesan=lim.surat=20;buka(tab,true)}};
 Q('ds').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id=='lm'){lama=!lama;return buka('kalender',true)}
  if(b.dataset.more){lim[b.dataset.more]+=20;return buka(tab,true)}
  const id=b.dataset.s||b.dataset.p;if(!id)return;
  const x=suratData.find(z=>String(z.id)==String(id));if(!x)return toast('Surat tidak ditemukan. Coba muat ulang.',false);
  try{
   if(b.dataset.p)return ortuUnduhSurat(x,b);
   const m=bukaModal(`<div class="bt-head"><h3>Surat</h3><div><button class=btn id=sc>Unduh PDF</button> <button class=btn2 id=sx>Tutup</button></div></div>${htmlSurat(x)}`,860);
   m.querySelector('#sx').onclick=tutupModal;m.querySelector('#sc').onclick=e=>ortuUnduhSurat(x,e.currentTarget)}
  catch(err){toast('Gagal membuka surat: '+err.message,false)}};
 buka(tab)}
};