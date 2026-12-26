/* =====================================================
   UTIL BERSAMA — dipakai semua peran (admin, guru, orang tua)
   Pintasan DOM, tabel, filter kelas/mapel, KKTP & bobot per tingkat, nilai akhir, hari libur, simpan massal.
   Fungsi halaman ada di folder masing-masing: ADMIN/js, GURU/js, ORANGTUA/js.
===================================================== */
const Q=id=>document.getElementById(id);
const pct=(a,b)=>b?Math.round(a/b*100):0,avg=a=>a.length?a.reduce((s,x)=>s+ +x,0)/a.length:0,fx=v=>(Math.round(v*10)/10).toFixed(1);
const sid=(...p)=>p.join('_').replace(/[\/\s]+/g,'-'),byNama=(a,b)=>a.nama>b.nama?1:-1;
const sel=(id,l,o,all)=>`<label>${l}<select id=${id}>${all?'<option value="">Semua</option>':''}${o.map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>`;
const shell=(t,f)=>{Q('main').innerHTML=`<h1>${t}</h1><div class=alat>${f}</div><div class=card id=hasil>Pilih data lalu klik Tampilkan.</div>`};
const tabel=(h,r)=>`<div style="overflow:auto"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.join('')||`<tr><td colspan=${h.length}>Tidak ada data.</td></tr>`}</tbody></table></div>`;
const row=(r,k=-1)=>`<tr>${r.map((v,j)=>`<td${k>=0&&j>=2&&j<r.length-1&&v!==''&&v!=='-'&&+v<k?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`;
const BAR=p=>`<div style="background:var(--nm-accent);height:10px;width:${p}%;min-width:3px;border-radius:9px;display:inline-block;vertical-align:middle"></div> ${p}%`;
const HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],HARI_SEK=HARI.slice(1);
const tglID=(t,pendek)=>{if(!t)return'';const d=new Date(t+'T00:00:00');return isNaN(d)?t:HARI[d.getDay()]+', '+d.toLocaleDateString('id-ID',{day:'numeric',month:pendek?'short':'long',year:'numeric'})};
/* Waktu sekolah = WITA (Asia/Makassar), BUKAN zona waktu perangkat. Jangan memakai toISOString()/getDay() perangkat untuk menentukan "hari ini". */
const ZONA_WITA='Asia/Makassar';
const _bagianWITA=(d=new Date())=>{const o={};new Intl.DateTimeFormat('en-GB',{timeZone:ZONA_WITA,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).forEach(x=>{o[x.type]=x.value});return o};
const hariIni=(d)=>{const o=_bagianWITA(d);return o.year+'-'+o.month+'-'+o.day};
const menitSekarang=(d)=>{const o=_bagianWITA(d);return +o.hour*60+ +o.minute};
// Nomor hari (0=Minggu) dari teks tanggal YYYY-MM-DD, tanpa zona waktu perangkat.
const hariKe=t=>{const [y,m,dd]=String(t).slice(0,10).split('-').map(Number);return new Date(Date.UTC(y,m-1,dd)).getUTCDay()};
const namaHariDari=t=>HARI[hariKe(t)];
// Kotak kecil (modal) yang dipakai banyak halaman: isi HTML bebas; mengembalikan elemen modal.
function bukaModal(html,lebar){let m=document.getElementById('md-umum');if(!m){m=document.createElement('div');m.id='md-umum';m.className='modal';document.body.append(m)}
 m.hidden=false;m.innerHTML=`<div class="modal-kotak card" style="width:min(${lebar||720}px,100%)">${html}</div>`;m.onclick=e=>{if(e.target==m)m.hidden=true};return m}
const tutupModal=()=>{const m=document.getElementById('md-umum');if(m)m.hidden=true};
// Unduh tabel sebagai berkas .xls (HTML yang dibuka Excel). head: array judul kolom; rows: array baris.
function exportXLS(name,head,rows,judul){const q=v=>String(v??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const h='<html><head><meta charset="utf-8"></head><body>'+(judul?`<h3>${q(judul)}</h3>`:'')+'<table border="1"><thead><tr>'+head.map(x=>`<th>${q(x)}</th>`).join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>`<td>${q(v)}</td>`).join('')+'</tr>').join('')+'</tbody></table></body></html>';
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([h],{type:'application/vnd.ms-excel'}));a.download=name+'.xls';a.click()}

// Wali siswa hanya melihat siswa binaannya (SCOPE='binaan'); lainnya sesuai hak akses DB.list.
const siswaSemua=async()=>(await DB.list('siswa')).filter(s=>SCOPE!='binaan'||ME.binaan.some(b=>b.nis==String(s.nis)));
const siswaKelas=async k=>(await siswaSemua()).filter(s=>s.kelas==k).sort(byNama);
// Daftar kelas & mapel yang boleh dipilih. Wali kelas: kelas yang diwalikan + semua mapel; wali siswa: kelas siswa binaan.
async function KM(){const n=async c=>(await DB.list(c,{all:true})).map(x=>x.nama).filter(Boolean).sort();
 if(ADM())return[(await opts('@kelas')).map(x=>x[0]),await n('mapel')];
 if(SCOPE=='wali')return[[...ME.waliKelas].sort(urutKelas),await n('mapel')];
 if(SCOPE=='binaan')return[[...new Set(ME.binaan.map(b=>b.kelas))].sort(urutKelas),await n('mapel')];
 return[[...ME.kelas].sort(urutKelas),[...ME.mapel].sort()]}

/* ---------- KKTP & bobot nilai PER MAPEL + TINGKAT ----------
   Guru mengatur di Pembelajaran > Mata Pelajaran (koleksi sagu_kktp, id "mapel__tingkat").
   Bila belum diatur: dipakai nilai bawaan Data Mapel; bila kosong: KKTP 75, bobot 30/30/40. */
function tingkat(k){const m=String(k||'').toUpperCase().replace(/[.\-_]+/g,' ').trim().match(/^(VIII|VII|IX|7|8|9)/);
 return m?({7:'VII',8:'VIII',9:'IX'}[m[1]]||m[1]):String(k||'').trim().split(/\s+/)[0]||''}
async function infoMapel(){const m={};(await DB.list('mapel',{all:true})).forEach(x=>m[x.nama]={...x,tk:{}});
 try{(await DB.list('kktp')).forEach(x=>{if(m[x.mapel])m[x.mapel].tk[x.tingkat]=x})}catch(_){}
 return m}
const ada=v=>v!==''&&v!=null&&!isNaN(v);
function cfg(mi,mp,kelas){const d=mi[mp]||{},t=(d.tk||{})[tingkat(kelas)]||{};
 const k=[t,d].find(o=>ada(o.kktp)),b=[t,d].find(o=>ada(o.bf)&&ada(o.bs)&&ada(o.bu));
 return{kktp:k?+k.kktp:75,bf:b?+b.bf:30,bs:b?+b.bs:30,bu:b?+b.bu:40,dariGuru:!!(t&&ada(t.kktp))}}
const kk=(mi,mp,kelas)=>cfg(mi,mp,kelas).kktp,pred=(n,k)=>n>=90?'A':n>=80?'B':n>=k?'C':'D';

/* ---------- Jenis nilai ----------
   Formatif = tugas tiap bab; Sumatif = ulangan tiap bab (+ Praktik bila ada); Ujian = STS + SAS. Nilai "Ujian" lama tetap dibaca.
   STS = Sumatif Tengah Semester, SAS = Sumatif Akhir Semester. */
const BL=['Formatif','Sumatif','Ujian'];
const GRUP={Formatif:'Formatif',Sumatif:'Sumatif',Praktik:'Sumatif',STS:'Ujian',SAS:'Ujian',Ujian:'Ujian'};
const PER_BAB=['Formatif','Sumatif'];                       // jenis yang diisi per bab
const urutJenis=j=>{const i=['Formatif','Sumatif','STS','SAS','Praktik','Ujian'].indexOf(j);return i<0?9:i};
// Nilai akhir berbobot; kelompok yang belum ada nilainya diabaikan. c = hasil cfg().
function akhir(rows,c){const w={Formatif:+(c?.bf??30),Sumatif:+(c?.bs??30),Ujian:+(c?.bu??40)};let s=0,t=0;
 BL.forEach(g=>{const a=rows.filter(r=>(GRUP[r.jenis]||r.jenis)==g).map(r=>r.nilai);if(a.length){s+=avg(a)*w[g];t+=w[g]}});return t?s/t:null}
/* Satu aturan remedial untuk Nilai Akhir dan Rapor: nilai asli tidak ditimpa;
   remedial selesai mengganti UH pada BAB yang sama hanya bila lebih tinggi, maksimal KKTP. */
function terapkanRemedialNilai(rows,s,rem,kktp,mapel){
 let out=rows,info=[];const nis=String(s&&s.nis||''),sidS=String(s&&s.id||'');
 const mine=(rem||[]).filter(r=>r.status==='Selesai'&&r.mapel===mapel&&((nis&&String(r.nis||'')===nis)||(sidS&&String(r.siswaId||'')===sidS)));
 for(const r of mine){const m=String(r.bab||'').match(/\d+/),bab=m?Number(m[0]):null,v=r.nilai==null||r.nilai===''?NaN:Number(r.nilai);if(bab==null||!Number.isFinite(v))continue;
  const i=out.findIndex(n=>n.jenis==='Sumatif'&&(n.tp||'')==='UH '+bab);if(i<0)continue;const asli=Number(out[i].nilai),baru=Math.min(Number(kktp)||75,v);
  if(Number.isFinite(asli)&&baru>asli){if(out===rows)out=rows.slice();out[i]={...out[i],nilai:baru};info.push(`BAB ${bab}: ${asli}→${baru}`)}
 }
 return{rows:out,info};
}
/* =====================================================
   KALENDER PENDIDIKAN — satu sumber untuk "apakah tanggal ini hari efektif?"
   Sumber data (tanpa koleksi baru):
   - periode/<id> : tglMulai, tglSelesai (semester) + tglMulaiBelajar, tglSelesaiBelajar, hariSekolah (5|6)
   - kalender     : agenda berjenis "Libur…" (satu tanggal atau rentang `tanggal`..`sampai`), tipe opsional
   Urutan penilaian cekHari(): (1) libur di kalender, (2) bukan hari sekolah, (3) sebelum mulai / sesudah selesai belajar, (4) efektif.
   Dimuat sekali per periode lewat cache pusat (DB.list kalender+periode); Boot memanggil Kalender.siap().
===================================================== */
const Kalender=(()=>{
 const LIBUR=/^Libur/i,
  LABEL={nasional:'Libur nasional',cuti:'Cuti bersama',semester:'Libur semester',sekolah:'Libur sekolah / daerah',lainnya:'Libur'};
 let S=null;
 const tipeDari=r=>LABEL[r.tipe]&&r.tipe?r.tipe:(/semester/i.test(r.jenis||'')?'semester':'lainnya');
 const fmt=t=>{if(!t)return'';const d=new Date(t+'T00:00:00');return isNaN(d)?t:d.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})};
 async function siap(paksa=false){
  const v=Periode.tampil(),id=idPeriode(v.ta,v.sem);
  const [kd,pd]=await Promise.all([DB.list('kalender',{paksa}),DB.list('periode',{all:true,paksa}).catch(()=>[])]);
  const p=pd.find(x=>x.id===id||x.periodeId===id)||null;
  S={id,ta:v.ta,sem:v.sem,p,
   libur:kd.filter(r=>r.tanggal&&LIBUR.test(r.jenis||'')).map(r=>({awal:r.tanggal,akhir:r.sampai||r.tanggal,ket:r.ket||'',tipe:tipeDari(r),id:r.id})),
   mulaiSem:p&&p.tglMulai||'',selesaiSem:p&&p.tglSelesai||'',
   // Tanggal belajar yang belum diisi sementara memakai tanggal mulai/selesai semester (bawaan sistem); kekurangan() memberi tahu admin.
   mulai:p&&(p.tglMulaiBelajar||p.tglMulai)||'',selesai:p&&(p.tglSelesaiBelajar||p.tglSelesai)||'',
   mulaiEksplisit:!!(p&&p.tglMulaiBelajar),selesaiEksplisit:!!(p&&p.tglSelesaiBelajar),
   hari:p&&+p.hariSekolah===5?5:(p&&+p.hariSekolah===6?6:0)};
  return S}
 // Sinkron: dipakai setelah siap() (Boot menjamin). Tanpa siap(), hanya hari Minggu yang dianggap libur.
 function cek(t){
  t=String(t||'').slice(0,10);
  const r=(efektif,tipe,alasan)=>({tanggal:t,efektif,tipe,alasan,diatur:!!(S&&S.mulai&&S.selesai)});
  if(!S)return hariKe(t)===0?r(false,'akhir_pekan','Hari Minggu'):r(true,'efektif','');
  const k=S.libur.find(x=>t>=x.awal&&t<=x.akhir);
  if(k)return r(false,k.tipe,k.ket||LABEL[k.tipe]);
  const h=hariKe(t),sekolah=S.hari===5?[1,2,3,4,5]:[1,2,3,4,5,6];
  if(!sekolah.includes(h))return r(false,'akhir_pekan',h===0?'Hari Minggu':'Hari '+HARI[h]+(S.hari===5?' (sekolah 5 hari)':''));
  if(S.mulai&&t<S.mulai)return r(false,'belum_mulai','Semester '+S.sem+' belum dimulai (kegiatan belajar mulai '+fmt(S.mulai)+')');
  if(S.selesai&&t>S.selesai)return r(false,'selesai','Kegiatan belajar semester '+S.sem+' telah berakhir ('+fmt(S.selesai)+')');
  return r(true,'efektif','')}
 // Hari efektif dalam rentang [a,b] (inklusif), untuk penyebut kehadiran dsb.
 function hitung(a,b){let n=0;for(let d=new Date(a+'T00:00:00'),z=new Date(b+'T00:00:00');d<=z;d.setDate(d.getDate()+1)){const t=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');if(cek(t).efektif)n++}return n}
 // Peringatan untuk admin bila pengaturan semester belum lengkap.
 function kekurangan(){const k=[];if(!S)return k;
  if(!S.p)k.push('Dokumen periode '+S.ta+' · '+S.sem+' belum ada.');
  if(!S.mulaiEksplisit)k.push('Tanggal mulai belajar belum diisi'+(S.mulai?' (sementara memakai tanggal mulai semester '+fmt(S.mulai)+').':'.'));
  if(!S.selesaiEksplisit)k.push('Tanggal selesai belajar belum diisi'+(S.selesai?' (sementara memakai tanggal selesai semester '+fmt(S.selesai)+').':'.'));
  if(!S.hari)k.push('Jumlah hari sekolah (5 atau 6) belum dipilih; sementara dianggap 6 hari.');
  return k}
 return{siap,cek,hitung,kekurangan,fmt,LABEL,tipeDari,get data(){return S}}})();
// Pintasan: satu fungsi pusat yang wajib dipakai semua halaman. Mengembalikan {tanggal,efektif,tipe,alasan,diatur}.
const cekHari=t=>Kalender.cek(t);
// Kompatibilitas: pemeriksa lama "tanggal -> teks alasan libur, atau null bila hari efektif". Kini bersumber dari cekHari().
async function hariLibur(){await Kalender.siap();return t=>{const r=Kalender.cek(t);return r.efektif?null:r.alasan||'Libur'}}
/* PRESENSI punya dua format di Firestore:
   lama = satu dokumen per siswa            {tanggal,kelas,mapel,nis,nama,status}
   baru = satu dokumen per PERTEMUAN kelas  {tanggal,pid,kelas,mapel,kok?,mapelJadwal?,pertemuan,rows:[{nis,nama,status}]}
   ratakanPresensi() mengubah keduanya menjadi baris per siswa (satu fungsi untuk semua pembaca: dasbor, rapor, laporan,
   Wali Kelas, Wali Siswa, rekap). Bila format lama dan baru memuat pertemuan yang sama, format baru yang dipakai.
   Presensi kokurikuler: `mapel` tetap nama asli (agar rapor/dasbor tidak berubah); penandanya `kok` dan `mapelJadwal`
   ikut dibawa ke baris per siswa, supaya pembaca (mis. Rekap) bisa memisahkan reguler dan kokurikuler. */
const presensiBaru=p=>!!(p&&p.pid&&Array.isArray(p.rows));
function ratakanPresensi(list){
 const kp=p=>`${p.tanggal}|${p.kelas}|${p.mapel}|${+p.pertemuan||1}|${p.kok?'k':''}`,sudah=new Set(),hasil=[];
 list.forEach(p=>{if(!presensiBaru(p))return;sudah.add(kp(p));
  p.rows.forEach(r=>hasil.push({tanggal:p.tanggal,kelas:p.kelas,mapel:p.mapel,kok:!!p.kok,mapelJadwal:p.mapelJadwal||'',pertemuan:+p.pertemuan||1,pid:p.pid,guruId:p.guruId,ta:p.ta,sem:p.sem,nis:r.nis||'',nama:r.nama,status:r.status}))});
 list.forEach(p=>{if(!presensiBaru(p)&&!sudah.has(kp(p)))hasil.push(p)});
 return hasil}
// kelas (opsional): admin membaca presensi satu kelas saja, bukan seluruh sekolah.
async function presensiEfektif(f,kelas){const lb=await hariLibur();return ratakanPresensi(await DB.list('presensi',{kelas})).filter(p=>!lb(p.tanggal)&&f(p))}
async function simpanBanyak(c,items){const b=fs.batch(),waktu=Date.now(),dok=items.map(x=>({id:x.id,...x.d,guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM(),dibuat:waktu,diperbarui:waktu}));
 items.forEach((x,i)=>{DB.chk(c,x.d);const{ id,...data }=dok[i];b.set(fs.collection(c).doc(id),data,{merge:true})});
 await b.commit();DB.log('menyimpan',c);return dok}
// Kunci input dari Pengaturan Aplikasi (mis. saat rapor sedang dikerjakan).
const dikunci=k=>CTL(k,false)===true||CTL(k,false)==='true';
const kunciInfo=(nm)=>`<div class="card bahaya">Input ${nm} sedang dikunci oleh admin sekolah (Pengaturan Aplikasi). Hubungi admin bila perlu mengubah data.</div>`;
// Pencarian kotak daftar centang (dipakai Penugasan, Surat, Notifikasi): sembunyikan baris yang tidak cocok.
function saring(wadah,q){q=String(q||'').toLowerCase();wadah.querySelectorAll('[data-cari]').forEach(e=>{e.hidden=!!q&&!e.dataset.cari.toLowerCase().includes(q)})}

// Ringkasan angka satu siswa: kehadiran, rata-rata nilai akhir, mapel belum tuntas, poin pelanggaran, jumlah catatan.
// d = {pre, nil, pel, cat, mi}
function ringkasSiswa(s,d){
 const me=x=>samaSiswa(x,s),pr=d.pre.filter(me),h=pr.filter(p=>p.status=='Hadir').length,nl=d.nil.filter(me),mp=[...new Set(nl.map(n=>n.mapel))].sort();
 const fin=mp.map(m=>[m,akhir(nl.filter(n=>n.mapel==m),cfg(d.mi,m,s.kelas))]).filter(x=>x[1]!=null);
 return{hadir:pr.length?pct(h,pr.length):null,total:pr.length,rata:fin.length?avg(fin.map(x=>x[1])):null,
  belum:fin.filter(([m,f])=>f<kk(d.mi,m,s.kelas)).map(x=>x[0]),poin:d.pel.filter(me).reduce((a,p)=>a+ +p.poin,0),catatan:d.cat.filter(me).length}}

/* ---------- Pembantu guru yang dipakai bersama (dulu disalin di pembelajaran.js dan pembinaan.js) ---------- */
const TINGKAT_URUT=['VII','VIII','IX'],urutTk=(a,b)=>(TINGKAT_URUT.indexOf(a)+1||9)-(TINGKAT_URUT.indexOf(b)+1||9);
const opt=(arr,sel)=>(arr||[]).map(v=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(v)}</option>`).join('');
const mapelDariKelas=k=>[...new Set((ME.pairs||[]).filter(p=>p.split('|')[0]==k).map(p=>p.split('|')[1]))].sort();
const dasarGuru=()=>({guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM()});
// Materi & Tujuan Pembelajaran: milik guru, tanpa tahun/semester (semester dipilih guru di field `semester`).
const dasarGuruBebas=()=>({guruId:ME.uid,guru:ME.nama});
// Satu catatan milik siswa ini? Memakai NIS bila ada (tahan ganti nama, nama kembar, dan pindah kelas); nama hanya untuk data lama tanpa NIS.
const samaSiswa=(x,s)=>(x.nis&&s.nis)?String(x.nis)===String(s.nis):(x.nama==s.nama&&(!x.kelas||!s.kelas||x.kelas==s.kelas));

/* ---------- Baca data siswa PER NIS (untuk guru wali / laporan siswa) ----------
   Aturan Firestore hanya mengizinkan guru membaca dengan filter nis (atau guruId), bukan seluruh koleksi;
   DB.list tanpa filter mengembalikan kosong bagi guru yang bukan pembuat datanya. */
async function bacaNis(col,nis){
 if(!nis)return[];
 const s=await fs.collection(col).where('nis','==',String(nis)).get();
 return s.docs.map(d=>({id:d.id,...d.data()}))}
// Kehadiran dari presensi_siswa (satu dokumen per siswa per bulan), hari libur sudah dibuang.
// Hasil: baris per pertemuan {tanggal,pid,kelas,mapel,kok?,mapelJadwal?,pertemuan,status,nis,nama}.
async function presensiRingkas(nis){
 if(!nis)return[];
 const [snap,lb]=await Promise.all([fs.collection('presensi_siswa').where('nis','==',String(nis)).get(),hariLibur()]),out=[];
 snap.forEach(d=>{const x=d.data();Object.values(x.data||{}).forEach(e=>{
  if(e&&e.tanggal&&!lb(e.tanggal))out.push({...e,nis:x.nis,nama:x.nama})})});
 return out}