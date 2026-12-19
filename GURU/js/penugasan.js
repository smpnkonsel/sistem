/* =====================================================
   GURU > PENUGASAN  (tugas, pengumpulan, penilaian tugas)

   Alur: Buat tugas (Daftar Tugas) -> catat pengumpulan per siswa (Pengumpulan)
         -> beri nilai + umpan balik (Penilaian) -> kirim ke Input Nilai (Formatif).
   Siswa belum punya akun sendiri, jadi pengumpulan DICATAT GURU (status, tanggal, tautan/catatan).

   Koleksi (data milik guru, per tahun pelajaran + semester, mengikuti DB.add/DB.update):
     'tugas'  : { id, kelas, mapel, judul, deskripsi, tglMulai, tenggat, skorMaks, tautan,
                  tpId, tpKode, tpTujuan, kolomNilai, status: Aktif|Ditutup, terkirim }
     'kumpul' : { id = sid('k', tugasId, nis), tugasId, kelas, mapel, nis, nama,
                  status: Belum|Terkumpul|Terlambat, tglKumpul, catatan, nilai, umpan, dinilai }
   Pengiriman nilai: koleksi 'nilai' jenis Formatif, kolom `tp` = nama kolom (mis. "LM 1 - TG 1"),
   nilai dikonversi ke skala 0-100 dari skor maksimum tugas.
===================================================== */
window.GuruPenugasan=(()=>{
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const nOk=v=>v!==''&&v!=null&&!isNaN(v);
const STAT=['Belum','Terkumpul','Terlambat'];
const TT=t=>t?tglID(t,true):'-';

/* ---------- pilihan Kelas + Mapel dari penugasan mengajar guru ---------- */
function pilihKM(wadah,cb){
 const pr=(ME.pairs||[]).map(p=>p.split('|')),kls=[...new Set(pr.map(p=>p[0]))].sort(urutKelas);
 if(!kls.length){Q('main').innerHTML+='<div class="card bahaya">Belum ada penugasan mengajar untuk akun ini. Hubungi admin sekolah.</div>';return null}
 let sv={};try{sv=JSON.parse(LS.get('km_modul'))||{}}catch(_){}
 const st={kelas:kls.includes(sv.kelas)?sv.kelas:kls[0],mapel:''};
 const draw=()=>{const mp=[...new Set(pr.filter(p=>p[0]==st.kelas).map(p=>p[1]))].sort();
  if(!mp.includes(st.mapel))st.mapel=mp.includes(sv.mapel)?sv.mapel:mp[0];
  wadah.innerHTML=`<label>Kelas<select id=pk>${opt(kls,st.kelas)}</select></label><label>Mata pelajaran<select id=pm>${opt(mp,st.mapel)}</select></label>`;
  LS.set('km_modul',JSON.stringify(st));
  Q('pk').onchange=e=>{st.kelas=e.target.value;sv={};draw();cb(st)};
  Q('pm').onchange=e=>{st.mapel=e.target.value;LS.set('km_modul',JSON.stringify(st));cb(st)}};
 draw();return st}

async function ambil(st){
 const[T,K,S]=await Promise.all([DB.list('tugas'),DB.list('kumpul'),siswaKelas(st.kelas)]);
 const sm=x=>x.kelas==st.kelas&&x.mapel==st.mapel;
 return{T:T.filter(sm).sort((a,b)=>String(b.tenggat||'').localeCompare(String(a.tenggat||''))),K:K.filter(sm),S}}
const milik=(K,t)=>K.filter(x=>x.tugasId==t.id);
const kunciS=s=>String(s.nis||s.nama);
const peta=(rows)=>{const m=new Map();rows.forEach(r=>m.set(String(r.nis||r.nama),r));return m};
const statusT=t=>t.status=='Ditutup'?['Ditutup','warn']:(t.tenggat&&t.tenggat<hariIni()?['Lewat tenggat','kuning']:['Aktif','ok']);
const tambalKumpul=items=>Memo.ubah('kumpul',list=>{const m=new Map(list.map(x=>[x.id,x]));
 items.forEach(i=>m.set(i.id,{...(m.get(i.id)||{}),id:i.id,...i.d,guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM()}));return[...m.values()]});
const ringkas=a=>`<div class=ringkas>${a.map(([l,v])=>`<div class=stat><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;

/* ---------- pilih tugas (select) + dukungan ?t=ID dari tautan halaman lain ---------- */
async function awalDariUrl(){const t0=new URLSearchParams(location.search).get('t');if(!t0)return'';
 try{const x=(await DB.list('tugas')).find(z=>z.id==t0);if(x)LS.set('km_modul',JSON.stringify({kelas:x.kelas,mapel:x.mapel}))}catch(_){}return t0}
function kerangkaTugas(judul,ket,tombol=''){Q('main').innerHTML=`<h1>${judul}</h1><p><small>${ket}</small></p><div class=alat><span id=km style="display:contents"></span><label>Tugas<select id=pt></select></label><span class=sp></span>${tombol}</div><div id=ring></div><div class=card id=hasil>Memuat…</div>`}
function isiPilihTugas(T,pil){Q('pt').innerHTML=T.length?T.map(t=>`<option value="${esc(t.id)}"${t.id==pil?' selected':''}>${esc(t.judul)}${t.tenggat?' (tenggat '+esc(TT(t.tenggat))+')':''}</option>`).join(''):'<option value="">(belum ada tugas)</option>'}

/* ===================== 1. DAFTAR TUGAS ===================== */
async function tugas(){
 Q('main').innerHTML=`<h1>Penugasan — Daftar Tugas</h1><p><small>Buat tugas per kelas dan mata pelajaran, lalu catat pengumpulannya di menu Pengumpulan Tugas.</small></p><div class=alat><span id=km style="display:contents"></span><span class=sp></span><button class=btn id=add>Buat tugas</button></div><div id=ring></div><div class=card id=hasil>Memuat…</div>`;
 let st,D;const mi=await infoMapel().catch(()=>({}));
 const gambar=async()=>{Q('hasil').textContent='Memuat…';
  try{D=await ambil(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  const{T,K,S}=D;
  const aktif=T.filter(t=>statusT(t)[1]=='ok').length,lewat=T.filter(t=>statusT(t)[1]=='kuning').length;
  Q('ring').innerHTML=ringkas([['Jumlah tugas',T.length],['Aktif',aktif],['Lewat tenggat',lewat],['Siswa di kelas',S.length]]);
  Q('hasil').innerHTML=tabel(['Tugas','Mulai','Tenggat','Skor maks','Terkumpul','Dinilai','Status','Aksi'],T.map(t=>{
   const k=milik(K,t),sdh=k.filter(x=>x.status&&x.status!='Belum').length,dn=k.filter(x=>nOk(x.nilai)).length,[sn,sc]=statusT(t);
   return`<tr><td><b>${esc(t.judul)}</b>${t.tpKode?`<br><small>${esc(t.tpKode)}</small>`:''}</td><td>${esc(TT(t.tglMulai))}</td><td>${esc(TT(t.tenggat))}</td><td>${esc(t.skorMaks||100)}</td><td>${sdh}/${S.length}</td><td>${dn}/${sdh}</td><td><span class="lencana ${sc}">${sn}</span></td>
   <td><div class=aksi><a class=btn2 href="pengumpulan.html?t=${esc(t.id)}">Pengumpulan</a><a class=btn2 href="penilaian.html?t=${esc(t.id)}">Nilai</a><button class=btn2 data-e="${esc(t.id)}">Ubah</button><button class="btn2 bahaya" data-d="${esc(t.id)}">Hapus</button></div></td></tr>`}))}
 async function form(t={}){
  let TP=[];try{TP=(await DB.list('tp')).filter(x=>x.mapel==st.mapel&&(!x.tingkat||x.tingkat==tingkat(st.kelas))).sort((a,b)=>String(a.kode).localeCompare(String(b.kode),'id',{numeric:true}))}catch(_){}
  const m=bukaModal(`<h3>${t.id?'Ubah':'Buat'} tugas — ${esc(st.kelas)} · ${esc(st.mapel)}</h3><form class=fm>
  <label>Judul tugas<input name=judul required maxlength=120 value="${esc(t.judul||'')}"></label>
  <label>Petunjuk / deskripsi<textarea name=deskripsi>${esc(t.deskripsi||'')}</textarea></label>
  <label>Tanggal diberikan<input type=date name=tglMulai required value="${esc(t.tglMulai||hariIni())}"></label>
  <label>Tenggat pengumpulan<input type=date name=tenggat required value="${esc(t.tenggat||'')}"></label>
  <label>Skor maksimum<input type=number name=skorMaks min=1 step=any required value="${esc(t.skorMaks||100)}"></label>
  <label>Tautan soal / lampiran (opsional)<input name=tautan placeholder="https://…" value="${esc(t.tautan||'')}"></label>
  <label>Tujuan Pembelajaran (opsional, dipakai di Analisis)<select name=tpId><option value="">(tanpa TP)</option>${TP.map(x=>`<option value="${esc(x.id)}"${x.id==t.tpId?' selected':''}>${esc((x.kode||'')+' — '+String(x.tujuan||'').slice(0,70))}</option>`).join('')}</select></label>
  <label>Kolom Input Nilai tujuan (opsional)<input name=kolomNilai placeholder="mis. LM 1 - TG 1" value="${esc(t.kolomNilai||'')}"></label>
  <label>Status<select name=status><option${t.status!='Ditutup'?' selected':''}>Aktif</option><option${t.status=='Ditutup'?' selected':''}>Ditutup</option></select></label>
  <div class=alat><span class=sp></span><button type=button class=btn2 id=bt>Batal</button><button class=btn>Simpan</button></div></form>`,560);
  Q('bt').onclick=tutupModal;
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target)),b=e.target.querySelector('.btn');
   try{if(d.tenggat<d.tglMulai)throw Error('Tenggat tidak boleh sebelum tanggal diberikan.');if(!(+d.skorMaks>0))throw Error('Skor maksimum harus lebih dari 0.');
    d.skorMaks=+d.skorMaks;const tp=TP.find(x=>x.id==d.tpId);d.tpKode=tp?tp.kode||'':'';d.tpTujuan=tp?tp.tujuan||'':'';
    b.disabled=true;
    if(t.id)await DB.update('tugas',t.id,d);else await DB.add('tugas',{...d,kelas:st.kelas,mapel:st.mapel},'tg_'+uid());
    tutupModal();toast('Tugas tersimpan');gambar()}catch(x){b.disabled=false;toast('Gagal menyimpan: '+x.message,false)}}}
 st=pilihKM(Q('km'),()=>gambar());if(!st)return;
 Q('add').onclick=()=>form();
 Q('hasil').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.e)form(D.T.find(x=>x.id==b.dataset.e));
  if(b.dataset.d){const t=D.T.find(x=>x.id==b.dataset.d),n=milik(D.K,t).length;
   if(!confirm(`Hapus tugas "${t.judul}"${n?` beserta ${n} catatan pengumpulan dan nilainya`:''}?`))return;
   try{const bt=fs.batch();milik(D.K,t).forEach(r=>bt.delete(fs.collection('kumpul').doc(r.id)));await bt.commit();
    Memo.ubah('kumpul',l=>l.filter(x=>x.tugasId!=t.id));await DB.remove('tugas',t.id);toast('Tugas dihapus');gambar()}catch(x){toast('Gagal menghapus: '+x.message,false)}}};
 gambar()}

/* ===================== 2. PENGUMPULAN ===================== */
async function pengumpulan(){
 kerangkaTugas('Penugasan — Pengumpulan Tugas','Catat siapa yang sudah mengumpulkan. Status "Terlambat" otomatis bila tanggal kumpul melewati tenggat.',
  '<button class=btn2 id=sm>Tandai semua terkumpul</button><button class=btn2 id=ex>Ekspor Excel</button><button class=btn id=sv>Simpan</button>');
 const t0=await awalDariUrl();let st,D,draft=new Map();
 const tugasKini=()=>D.T.find(x=>x.id==Q('pt').value);
 const gambar=async(pil)=>{Q('hasil').textContent='Memuat…';
  try{D=await ambil(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  isiPilihTugas(D.T,pil||Q('pt').value||t0);isi()};
 function isi(){const t=tugasKini();draft=new Map();
  if(!t){Q('ring').innerHTML='';Q('hasil').innerHTML='Belum ada tugas untuk kelas dan mapel ini. Buat dulu di menu Daftar Tugas.';return}
  const mk=peta(milik(D.K,t));
  D.S.forEach(s=>{const r=mk.get(kunciS(s))||{};draft.set(kunciS(s),{s,status:r.status||'Belum',tgl:r.tglKumpul||'',catatan:r.catatan||'',asal:{status:r.status||'Belum',tgl:r.tglKumpul||'',catatan:r.catatan||''}})});
  tabelGambar()}
 const norm=(x,t)=>{if(x.status=='Belum')return;if(x.status!='Belum'&&!x.tgl)x.tgl=hariIni();
  if(t.tenggat&&x.tgl){x.status=x.tgl>t.tenggat?'Terlambat':'Terkumpul'}}
 function hitung(){const v=[...draft.values()];return{sdh:v.filter(x=>x.status=='Terkumpul').length,tl:v.filter(x=>x.status=='Terlambat').length,bl:v.filter(x=>x.status=='Belum').length}}
 function tabelGambar(){const t=tugasKini(),h=hitung();
  Q('ring').innerHTML=ringkas([['Tepat waktu',h.sdh],['Terlambat',h.tl],['Belum mengumpulkan',h.bl],['Tenggat',TT(t.tenggat)]]);
  Q('hasil').innerHTML=tabel(['No','Nama siswa','Status','Tanggal kumpul','Tautan / catatan'],[...draft.entries()].map(([k,x],i)=>
   `<tr><td>${i+1}</td><td>${esc(x.s.nama)}</td><td><select data-k="${esc(k)}" data-f=status>${STAT.map(o=>`<option${o==x.status?' selected':''}>${o}</option>`).join('')}</select></td>
   <td><input type=date class=tt data-k="${esc(k)}" data-f=tgl value="${esc(x.tgl)}"></td><td><input class="cat" data-k="${esc(k)}" data-f=catatan maxlength=200 value="${esc(x.catatan)}" placeholder="Tautan hasil atau catatan"></td></tr>`))}
 Q('hasil').onchange=e=>{const el=e.target,x=draft.get(el.dataset.k);if(!x)return;const f=el.dataset.f;
  if(f=='status'){x.status=el.value;if(x.status=='Belum')x.tgl='';else if(!x.tgl)x.tgl=hariIni()}
  if(f=='tgl')x.tgl=el.value;
  const t=tugasKini();if(f=='catatan')x.catatan=el.value;else{if(x.status!='Belum'&&!x.tgl)x.tgl=hariIni();norm(x,t)}
  tabelGambar()};
 Q('sm').onclick=()=>{const t=tugasKini();if(!t)return;draft.forEach(x=>{if(x.status=='Belum'){x.status='Terkumpul';x.tgl=hariIni();norm(x,t)}});tabelGambar()};
 Q('sv').onclick=async()=>{const t=tugasKini();if(!t)return;
  const items=[];draft.forEach((x,k)=>{norm(x,t);const b=x.asal;
   if(x.status!=b.status||x.tgl!=b.tgl||x.catatan!=b.catatan)items.push({id:sid('k',t.id,k),d:{tugasId:t.id,kelas:st.kelas,mapel:st.mapel,nis:String(x.s.nis||''),nama:x.s.nama,status:x.status,tglKumpul:x.tgl,catatan:x.catatan}})});
  if(!items.length)return toast('Belum ada perubahan',false);
  Q('sv').disabled=true;
  try{await simpanBanyak('kumpul',items);tambalKumpul(items);toast(items.length+' catatan tersimpan');await gambar(t.id)}catch(x){toast('Gagal menyimpan: '+x.message,false)}finally{Q('sv').disabled=false}};
 Q('ex').onclick=()=>{const t=tugasKini();if(!t)return;exportCSV('pengumpulan-'+t.judul,['Nama','Status','Tanggal kumpul','Catatan'],[...draft.values()].map(x=>[x.s.nama,x.status,x.tgl,x.catatan]))};
 Q('pt').onchange=()=>isi();
 st=pilihKM(Q('km'),()=>gambar(''));if(!st)return;gambar(t0)}

/* ===================== 3. PENILAIAN TUGAS ===================== */
async function penilaian(){
 kerangkaTugas('Penugasan — Penilaian Tugas','Beri nilai dan umpan balik untuk pekerjaan yang sudah terkumpul. Nilai dapat dikirim ke Input Nilai (Formatif).',
  '<button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 id=kr>Kirim ke Input Nilai</button><button class=btn id=sv>Simpan nilai</button>');
 const t0=await awalDariUrl();let st,D,draft=new Map(),mi={};
 try{mi=await infoMapel()}catch(_){}
 const tugasKini=()=>D.T.find(x=>x.id==Q('pt').value),skala=(v,t)=>Math.round(+v/(+t.skorMaks||100)*1000)/10;
 const gambar=async pil=>{Q('hasil').textContent='Memuat…';
  try{D=await ambil(st)}catch(e){Q('hasil').textContent='Gagal memuat: '+e.message;return}
  isiPilihTugas(D.T,pil||Q('pt').value||t0);isi()};
 function isi(){const t=tugasKini();draft=new Map();
  if(!t){Q('ring').innerHTML='';Q('hasil').innerHTML='Belum ada tugas untuk kelas dan mapel ini.';return}
  const mk=peta(milik(D.K,t));
  D.S.forEach(s=>{const r=mk.get(kunciS(s));if(r&&r.status&&r.status!='Belum')draft.set(kunciS(s),{s,r,nilai:nOk(r.nilai)?String(r.nilai):'',umpan:r.umpan||''})});
  gambarTabel()}
 function statistik(t){const v=[...draft.values()].filter(x=>nOk(x.nilai)&&x.nilai!=='').map(x=>skala(x.nilai,t)),kt=kk(mi,st.mapel,st.kelas);
  return{n:v.length,rata:v.length?avg(v):null,maks:v.length?Math.max(...v):null,min:v.length?Math.min(...v):null,bawah:v.filter(x=>x<kt).length,kt}}
 function gambarTabel(){const t=tugasKini(),s=statistik(t),belum=D.S.length-draft.size,f=v=>v==null?'-':fx(v);
  Q('ring').innerHTML=ringkas([['Perlu dinilai',draft.size],['Sudah dinilai',s.n],['Rata-rata (0–100)',f(s.rata)],['Tertinggi',f(s.maks)],['Terendah',f(s.min)],[`Di bawah KKTP (${s.kt})`,s.bawah]]);
  Q('hasil').innerHTML=(belum?`<p><small>${belum} siswa belum mengumpulkan dan tidak ditampilkan.</small></p>`:'')+tabel(['No','Nama siswa','Status','Pekerjaan',`Skor (maks ${esc(t.skorMaks||100)})`,'Nilai 0–100','Umpan balik'],[...draft.entries()].map(([k,x],i)=>{
   const tl=/^https?:\/\//i.test(x.r.catatan||'');const ok=nOk(x.nilai)&&x.nilai!=='';
   return`<tr><td>${i+1}</td><td>${esc(x.s.nama)}</td><td>${esc(x.r.status)}${x.r.tglKumpul?`<br><small>${esc(TT(x.r.tglKumpul))}</small>`:''}</td>
   <td>${tl?`<a href="${esc(x.r.catatan)}" target=_blank rel=noopener>Buka</a>`:esc(x.r.catatan||'-')}</td>
   <td><input type=number class=skor min=0 max="${esc(t.skorMaks||100)}" step=any data-k="${esc(k)}" data-f=nilai value="${esc(x.nilai)}"></td>
   <td class="${ok&&skala(x.nilai,t)<s.kt?'low':''}">${ok?fx(skala(x.nilai,t)):'-'}</td>
   <td><input class=cat data-k="${esc(k)}" data-f=umpan maxlength=300 value="${esc(x.umpan)}" placeholder="Catatan untuk siswa"></td></tr>`}))}
 Q('hasil').onchange=e=>{const el=e.target,x=draft.get(el.dataset.k);if(!x)return;const t=tugasKini();
  if(el.dataset.f=='nilai'){if(el.value!==''&&(+el.value<0||+el.value>+t.skorMaks)){toast(`Skor harus 0 sampai ${t.skorMaks}`,false);el.value=x.nilai;return}x.nilai=el.value;gambarTabel()}else x.umpan=el.value};
 Q('sv').onclick=async()=>{const t=tugasKini();if(!t)return;const items=[];
  draft.forEach((x,k)=>{const lama=nOk(x.r.nilai)?String(x.r.nilai):'';if(x.nilai!==lama||x.umpan!=(x.r.umpan||''))
   items.push({id:x.r.id,d:{tugasId:t.id,kelas:st.kelas,mapel:st.mapel,nis:String(x.s.nis||''),nama:x.s.nama,nilai:x.nilai===''?'':+x.nilai,umpan:x.umpan,dinilai:hariIni()}})});
  if(!items.length)return toast('Belum ada perubahan',false);
  Q('sv').disabled=true;
  try{await simpanBanyak('kumpul',items);tambalKumpul(items);toast(items.length+' nilai tersimpan');await gambar(t.id)}catch(x){toast('Gagal menyimpan: '+x.message,false)}finally{Q('sv').disabled=false}};
 Q('kr').onclick=async()=>{const t=tugasKini();if(!t)return;
  if(dikunci('kunciNilai'))return toast('Input nilai sedang dikunci admin',false);
  const baris=[...draft.values()].filter(x=>nOk(x.r.nilai)&&x.r.nilai!=='');
  if(!baris.length)return toast('Simpan nilai tugas terlebih dahulu',false);
  const kol=(prompt('Kirim ke kolom Input Nilai (Formatif), misalnya: LM 1 - TG 1',t.kolomNilai||'')||'').trim();if(!kol)return;
  if(!confirm(`Kirim ${baris.length} nilai ke kolom "${kol}"?\nNilai lama pada kolom itu akan diganti.`))return;
  const items=baris.map(x=>({id:sid('n',TA(),SEM(),st.kelas,st.mapel,'Formatif',kol,x.s.nis||x.s.nama),d:{kelas:st.kelas,mapel:st.mapel,jenis:'Formatif',tp:kol,nis:String(x.s.nis||''),nama:x.s.nama,nilai:skala(x.r.nilai,t)}}));
  Q('kr').disabled=true;
  try{await simpanBanyak('nilai',items);const baru=items.map(x=>({id:x.id,...x.d,guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM()})),ids=new Set(baru.map(x=>x.id));
   Memo.ubah('nilai',l=>[...l.filter(n=>!ids.has(n.id)),...baru]);await DB.update('tugas',t.id,{kolomNilai:kol,terkirim:Date.now()});
   toast(baris.length+' nilai terkirim ke Input Nilai')}catch(x){toast('Gagal mengirim: '+x.message,false)}finally{Q('kr').disabled=false}};
 Q('ex').onclick=()=>{const t=tugasKini();if(!t)return;exportCSV('nilai-tugas-'+t.judul,['Nama','Status','Skor','Nilai 0-100','Umpan balik'],[...draft.values()].map(x=>[x.s.nama,x.r.status,x.nilai,nOk(x.nilai)&&x.nilai!==''?skala(x.nilai,t):'',x.umpan]))};
 Q('pt').onchange=()=>isi();
 st=pilihKM(Q('km'),()=>gambar(''));if(!st)return;gambar(t0)}

return{tugas,pengumpulan,penilaian}})();
