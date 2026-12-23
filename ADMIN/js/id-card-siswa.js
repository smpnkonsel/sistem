/* ADMIN > ID CARD SISWA — logika halaman (data, pratinjau, PDF) */
(function(){'use strict';
const $=id=>document.getElementById(id);let siswa=[],logoData='';
const fotoCache=new Map();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const pick=(o,keys)=>{for(const k of keys){if(o&&o[k]!==undefined&&o[k]!==null&&o[k]!=='')return o[k]}return ''};

/* ---------- Cache lokal bermasa berlaku (hemat reads/writes Firestore) ---------- */
const TTL_DATA=30*60*1000;      /* data siswa+akun: 30 menit; tombol "Muat Ulang" memaksa baca ulang */
const TTL_PROFIL=6*60*60*1000;  /* profil sekolah (tautan logo): 6 jam */
const K_DATA='idcard_siswa_v1',K_PROFIL='idcard_profil_v1',K_PUB='idcard_pub_v1';
function cacheGet(k,ttl){try{const o=JSON.parse(localStorage.getItem(k)||'null');if(o&&o.t&&Date.now()-o.t<ttl)return o.v}catch(_){}return null}
function cacheSet(k,v){try{localStorage.setItem(k,JSON.stringify({t:Date.now(),v:v}))}catch(e){console.warn('Cache penuh/tidak tersedia:',e.message)}}

/* Tanggal selalu dd-mm-yyyy */
const tanggal=v=>{if(!v)return '';try{
 if(typeof v.toDate==='function'){const d=v.toDate();return pad(d.getDate())+'-'+pad(d.getMonth()+1)+'-'+d.getFullYear()}
 if(typeof v==='object'&&v.seconds!==undefined){const d=new Date(v.seconds*1000);return pad(d.getDate())+'-'+pad(d.getMonth()+1)+'-'+d.getFullYear()}
 const s=String(v).trim();let m;
 if((m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)))return pad(m[3])+'-'+pad(m[2])+'-'+m[1];
 if((m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/)))return pad(m[1])+'-'+pad(m[2])+'-'+m[3];
 const d=new Date(s);return isNaN(d)?s:pad(d.getDate())+'-'+pad(d.getMonth()+1)+'-'+d.getFullYear()
}catch(_){return String(v)}};
const ttl=s=>[String(s.tempatLahir||'').trim(),tanggal(s.tanggalLahir)].filter(Boolean).join(', ')||'-';
const photo=s=>{const u=pick(s,['foto','fotoUrl','photo','urlFoto','photoURL','fotoProfil','avatar']);return typeof fotoUrl==='function'?fotoUrl(u):u};
const gender=v=>{const x=String(v||'').toLowerCase();if(['l','lk','laki','laki-laki','pria','male'].includes(x))return'Laki-laki';if(['p','pr','perempuan','wanita','female'].includes(x))return'Perempuan';return v||'-'};
const makeQR=t=>{const q=qrcode(0,'M');q.addData(String(t));q.make();return q.createDataURL(7,2)};
const qrSiswa=s=>makeQR(KartuQR.isi({jenis:'siswa',idCas:s.cas||s.nis,nama:s.nama,info:'Kelas '+s.kelas,sekolah:namaSekolah()}));
const status=t=>{if($('idStatus'))$('idStatus').textContent=t};
const berlaku=()=>{const v=$('idBerlaku').value;return v?v.split('-').reverse().join('-'):'-'};
const namaSekolah=()=>String((typeof SEKOLAH!=='undefined'&&SEKOLAH.nama)||'SMPN 20 KONAWE SELATAN').replace(/SMP\s*Negeri/i,'SMPN').toUpperCase();
/* Nama sekolah tidak disingkat, untuk header kartu PDF (sesuai desain: "SMP NEGERI 20 KONAWE SELATAN") */
const namaHeader=()=>String((typeof SEKOLAH!=='undefined'&&SEKOLAH.nama)||'SMP NEGERI 20 KONAWE SELATAN').replace(/^SMPN\b/i,'SMP NEGERI').toUpperCase();

function normal(d,id,akun){const a=akun||{},g=k=>pick(d,k)||pick(a,k);const nis=String(d.nis||id||'').trim();return{nis:nis,nama:String(g(['nama'])).trim(),kelas:String(g(['kelas'])).trim(),jk:gender(g(['jk','gender','jenisKelamin','jenis_kelamin'])),agama:String(g(['agama'])||'-'),tempatLahir:g(['tempatLahir','tempat_lahir','tmpLahir','tmp_lahir','tempat','birthPlace']),tanggalLahir:g(['tanggalLahir','tglLahir','tanggal_lahir','tgl_lahir','birthDate','ttl']),aktif:!(pick(d,['aktif'])===false||pick(a,['aktif'])===false),foto:photo(d)||photo(a),fotoData:'',keys:[...new Set(Object.keys(d).concat(Object.keys(a)))],cas:String(g(['barcodeId','idCas'])||('SAKTI-'+nis))}}

/* Ubah nilai tanggal (Timestamp Firestore) menjadi teks sebelum disimpan ke cache agar aman di-JSON */
const untukCache=list=>list.map(s=>Object.assign({},s,{fotoData:'',tanggalLahir:tanggal(s.tanggalLahir)||''}));

/* Muat data siswa. paksa=true -> baca ulang dari Firestore (tombol Muat Ulang); selain itu pakai cache jika masih berlaku. */
async function muat(paksa){
 let dariCache=false;
 if(!paksa){const c=cacheGet(K_DATA,TTL_DATA);if(c&&c.length){siswa=c.map(s=>Object.assign({},s,{fotoData:''}));dariCache=true}}
 if(!dariCache){
  status('Mengambil data dari koleksi master sagu_siswa...');
  const hasil=await Promise.all([fs.collection('siswa').get(),fs.collection('users').where('role','==','siswa').get().catch(e=>{console.warn('Data foto akun tidak tersedia:',e);return null})]);
  const akun=new Map();if(hasil[1])hasil[1].docs.forEach(x=>{const a=x.data()||{};if(a.nis)akun.set(String(a.nis),a)});
  siswa=hasil[0].docs.map(x=>{const d=x.data()||{};return normal(d,x.id,akun.get(String(d.nis||x.id)))}).filter(x=>x.nis&&x.nama&&x.kelas).sort((a,b)=>a.kelas.localeCompare(b.kelas,'id',{numeric:true})||a.nama.localeCompare(b.nama,'id'));
  cacheSet(K_DATA,untukCache(siswa));
 }
 const kelas=[...new Set(siswa.map(x=>x.kelas))].sort((a,b)=>a.localeCompare(b,'id',{numeric:true}));$('idKelas').innerHTML='<option value="">Semua kelas</option>'+kelas.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');tabel();
 const tf=siswa.filter(x=>!x.foto).length,tt=siswa.filter(x=>ttl(x)==='-').length;
 status((dariCache?'Memuat dari cache (tanpa membaca Firestore): ':'Berhasil memuat ')+siswa.length+' siswa. Tanpa foto: '+tf+', tanpa TTL: '+tt+'.'+((tf||tt)&&siswa[0]?' Nama field data (contoh siswa pertama): '+siswa[0].keys.join(', '):'')+(dariCache?' Klik Muat Ulang untuk data terbaru.':''));
 if(siswa.length)preview(siswa[0]);}

function tabel(){const k=$('idKelas').value,c=$('idCari').value.trim().toLowerCase(),list=siswa.filter(s=>(!k||s.kelas===k)&&(!c||(s.nama+' '+s.nis+' '+s.kelas).toLowerCase().includes(c)));$('idJumlah').textContent=list.length+' siswa';$('idRows').innerHTML=list.length?list.map(s=>'<tr><td><img class="id-photo" loading="lazy" src="'+esc(s.foto)+'" onerror="this.style.visibility=\'hidden\'" alt=""></td><td>'+esc(s.nama)+'</td><td>'+esc(s.nis)+'</td><td>'+esc(s.kelas)+'</td><td><button type="button" class="btn2" data-prev="'+esc(s.nis)+'">Pratinjau</button></td></tr>').join(''):'<tr><td colspan="5">Tidak ada siswa.</td></tr>';}

function preview(s){if(!s)return;$('pvName').textContent=s.nama.toUpperCase();$('pvNis').textContent='NIS : '+s.nis;$('pvKelas').textContent=s.kelas;$('pvTtl').textContent=ttl(s);$('pvGender').textContent=s.jk;$('pvAgama').textContent=s.agama;$('pvCas').textContent=s.cas;$('pvPhoto').src=s.foto||'';$('pvQr').src=qrSiswa(s);fitNama()}

/* Logo sekolah di header pratinjau (sama dengan yang dipakai di PDF) */
function setLogoPreview(){const im=$('pvLogo');if(!im)return;
 const u=(typeof SEKOLAH!=='undefined'&&typeof fotoUrl==='function')?fotoUrl(SEKOLAH.logo):'';
 /* Pratinjau cukup <img> (tanpa CORS). Logo ber-canvas (logoData) hanya perlu untuk PDF. */
 im.referrerPolicy='no-referrer';im.src=u||logoData||''}
function setBerlakuPreview(){const e=$('pvBerlaku');if(e)e.innerHTML='<small>Berlaku s.d :</small><b>'+esc(berlaku())+'</b>'}
/* Kecilkan huruf nama hingga muat satu baris (seperti fit() di PDF) */
function fitNama(){const e=$('pvName');if(!e)return;let z=5.3;e.style.setProperty('--f',z);while(e.scrollWidth>e.clientWidth&&z>2.4){z-=.2;e.style.setProperty('--f',z.toFixed(1))}}
/* Pratinjau dibangun ulang dengan koordinat yang sama persis dengan PDF (satuan mm, kartu 105 x 57) */
function bangunPreview(){
 const c=document.querySelector('.id-card-preview');if(!c)return;
 const P=(tag,id,cls,x,y,w,h,f,html)=>'<'+tag+(id?' id="'+id+'"':'')+' class="p '+cls+'" style="--x:'+x+';--y:'+y+';--w:'+w+';--h:'+h+';--f:'+f+'">'+(html||'')+'</'+tag+'>';
 let h='<svg class="ic2-bg" viewBox="0 0 105 57" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="icGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#072c70"/><stop offset=".55" stop-color="#0a4fb5"/><stop offset="1" stop-color="#0a70e2"/></linearGradient></defs>'
 +'<path d="M0 46 C35 42.5 70 50.5 105 44.5 L105 49 L0 49 Z" fill="#deebfa"/><path d="M0 46 C35 42.5 70 50.5 105 44.5" fill="none" stroke="#bed6f4" stroke-width=".35"/>'
 +'<path d="M105 44.4 L105 49 L97 49 Z" fill="#fcc428"/><path d="M0 46.4 L4.6 49 L0 49 Z" fill="#fcc428"/>'
 +'<path d="M0 13.5 V2.2 A2.2 2.2 0 0 1 2.2 0 H102.8 A2.2 2.2 0 0 1 105 2.2 V13.5 Z" fill="url(#icGrad)"/>'
 +'<path d="M105 9.1 L105 13.5 L85 13.5 L93 12.1 L100 10.5 Z" fill="#f8b714"/>'
 +'<path d="M0 49 H105 V54.8 A2.2 2.2 0 0 1 102.8 57 H2.2 A2.2 2.2 0 0 1 0 54.8 Z" fill="#083278"/>'
 +'<g fill="#fff"><path d="M10 50.6 L15.2 52.5 L10 54.4 L4.8 52.5 Z"/><path d="M7.3 53.6 L7.3 55.3 L10 56.3 L12.7 55.3 L12.7 53.6 L10 54.7 Z"/>'
 +'<rect x="76.2" y="52.9" width=".8" height=".8"/><rect x="77.6" y="52.9" width=".8" height=".8"/><rect x="79" y="52.9" width=".8" height=".8"/><rect x="76.2" y="54.2" width=".8" height=".8"/><rect x="77.6" y="54.2" width=".8" height=".8"/><rect x="79" y="54.2" width=".8" height=".8"/></g>'
 +'<g stroke="#fff" fill="none"><line x1="14.6" y1="52.7" x2="14.6" y2="55.2" stroke-width=".3"/><line x1="72" y1="50.4" x2="72" y2="55.6" stroke-width=".35"/><rect x="75.4" y="50.7" width="5.2" height="5" rx=".7" stroke-width=".35"/><line x1="75.4" y1="52.3" x2="80.6" y2="52.3" stroke-width=".35"/></g></svg>';
 h+=P('img','pvLogo','ic2-logo',2.2,1.4,10.8,10.8,0)
 +P('div','','ic2-sakti',15.2,2,28,7.1,7.06,'SAKTI')
 +P('div','','ic2-sub',15.2,9.8,31,1.8,1.62,'Sistem Akademik Terpadu dan Informatif')
 +P('i','','ic2-div',47.2,2.2,.3,9.2,0)
 +P('div','pvSchool','ic2-school',50,3.5,47,3.2,2.5)
 +P('div','','ic2-tag',50,8.7,47,2.8,2.6,'Berprestasi \u2022 Berkarakter \u2022 Digital')
 +P('img','pvPhoto','ic2-photo',3.5,15.5,26,32,0)
 +P('div','pvName','ic2-name',33.5,15.4,43,5.4,5.3)
 +P('div','pvNis','ic2-nis',33.5,22.4,43.5,5.8,3.18);
 [['Kelas','pvKelas'],['TTL','pvTtl'],['Jenis Kelamin','pvGender'],['Agama','pvAgama']].forEach((r,i)=>{const y=(32.2+i*3.9-2.2).toFixed(1);h+=P('div','','ic2-lb',33.5,y,19,3,2.54,r[0])+P('div','','ic2-lb',52.5,y,2,3,2.54,':')+P('div',r[1],'ic2-vl',54.5,y,24.5,3,2.54)});
 h+=P('div','','ic2-qrbox',80,14.5,22.5,29,0)
 +P('img','pvQr','ic2-qr',81.4,15.3,19.7,19.7,0)
 +P('div','','ic2-qrlab',80,35.2,22.5,8.3,0)
 +P('div','','ic2-idc',80,36.8,22.5,2.2,1.9,'ID CARD SISWA')
 +P('div','pvCas','ic2-cas',80,40.2,22.5,2,1.75)
 +P('div','','ic2-slogan',18.2,51.9,52,3,2.4,'Belajar Hari Ini, Untuk Masa Depan Nanti')
 +P('div','pvBerlaku','ic2-ber',82.4,50.3,22,6.5,0);
 c.classList.add('ic2');c.innerHTML=h}
/* Pindahkan kartu pratinjau ke atas tabel daftar siswa (tanpa mengubah HTML) */
function pindahPreview(){const pv=$('pvName')&&$('pvName').closest('.card'),tb=$('idRows')&&$('idRows').closest('.card');if(pv&&tb&&pv!==tb&&pv.parentNode===tb.parentNode)tb.parentNode.insertBefore(pv,tb)}

/* ---------- Helper PDF ---------- */
function fit(pdf,t,w,z,min=4.5){pdf.setFontSize(z);while(pdf.getTextWidth(String(t))>w&&z>min){z-=.5;pdf.setFontSize(z)}return z}
function img(pdf,src,x,y,w,h,fmt){if(!src)return;try{pdf.addImage(src,fmt||'JPEG',x,y,w,h,undefined,'FAST')}catch(e){console.warn('Gambar dilewati:',e.message)}}
function poly(pdf,pts,style){pdf.lines(pts.slice(1).map((p,i)=>[p[0]-pts[i][0],p[1]-pts[i][1]]),pts[0][0],pts[0][1],[1,1],style||'F',true)}

/* Foto: wajib diubah ke data URL dulu, jsPDF tidak bisa memakai URL langsung */
function loadImg(src,cors){return new Promise((res,rej)=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=()=>rej(new Error('gagal memuat gambar'));im.src=src})}

/* Memuat gambar untuk PDF: mencoba beberapa alamat (alamat aplikasi, lalu varian Google Drive yang mengizinkan CORS).
   Hasilnya canvas berukuran asli agar bisa digambar ulang tanpa ter-"taint". */
let galatGambar='';
function kandidat(raw){raw=String(raw||'').trim();if(!raw)return[];if(/^data:/.test(raw))return[raw];
 const m=raw.match(/\/d\/([\w-]{15,})|[?&]id=([\w-]{15,})/),id=m&&(m[1]||m[2]);let u=raw;
 try{if(typeof fotoUrl==='function')u=fotoUrl(raw)||raw}catch(_){}
 const o=[u];if(id){o.push('https://lh3.googleusercontent.com/d/'+id+'=w600','https://drive.google.com/thumbnail?id='+id+'&sz=w600','https://drive.usercontent.google.com/download?id='+id)}
 if(raw!==u)o.push(raw);return[...new Set(o)]}
async function muatGambar(raw){const L=kandidat(raw),gal=[];
 for(const u of L){let obj='';
  try{let im;
   if(u.startsWith('data:'))im=await loadImg(u);
   else{try{const r=await fetch(u,{mode:'cors',credentials:'omit'});if(!r.ok)throw new Error('HTTP '+r.status);const b=await r.blob();if(b.type&&!/^image\//.test(b.type))throw new Error('bukan gambar ('+b.type+')');obj=URL.createObjectURL(b);im=await loadImg(obj)}
    catch(_){im=await loadImg(u,true)}}
   const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);return c}
  catch(e){gal.push(u.slice(0,90)+' -> '+e.message)}
  finally{if(obj)URL.revokeObjectURL(obj)}}
 throw new Error(L.length?'Semua alamat ditolak (kemungkinan CORS/akses file): '+gal.join(' | '):'tautan kosong')}
async function fotoData(url){
 if(!url)return '';
 if(fotoCache.has(url))return fotoCache.get(url);
 let out='';
 try{const im=await muatGambar(url),W=312,H=396,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,W,H);
  const r=Math.max(W/im.width,H/im.height),w=im.width*r,h=im.height*r;
  x.drawImage(im,(W-w)/2,(H-h)*.2,w,h);
  out=c.toDataURL('image/jpeg',.85)}
 catch(e){console.warn('Foto gagal dimuat:',url,e.message);if(!galatGambar)galatGambar='Foto: '+e.message}
 fotoCache.set(url,out);return out}
async function siapFoto(list){galatGambar='';let i=0,done=0;const kerja=async()=>{while(i<list.length){const s=list[i++];s.fotoData=await fotoData(s.foto);done++;if(done%10===0||done===list.length)status('Memuat foto '+done+'/'+list.length+'...')}};await Promise.all(Array.from({length:6},kerja));return list.filter(s=>s.foto&&!s.fotoData).length}

/* Logo diambil dari Pengaturan > Profil Sekolah (tautan logo sekolah / logo kop surat), lalu cadangan berkas lokal.
   Dokumen profil di-cache 6 jam agar tidak membaca Firestore setiap kali cetak/pratinjau. */
let galatLogo='';
async function profilSekolah(){
 const c=cacheGet(K_PROFIL,TTL_PROFIL);if(c)return c;
 const p=(typeof getDok==='function'?await getDok('sekolah','profil'):null)||{};
 cacheSet(K_PROFIL,{logo:p.logo||'',kopLogoSekolah:p.kopLogoSekolah||''});
 return p}
async function logo(){
 if(logoData)return logoData;
 galatLogo='';
 let p={};try{p=await profilSekolah()}catch(e){galatLogo='Profil sekolah tidak terbaca: '+(e.code||e.message)}
 const raw=String((typeof SEKOLAH!=='undefined'&&SEKOLAH.logo)||p.logo||p.kopLogoSekolah||(typeof SEKOLAH!=='undefined'&&SEKOLAH.kopLogoSekolah)||'').trim();
 if(!raw&&!galatLogo)galatLogo='Kolom tautan logo di Profil Sekolah masih kosong.';
 if(raw){try{const c=await muatGambar(raw);logoData=c.toDataURL('image/png');galatLogo='';return logoData}
  catch(e){galatLogo='Logo: '+e.message;console.warn(galatLogo)}}
 return logoAsset()}
async function logoAsset(){if(logoData)return logoData;return new Promise(resolve=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);logoData=c.toDataURL('image/png');resolve(logoData)}catch(_){resolve('')}};im.onerror=()=>resolve('');im.src=(typeof ROOT!=='undefined'?ROOT:'../../')+'assets/image/logo.png'})}
/* Logo cadangan (bintang + buku) bila file logo tidak ada */
function logoVec(pdf,x,y){const cx=x+5,cy=y+2.2,R=2,r=.8,pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r:R;pts.push([cx+rad*Math.cos(a),cy+rad*Math.sin(a)])}pdf.setFillColor(248,183,20);poly(pdf,pts,'F');pdf.setFillColor(255,255,255);poly(pdf,[[x+.5,y+5],[x+4.6,y+6.2],[x+4.6,y+9.6],[x+.5,y+8]],'F');poly(pdf,[[x+9.5,y+5],[x+5.4,y+6.2],[x+5.4,y+9.6],[x+9.5,y+8]],'F');pdf.circle(cx,y+5,.9,'F')}

/* ---------- Desain satu kartu di PDF (105 x 57 mm) ---------- */
function kartu(pdf,s,x,y){
 const w=105,h=57,hh=13.5,fh=8,fy=y+h-fh;
 const BIRU=[8,50,120],TERANG=[20,104,195],KUNING=[248,183,20],NAVY=[10,58,140],PIL=[18,83,166];
 const G1=[7,44,112],G2=[10,112,226]; /* gradasi header: biru tua (kiri) -> biru terang (kanan) */
 pdf.setLineWidth(.2);
 /* dasar kartu */
 pdf.setFillColor(250,252,255);pdf.roundedRect(x,y,w,h,2.2,2.2,'F');
 /* gelombang biru muda di bagian bawah isi */
 pdf.setFillColor(222,235,250);
 pdf.lines([[35,-3.5,70,4.5,105,-1.5],[0,fy-(y+44.5)],[-105,0]],x,y+46,[1,1],'F',true);
 pdf.setDrawColor(190,214,244);pdf.setLineWidth(.35);
 pdf.lines([[35,-3.5,70,4.5,105,-1.5]],x,y+46,[1,1],'S',false);
 pdf.setLineWidth(.2);
 pdf.setFillColor(252,196,40);pdf.triangle(x+w,fy-4.6,x+w,fy,x+w-8,fy,'F');
 pdf.triangle(x,fy-2.6,x+4.6,fy,x,fy,'F');
 /* header bergradasi (sesuai desain): ujung kiri/kanan dibulatkan, bagian tengah berupa potongan warna */
 pdf.setFillColor(G2[0],G2[1],G2[2]);pdf.roundedRect(x,y,w,hh,2.2,2.2,'F');pdf.rect(x+w-10,y+hh-3,10,3,'F');
 pdf.setFillColor(G1[0],G1[1],G1[2]);pdf.roundedRect(x,y,10,hh,2.2,2.2,'F');pdf.rect(x,y+hh-3,10,3,'F');
 const N=48,sw=(w-4.4)/N;
 for(let i=0;i<N;i++){const t=i/(N-1);pdf.setFillColor(Math.round(G1[0]+(G2[0]-G1[0])*t),Math.round(G1[1]+(G2[1]-G1[1])*t),Math.round(G1[2]+(G2[2]-G1[2])*t));pdf.rect(x+2.2+i*sw,y,sw+.15,hh,'F')}
 /* lengkung kuning di sudut kanan bawah header */
 pdf.setFillColor(KUNING[0],KUNING[1],KUNING[2]);poly(pdf,[[x+w,y+hh-4.4],[x+w,y+hh],[x+w-20,y+hh],[x+w-12,y+hh-1.4],[x+w-5,y+hh-3]],'F');
 /* logo + SAKTI */
 if(logoData)img(pdf,logoData,x+2.2,y+1.4,10.8,10.8,'PNG');else logoVec(pdf,x+2.4,y+1.6);
 pdf.setTextColor(255,255,255);
 pdf.setFont('helvetica','bold');pdf.setFontSize(20);pdf.text('SAKTI',x+15.2,y+8);
 const sub='Sistem Akademik Terpadu dan Informatif';
 pdf.setFont('helvetica','normal');pdf.setFontSize(fit(pdf,sub,29.5,4.6,3.4));pdf.text(sub,x+15.2,y+11.2);
 /* garis pemisah vertikal */
 pdf.setDrawColor(255,255,255);pdf.setLineWidth(.3);pdf.line(x+47.2,y+2.2,x+47.2,y+11.4);pdf.setLineWidth(.2);
 /* nama sekolah lengkap + tagline (rata kiri) */
 const sekolah=namaHeader();
 pdf.setFont('helvetica','bold');pdf.setFontSize(fit(pdf,sekolah,47,9,5.5));pdf.text(sekolah,x+50,y+6.2);
 const tag='Berprestasi \u2022 Berkarakter \u2022 Digital';
 pdf.setFont('helvetica','italic');pdf.setFontSize(fit(pdf,tag,47,8,5));pdf.text(tag,x+50,y+10.9);
 /* foto */
 const fx=x+3.5,fyy=y+15.5,fw=26,fhh=32;
 pdf.setFillColor(232,237,245);pdf.roundedRect(fx,fyy,fw,fhh,1.5,1.5,'F');
 if(s.fotoData)img(pdf,s.fotoData,fx,fyy,fw,fhh,'JPEG');else{pdf.setFillColor(190,200,216);pdf.circle(fx+13,fyy+12,5,'F');pdf.ellipse(fx+13,fyy+26.5,9,6,'F')}
 pdf.setDrawColor(NAVY[0],NAVY[1],NAVY[2]);pdf.setLineWidth(.6);pdf.roundedRect(fx,fyy,fw,fhh,1.5,1.5,'S');pdf.setLineWidth(.2);
 /* identitas */
 const tx=x+33.5;
 pdf.setTextColor(NAVY[0],NAVY[1],NAVY[2]);pdf.setFont('helvetica','bold');
 const nama=s.nama.toUpperCase();pdf.setFontSize(fit(pdf,nama,43,15,6.5));pdf.text(nama,tx,y+20.6);
 pdf.setFillColor(PIL[0],PIL[1],PIL[2]);pdf.roundedRect(tx,y+22.4,43.5,5.8,1.2,1.2,'F');
 pdf.setTextColor(255,255,255);pdf.setFontSize(9);pdf.text('NIS : '+s.nis,tx+2.5,y+26.4);
 [['Kelas',s.kelas],['TTL',ttl(s)],['Jenis Kelamin',s.jk],['Agama',s.agama]].forEach((r,i)=>{
  const yy=y+32.2+i*3.9;
  pdf.setTextColor(13,35,76);pdf.setFont('helvetica','normal');pdf.setFontSize(7.2);
  pdf.text(r[0],tx,yy);pdf.text(':',tx+19,yy);
  pdf.setFontSize(fit(pdf,r[1]||'-',24.5,7.2,4.8));pdf.text(String(r[1]||'-'),tx+21,yy)});
 /* kotak QR + ID CARD */
 const qx=x+80,qy=y+14.5,qw=22.5;
 pdf.setFillColor(255,255,255);pdf.setDrawColor(PIL[0],PIL[1],PIL[2]);pdf.setLineWidth(.5);pdf.roundedRect(qx,qy,qw,29,1.8,1.8,'FD');pdf.setLineWidth(.2);
 img(pdf,qrSiswa(s),qx+1.4,qy+.8,19.7,19.7,'PNG');
 pdf.setFillColor(BIRU[0],BIRU[1],BIRU[2]);pdf.roundedRect(qx,y+35.2,qw,8.3,1.8,1.8,'F');pdf.rect(qx,y+35.2,qw,3,'F');
 pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(fit(pdf,'ID CARD SISWA',20.5,6,4.5));pdf.text('ID CARD SISWA',qx+qw/2,y+38.6,{align:'center'});pdf.setFont('helvetica','bold');
 pdf.setFontSize(fit(pdf,s.cas,20.5,6.6,4.2));pdf.text(s.cas,qx+qw/2,y+41.7,{align:'center'});
 /* footer */
 pdf.setFillColor(BIRU[0],BIRU[1],BIRU[2]);pdf.roundedRect(x,fy,w,fh,2.2,2.2,'F');pdf.rect(x,fy,w,3,'F');
 pdf.setFillColor(255,255,255);
 poly(pdf,[[x+10,fy+1.6],[x+15.2,fy+3.5],[x+10,fy+5.4],[x+4.8,fy+3.5]],'F');
 poly(pdf,[[x+7.3,fy+4.6],[x+7.3,fy+6.3],[x+10,fy+7.3],[x+12.7,fy+6.3],[x+12.7,fy+4.6],[x+10,fy+5.7]],'F');
 pdf.setDrawColor(255,255,255);pdf.setLineWidth(.3);pdf.line(x+14.6,fy+3.7,x+14.6,fy+6.2);pdf.setLineWidth(.2);
 const slogan='Belajar Hari Ini, Untuk Masa Depan Nanti';
 pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bolditalic');pdf.setFontSize(fit(pdf,slogan,48,7,5));pdf.text(slogan,x+18.2,fy+5);
 pdf.setLineWidth(.35);pdf.line(x+72,fy+1.4,x+72,fy+6.6);
 pdf.setLineWidth(.35);pdf.roundedRect(x+75.4,fy+1.7,5.2,5,.7,.7,'S');pdf.line(x+75.4,fy+3.3,x+80.6,fy+3.3);
 for(let r=0;r<2;r++)for(let c=0;c<3;c++)pdf.rect(x+76.2+c*1.4,fy+3.9+r*1.3,.8,.8,'F');
 pdf.setLineWidth(.2);
 pdf.setFont('helvetica','normal');pdf.setFontSize(5.4);pdf.text('Berlaku s.d :',x+82.4,fy+3.1);
 pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.text(berlaku(),x+82.4,fy+6.4);
 /* garis tepi */
 pdf.setDrawColor(110,140,180);pdf.setLineWidth(.2);pdf.roundedRect(x,y,w,h,2.2,2.2,'S')}

/* ---------- Data verifikasi QR (halaman verifikasi.html) ----------
   Hanya menulis dokumen yang BERUBAH sejak publikasi terakhir (dibandingkan lewat tanda tangan data di localStorage).
   paksa=true (tombol Sinkron) -> tulis semua. */
async function publikasiKartu(list,paksa){
 try{
  const data=list.map(s=>({id:s.cas||s.nis,jenis:'siswa',nama:s.nama,info:'Kelas '+s.kelas,sekolah:namaSekolah(),aktif:s.aktif!==false,berlaku:berlaku()}));
  let peta={};try{peta=JSON.parse(localStorage.getItem(K_PUB)||'{}')||{}}catch(_){peta={}}
  const sig=d=>[d.nama,d.info,d.sekolah,d.aktif,d.berlaku].join('|');
  const ubah=paksa?data:data.filter(d=>peta[d.id]!==sig(d));
  if(!ubah.length)return 0;
  const n=await KartuQR.publikasi(ubah);
  ubah.forEach(d=>{peta[d.id]=sig(d)});
  try{localStorage.setItem(K_PUB,JSON.stringify(peta))}catch(_){}
  return n}
 catch(e){console.warn('Data verifikasi QR gagal diperbarui:',e);return -1}}
const infoPublik=n=>n>=0?(n===0?' Data verifikasi QR sudah terbaru (tidak ada yang perlu ditulis).':' Data verifikasi QR diperbarui ('+n+').'):' Data verifikasi QR GAGAL diperbarui (cek aturan Firestore koleksi kartu_publik).';
async function sinkronQr(){const j=daftarCetak();if(!j.list.length)return status('Tidak ada siswa.');status('Memperbarui data verifikasi QR...');const n=await publikasiKartu(j.list,true);status('Selesai.'+infoPublik(n))}

/* ---------- Cetak & pratinjau PDF ---------- */
let prevJob=null,prevUrl='';
function infoGambar(gagal){let t='';if(gagal)t+=' PERHATIAN: '+gagal+' foto gagal dimuat. '+galatGambar+'.';if(!logoData)t+=' Logo cadangan dipakai. '+(galatLogo||'')+'.';return t}
function daftarCetak(){const k=$('idKelas').value,c=$('idCari').value.trim().toLowerCase(),list=siswa.filter(s=>(!k||s.kelas===k)&&(!c||(s.nama+' '+s.nis+' '+s.kelas).toLowerCase().includes(c)));return{list:list,nama:k?'ID_CARD_'+k.replace(/\s+/g,'_')+'.pdf':'ID_SISWA_SAKTI_SEMUA.pdf'}}
function tampilPrev(pdf,jml,total){if(prevUrl)URL.revokeObjectURL(prevUrl);prevUrl=URL.createObjectURL(pdf.output('blob'));$('idFrame').src=prevUrl;$('idPrevInfo').textContent=jml+' dari '+total+' kartu';$('idPdfBox').style.display='block';$('idPdfBox').scrollIntoView({behavior:'smooth'})}
async function cetak(list,nama,prev){if(!list.length)return status('Tidak ada siswa yang akan dicetak.');if(!window.jspdf||!window.qrcode)return status('Pustaka PDF/QR belum termuat. Periksa koneksi internet.');const btn=[...document.querySelectorAll('[data-print]')];btn.forEach(x=>x.disabled=true);try{status('Menyiapkan PDF '+list.length+' kartu...');await logo();const gagal=await siapFoto(list);status('Menyusun PDF...');const pdf=new jspdf.jsPDF({unit:'mm',format:'legal',orientation:'portrait',compress:true}),pw=pdf.internal.pageSize.getWidth(),cw=105,ch=57,gx=3,gy=1.5,per=12,mx=(pw-(2*cw+gx))/2;list.forEach((s,i)=>{if(i&&i%per===0)pdf.addPage('legal','portrait');const n=i%per;kartu(pdf,s,mx+(n%2)*(cw+gx),3+Math.floor(n/2)*(ch+gy))});if(prev){tampilPrev(pdf,list.length,prevJob?prevJob.list.length:list.length);status('Pratinjau siap ('+list.length+' kartu). Periksa, lalu klik Unduh PDF.'+infoGambar(gagal));return}pdf.save(nama);const np=await publikasiKartu(list);status('Selesai: '+list.length+' kartu, '+Math.ceil(list.length/per)+' halaman PDF.'+infoGambar(gagal)+infoPublik(np))}catch(e){console.error(e);status('Gagal membuat PDF: '+e.message)}finally{btn.forEach(x=>x.disabled=false)}}

/* ---------- Tampilan halaman ---------- */
function tampilan(){ bangunPreview();pindahPreview();setBerlakuPreview();$('pvSchool').textContent=namaHeader(); $('idKelas').onchange=tabel;$('idCari').oninput=tabel;$('idSync').onclick=sinkronQr;$('idReload').onclick=()=>muat(true).catch(e=>status('Gagal memuat: '+e.message));$('idBerlaku').onchange=setBerlakuPreview;$('idRows').onclick=e=>{const b=e.target.closest('[data-prev]');if(b){preview(siswa.find(s=>s.nis===b.dataset.prev));const pc=$('pvName').closest('.card');if(pc)pc.scrollIntoView({behavior:'smooth',block:'start'})}};$('idPrev').onclick=()=>{const j=daftarCetak();prevJob=j;cetak(j.list.slice(0,12),j.nama,true)};$('idUnduh').onclick=()=>{if(prevJob)cetak(prevJob.list,prevJob.nama)};$('idTab').onclick=()=>{if(prevUrl)window.open(prevUrl,'_blank')};$('idTutup').onclick=()=>{$('idPdfBox').style.display='none';$('idFrame').src='about:blank'};$('idAll').onclick=()=>cetak(siswa,'ID_SISWA_SAKTI_SEMUA.pdf');$('idClass').onclick=()=>{const k=$('idKelas').value;if(!k)return status('Pilih kelas terlebih dahulu.');cetak(siswa.filter(s=>s.kelas===k),'ID_CARD_'+k.replace(/\s+/g,'_')+'.pdf')}}

/* Skrip dimuat sekali (SPA), jadi inisialisasi dibungkus agar bisa diulang tiap halaman dibuka lagi. */
const mulaiHalaman=()=>{const r=$('idRows');if(!r||r.dataset.siap)return;r.dataset.siap='1';logoData='';galatLogo='';Boot(async()=>{if(ME.role!=='admin_sekolah')throw Error('Halaman ini hanya dapat dibuka Admin Sekolah.');tampilan();try{await muat(false);logo().then(setLogoPreview).catch(()=>{})}catch(e){console.error(e);status('Gagal memuat data Firestore: '+(e.code||e.message))}})};
mulaiHalaman();
document.addEventListener('sakti:route-scripts-ready',mulaiHalaman);
})();