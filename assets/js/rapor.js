/* =====================================================
   RAPOR, KOP SURAT, DAN RCHK (bagian bersama)
   Dipakai admin (Akademik > Rapor, Monitoring RCHK, Surat), wali kelas (Pengolahan Rapor, RCHK lihat),
   wali siswa (Isi & rekap RCHK).
   - sagu_rapor : id r_{ta}_{sem}_{nis}; status draf -> diperiksa (wali kelas) -> terbit (admin)
   - sagu_rchk  : id rc_{ta}_{YYYY-MM}_{nis}. Diisi WALI SISWA (guru pendamping) setiap hari:
       harian:{"01":["bpg","ibd",...], ...}  -> daftar kebiasaan yang dilakukan pada tanggal tsb
       hari:{bpg:n,...}                        -> jumlah hari per kebiasaan (dihitung dari harian, atau diisi manual/bulanan)
     Wali kelas dan admin hanya MELIHAT kemajuan.
   Aturan kategori RCHK (rumus berkas RCHK): >20 hari Sudah terbiasa, 11-20 Cukup terbiasa, <=10 Belum terbiasa.
===================================================== */
const SIKAP=['Sangat Baik','Baik','Cukup','Perlu Bimbingan'];
const KAIH=[['bpg','Bangun Pagi'],['ibd','Taat Beribadah'],['olr','Berolahraga'],['msb','Makan Sehat dan Bergizi'],['gmb','Gemar Belajar'],['abm','Aktif Bermasyarakat'],['tdc','Tidur Cepat']];
const katKaih=v=>v===''||v==null||isNaN(v)?'Belum mengisi':+v>20?'Sudah terbiasa':+v>=11?'Cukup terbiasa':'Belum terbiasa';
const raporId=(nis,ta,sem)=>`r_${ta}_${sem}_${nis}`.replace(/[\/\s]+/g,'-');
const STATUS_R={draf:'Draf',diperiksa:'Diperiksa',terbit:'Diterbitkan'};

/* ---------- Kop surat (Admin > Pengaturan > Profil Sekolah, bagian 3) ---------- */
// Logo dari tautan Google Drive; kop = logo dinas | nama kedinasan + sekolah + alamat | logo sekolah / Tut Wuri.
function kopHtml(){const sk=SEKOLAH,ld=fotoUrl(sk.kopLogoDinas),ls=fotoUrl(sk.kopLogoSekolah||sk.logo);
 const img=u=>u?`<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">`:'<span></span>';
 const dinas=String(sk.kopDinas||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>`<div class=kd>${esc(x.toUpperCase())}</div>`).join('');
 const alamat=esc(sk.alamat||'')+(sk.npsn?', NPSN : '+esc(sk.npsn):'')+(sk.kodepos?' Kode Pos '+esc(sk.kodepos):'');
 return`<div class="kop-surat">${img(ld)}<div class=kt>${dinas}<div class=ks>${esc((sk.nama||'').toUpperCase())}</div><div class=ka>${alamat}</div></div>${img(ls)}</div>`}
 
 // Tanda tangan kepala sekolah (nama, NIP, tautan ttd & stempel dari Profil Sekolah).
function ttdKepala(tempat,tgl){const sk=SEKOLAH,t=fotoUrl(sk.ttd),st=fotoUrl(sk.stempel);
 return`<div class=ttd-ks>${tempat?`<div>${esc(tempat)}${tgl?', '+esc(tgl):''}</div>`:''}<div>Kepala ${esc(sk.nama||'Sekolah')}</div><div class=ttd-img>${st?`<img class=stm src="${esc(st)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}${t?`<img class=tt src="${esc(t)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</div><u><b>${esc(sk.kepala||'................')}</b></u>${sk.nipKepala?`<div>NIP. ${esc(sk.nipKepala)}</div>`:''}</div>`}

/* ---------- Susun rapor dari data nilai & presensi seluruh guru ---------- */
async function susunRapor(kl){
 const [sis,nil0,cat0,mi,rem0]=await Promise.all([siswaKelas(kl),DB.list('nilai',{kelas:kl}),DB.list('catatan',{kelas:kl}),infoMapel(),DB.list('remedial',{kelas:kl})]);
 const nil=nil0.filter(n=>n.kelas==kl),cat=cat0.filter(c=>c.kelas==kl),pr=await presensiEfektif(p=>p.kelas==kl);
 const mapel=[...new Set(nil.map(n=>n.mapel))].sort(),ta=TA(),sem=SEM();
 const ada={};(await Memo.ambilTTL(`rapor:kelas:${kl}:${ta}:${sem}`,30e3,async()=>(await fs.collection('rapor').where('kelas','==',kl).get()).docs.map(d=>({id:d.id,...d.data()})),false,{deps:['rapor']})).forEach(x=>{if(x.ta==ta&&x.sem==sem)ada[x.id]=x});
 const b=fs.batch();let n=0,lewat=0;
 sis.forEach(s=>{const id=raporId(s.nis,ta,sem),lama=ada[id];if(lama&&lama.status=='terbit'){lewat++;return}
  const rows=mapel.map(m=>{const c=cfg(mi,m,kl),asli=nil.filter(x=>x.mapel==m&&samaSiswa(x,s)),efektif=terapkanRemedialNilai(asli,s,rem0,c.kktp,m).rows,f=akhir(efektif,c);return{mapel:m,nilai:f==null?null:Math.round(f*10)/10,predikat:f==null?'-':pred(f,c.kktp),kktp:c.kktp}});
  const me=pr.filter(p=>samaSiswa(p,s)),c=t=>me.filter(p=>p.status==t).length;
  b.set(fs.collection('rapor').doc(id),{nis:String(s.nis),nama:s.nama,kelas:kl,jk:s.jk||'',ta,sem,status:'draf',nilai:rows,
   hadir:{H:c('Hadir'),I:c('Izin'),S:c('Sakit'),A:c('Alpa'),total:me.length},
   prestasi:cat.filter(x=>samaSiswa(x,s)&&x.jenis=='Prestasi').map(x=>x.catatan).join('; '),
   sikap:lama?.sikap||'Baik',catatanWali:lama?.catatanWali||'',guruId:ME.uid,wali:ME.nama,disusun:Date.now()},{merge:true});n++});
 if(n)await b.commit();return{n,lewat}}

/* ---------- Cetak rapor (satu halaman per siswa) ---------- */
function htmlRapor(r){const sk=SEKOLAH,rt=r.nilai.filter(x=>x.nilai!=null),rata=rt.length?fx(avg(rt.map(x=>x.nilai))):'-',h=r.hadir||{};
 return`<div class="rapor">${r.status!='terbit'?'<div class=wm>DRAF</div>':''}${kopHtml()}
 <h2>LAPORAN HASIL BELAJAR (RAPOR)</h2>
 <table class=idn><tr><td>Nama</td><td>: ${esc(r.nama)}</td><td>Kelas</td><td>: ${esc(r.kelas)}</td></tr><tr><td>NIS/NISN</td><td>: ${esc(r.nis)}</td><td>Semester</td><td>: ${esc(r.sem)}</td></tr><tr><td>&nbsp;</td><td></td><td>Tahun Pelajaran</td><td>: ${esc(r.ta)}</td></tr></table>
 <table class=tb><thead><tr><th>No</th><th>Mata Pelajaran</th><th>Nilai</th><th>Predikat</th><th>Keterangan</th></tr></thead><tbody>${r.nilai.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.mapel)}</td><td>${x.nilai==null?'-':x.nilai}</td><td>${esc(x.predikat)}</td><td>${x.nilai==null?'Belum ada nilai':x.nilai>=x.kktp?'Tuntas':'Belum tuntas'}</td></tr>`).join('')}<tr><td></td><td><b>Rata-rata</b></td><td><b>${rata}</b></td><td></td><td></td></tr></tbody></table>
 <table class=tb style="width:60%"><thead><tr><th>Ketidakhadiran</th><th>Jumlah</th></tr></thead><tbody><tr><td>Sakit</td><td>${h.S||0} hari</td></tr><tr><td>Izin</td><td>${h.I||0} hari</td></tr><tr><td>Tanpa keterangan</td><td>${h.A||0} hari</td></tr></tbody></table>
 <p><b>Sikap:</b> ${esc(r.sikap)}</p>${r.prestasi?`<p><b>Prestasi:</b> ${esc(r.prestasi)}</p>`:''}<p><b>Catatan wali kelas:</b><br>${esc(r.catatanWali)||'-'}</p>
 <table class=ttd><tr><td>Orang tua/Wali<br><br><br><br>(................)</td><td>Wali Kelas<br><br><br><br><u>${esc(r.wali||'')}</u></td><td>${ttdKepala()}</td></tr></table></div>`}
function cetakHtml(html){let d=document.getElementById('cetak');if(!d){d=document.createElement('div');d.id='cetak';document.body.append(d)}
 d.innerHTML=html;document.body.classList.add('mode-cetak');
 window.addEventListener('afterprint',()=>{document.body.classList.remove('mode-cetak');d.innerHTML=''},{once:true});print()}
function cetakRapor(list){if(!list.length)return toast('Tidak ada rapor untuk dicetak.',false);cetakHtml(list.map(htmlRapor).join(''))}

/* =====================================================
   RCHK — fungsi bersama
===================================================== */
const BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
// 12 bulan tahun pelajaran "2026/2027": Juli 2026 ... Juni 2027
function bulanTA(ta){const y=+String(ta).split('/')[0];return[6,7,8,9,10,11,0,1,2,3,4,5].map(m=>({v:(m>=6?y:y+1)+'-'+String(m+1).padStart(2,'0'),n:BULAN[m]+' '+(m>=6?y:y+1),sem:m>=6?'Ganjil':'Genap'}))}
const hariBulan=v=>{const[y,m]=v.split('-').map(Number);return new Date(y,m,0).getDate()};
const rchkId=(bn,nis)=>`rc_${TA()}_${bn}_${nis}`.replace(/[\/\s]+/g,'-');
// Baca RCHK satu kelas (wali kelas / admin). Di-cache 3 menit: mengganti kelas/tampilan/bulan tidak membaca ulang;
// menulis RCHK dari tab ini otomatis membuat cache kedaluwarsa. paksa = baca segar.
const bacaRchk=(kl,paksa)=>{const ta=TA();return Memo.ambilTTL('rchk:'+ta+':'+kl,3*6e4,async()=>(await fs.collection('rchk').where('kelas','==',kl).get()).docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.ta==ta),!!paksa,{deps:['rchk']}).then(a=>a.map(x=>({...x})))}
// Baca RCHK siswa binaan (wali siswa): satu kueri per NIS (juga di-cache)
const bacaRchkNis=(list,paksa)=>{const ta=TA(),L=[...list].map(String);return Memo.ambilTTL('rchk:'+ta+':nis:'+L.join(','),3*6e4,async()=>{const out=[];for(const nis of L)(await fs.collection('rchk').where('nis','==',nis).get()).docs.forEach(d=>{const x=d.data();if(x.ta==ta)out.push({id:d.id,...x})});return out},!!paksa,{deps:['rchk']}).then(a=>a.map(x=>({...x})))}
// Jumlah hari per kebiasaan untuk satu dokumen RCHK-bulan (harian lebih diutamakan bila ada).
function hariDari(x){if(!x)return{};const hr=x.harian&&Object.keys(x.harian).length?x.harian:null,o={};
 KAIH.forEach(([k])=>{if(hr)o[k]=Object.values(hr).filter(a=>(a||[]).includes(k)).length;else if(x.hari&&x.hari[k]!==''&&x.hari[k]!=null)o[k]=+x.hari[k]});return o}
const adaIsi=x=>x&&x.status=='Aktif'&&KAIH.some(([k])=>hariDari(x)[k]!=null);

// Rekap per siswa untuk periode (daftar kode bulan). Mengembalikan baris + header untuk ekspor.
function rchkHitung(sis,data,per){
 return sis.map(s=>{const dd=data.filter(x=>String(x.nis)==String(s.nis)&&per.includes(x.bulan)&&x.status=='Aktif'),o={s,kat:{},rata:{},n:dd.length};
  KAIH.forEach(([k])=>{const a=dd.map(x=>hariDari(x)[k]).filter(v=>v!=null);o.kat[k]=a.length?katKaih(avg(a)):'Belum mengisi';o.rata[k]=a.length?fx(avg(a)):''});return o})}
function rchkRekapHtml(sis,data,BT,md,bn){
 const per=md=='bulan'?[bn]:md=='sem'?BT.filter(b=>b.sem==SEM()).map(b=>b.v):BT.map(b=>b.v);
 const hasil=rchkHitung(sis,data,per),judul=md=='bulan'?BT.find(b=>b.v==bn).n:md=='sem'?'Semester '+SEM():'Tahun pelajaran '+TA();
 const H=['No','Nama','L/P',...KAIH.map(k=>k[1])],Rw=hasil.map((o,i)=>[i+1,o.s.nama,o.s.jk,...KAIH.map(([k])=>o.kat[k]+(o.rata[k]!==''&&md!='bulan'?` (rata-rata ${o.rata[k]} hari)`:''))]);
 const cnt=(k,jk,kt)=>hasil.filter(o=>o.s.jk==jk&&o.kat[k]==kt).length,KT=['Sudah terbiasa','Cukup terbiasa','Belum terbiasa'];
 const ringkas=KAIH.map(([k,n])=>`<tr><td>${n}</td>${['L','P'].map(jk=>KT.map(kt=>`<td>${cnt(k,jk,kt)}</td>`).join('')).join('')}</tr>`);
 const html=`<h3>Rekap RCHK &mdash; ${esc(judul)}</h3>${tabel(H,Rw.map(r=>`<tr>${r.map((v,j)=>`<td${j>2&&/^Belum terbiasa/.test(v)?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))}<p><small>Kategori per kebiasaan: lebih dari 20 hari = Sudah terbiasa; 11-20 hari = Cukup terbiasa; 10 hari atau kurang = Belum terbiasa.</small></p>
  <h3 style="margin-top:20px">Ringkasan jumlah siswa menurut jenis kelamin</h3>${tabel(['Kebiasaan','L Sudah','L Cukup','L Belum','P Sudah','P Cukup','P Belum'],ringkas)}`;
 return{H,Rw,html,judul}}
// Kelengkapan pengisian per bulan (berapa siswa sudah terisi).
function rchkKelengkapan(sis,data,BT){return`<h3>Kelengkapan pengisian ${esc(TA())}</h3>`+tabel(['Bulan','Siswa terisi','Status'],BT.map(b=>{const d=data.filter(x=>x.bulan==b.v&&adaIsi(x)&&sis.some(s=>String(s.nis)==String(x.nis)));
 return`<tr><td>${b.n}</td><td>${d.length} / ${sis.length}</td><td${d.length<sis.length?' class=low':''}>${d.length==0?'Belum diisi':d.length<sis.length?'Belum lengkap':'Lengkap'}</td></tr>`}))}

/* ---------- RCHK (lihat saja): admin (Monitoring RCHK) dan wali kelas (kemajuan kelas) ---------- */
async function RchkLihat(){
 const adm=ADM();if(!adm)SCOPE='wali';
 const [K]=await KM(),BT=bulanTA(TA()),bl0=hariIni().slice(0,7),def=(BT.find(b=>b.v==bl0)||BT.find(b=>b.sem==SEM())).v;
 const kelasOps=adm?K:[...ME.waliKelas].sort(urutKelas);
 shell(adm?'Monitoring RCHK':'Catatan Harian Kelas (RCHK) — Kemajuan Kelas',`${sel('kl','Kelas',kelasOps)}<label>Tampilan<select id=md><option value=bulan>Rekap bulan</option><option value=sem>Rekap semester</option><option value=thn>Rekap tahun</option></select></label><label>Bulan<select id=bn>${BT.map(b=>`<option value=${b.v}${b.v==def?' selected':''}>${b.n}</option>`).join('')}</select></label><button class=btn id=go>Tampilkan</button><button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('hasil').className='';let H,Rw;
 const tampil=async()=>{const kl=Q('kl').value,md=Q('md').value,bn=Q('bn').value;Q('bn').disabled=md!='bulan';Q('hasil').innerHTML='<div class=card>Memuat...</div>';
  try{const sis=await siswaKelas(kl),data=await bacaRchk(kl),r=rchkRekapHtml(sis,data,BT,md,bn);H=r.H;Rw=r.Rw;
   Q('hasil').innerHTML=`<div class=card><p><small>${adm?'Halaman ini hanya untuk memantau.':'Anda memantau kemajuan kelas.'} RCHK diisi oleh <b>wali siswa</b> (guru pendamping) melalui menu Wali Siswa.</small></p>${r.html}</div><div class=card>${rchkKelengkapan(sis,data,BT)}</div>`}
  catch(e){Q('hasil').innerHTML='<div class=card>Gagal memuat data.</div>';toast('Gagal memuat: '+e.message,false)}};
 Q('go').onclick=tampil;Q('kl').onchange=tampil;Q('md').onchange=tampil;Q('bn').onchange=tampil;
 Q('ex').onclick=()=>{if(H)exportCSV('rchk',H,Rw)};tampil()}

/* ---------- Surat tersimpan (sagu_surat) dalam bentuk siap cetak — dipakai halaman orang tua ---------- */
function htmlSurat(x){const sk=SEKOLAH,kota=sk.kabupaten||sk.kecamatan||'',tg=x.tanggal?new Date(x.tanggal+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}):'';
 const td='style="border:0;padding:2px 0"';
 return`<div class="surat">${kopHtml()}<table style="border:0;width:100%;font-size:13px"><tr><td ${td} width=90>Nomor</td><td ${td}>: ${esc(x.nomor||'-')}</td><td ${td} align=right>${esc(kota?kota+', ':'')}${esc(tg)}</td></tr><tr><td ${td}>Lampiran</td><td ${td} colspan=2>: ${esc(x.lampiran||'-')}</td></tr><tr><td ${td}>Perihal</td><td ${td} colspan=2>: <b>${esc(x.perihal)}</b></td></tr></table>
 <p style="margin:14px 0 4px">Yth. Bapak/Ibu Orang Tua/Wali dari<br><b>${esc(x.nama)}</b> (Kelas ${esc(x.kelas)})<br>di Tempat</p><div class="isi">${esc(x.isi)}</div>
 <p style="margin-top:14px">Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>${ttdKepala()}</div>`}
