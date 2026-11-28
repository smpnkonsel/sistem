/* =====================================================
   ADMIN > MONITORING (hanya melihat)  -- versi hemat kuota Firestore
   Halaman: Monitoring Nilai, Monitoring Jurnal, Monitoring RCHK.

   Optimasi:
   - Cache memori bersama (window.FC).
   - Nilai, jurnal, dan presensi dibaca sekali per TTL; ganti kelas/mapel/filter/tab
     dikerjakan di memori (0 read).
   - Tombol "Muat ulang data" untuk memaksa data terbaru.
   - Tampilan hanya membaca dan tidak ada onSnapshot.

   Jurnal Kelas dari Jadwal (logika bersama dengan halaman guru: assets/js/jurnal-jadwal.js):
   - Tabel atas "Jurnal Kelas yang Belum Diisi": hanya jam yang belum diisi / tidak masuk.
   - Tabel bawah "Jurnal Kelas yang Sudah Diisi": jurnal yang sudah masuk, lengkap dengan
     Jam dan Presensi Siswa (H I S A) yang dibaca dari koleksi `presensi`.
   - Status: Belum diisi / Tidak masuk (lewat 1 bulan tanpa jurnal; dihitung saat tampil).
     Jam yang sudah diisi (status internal "Hadir") tidak ditampilkan di tabel atas.
===================================================== */
const MON={
 km:()=>window.FC.get('km',()=>KM(),15*60*1000),
 info:()=>window.FC.get('infoMapel',()=>infoMapel(),15*60*1000),
 guru:()=>window.FC.get('opts:guru',()=>opts('@guru'),15*60*1000),
 siswa:k=>window.FC.get('siswa:k:'+k,()=>siswaKelas(k),10*60*1000),
 nilai:kl=>DB.list('nilai',{kelas:kl}),   // satu kelas (cache pusat), bukan seluruh sekolah
 jurnal:()=>window.FC.get('jurnal:all',()=>DB.list('jurnal'),5*60*1000)
};
const kelompok=(arr,fk)=>{const m=new Map();arr.forEach(x=>{const k=fk(x);const a=m.get(k);a?a.push(x):m.set(k,[x])});return m};

const AdmMonitoring={

/* ---------- Nilai per siswa per mapel, disaring per kelas ----------
   Kolom: Formatif (tugas tiap bab), Sumatif (ulangan tiap bab), STS, SAS, Praktik (bila ada), lalu nilai akhir. */
async nilai(){
 const [K,M]=await MON.km(),mi=await MON.info();let H,R;
 shell('Monitoring Nilai',`${sel('kl','Kelas',K)}${sel('mp','Mapel',M,1)}<button class=btn id=go>Tampilkan</button><button class=btn2 id=mu>Muat ulang data</button><button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button>`);
 Q('mp').firstChild.textContent='Semua mapel';
 const tampil=async()=>{const kl=Q('kl').value,mp=Q('mp').value;
  // Nilai dibaca PER KELAS dan di-cache; siswa per kelas di-cache.
  const [sis,semua]=await Promise.all([MON.siswa(kl),MON.nilai(kl)]),nl=semua.filter(n=>n.kelas==kl),perNama=kelompok(nl,n=>n.nama),dari=(s,l)=>(l||perNama).get(s.nama)||[];
  if(!mp){ // matriks siswa x mapel (nilai akhir)
   const mps=[...new Set(nl.map(n=>n.mapel))].sort(),cf=Object.fromEntries(mps.map(m=>[m,cfg(mi,m,kl)]));
   H=['No','NIS','Nama',...mps,'Rata-rata'];
   R=sis.map((s,i)=>{const ns=dari(s),v=mps.map(m=>akhir(ns.filter(n=>n.mapel==m),cf[m])),a=v.filter(x=>x!=null);return[i+1,s.nis||'',s.nama,...v.map(f=>f==null?'-':fx(f)),a.length?fx(avg(a)):'-']});
   Q('hasil').innerHTML=`<h3>Nilai akhir semua mapel &mdash; ${esc(kl)}</h3>`+tabel(H,R.map(r=>`<tr>${r.map((v,j)=>`<td${j>=3&&j<r.length-1&&v!='-'&&+v<kk(mi,mps[j-3],kl)?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))+'<p><small>Pilih satu mapel untuk melihat rincian formatif, sumatif, STS, SAS, dan praktik.</small></p>';return}
  const rows=nl.filter(n=>n.mapel==mp),c=cfg(mi,mp,kl),perRow=kelompok(rows,n=>n.nama);
  const kj=n=>n.jenis+'|'+(PER_BAB.includes(n.jenis)?(n.tp||''):'');
  // kolom dinamis: jenis|bab, urut: Formatif, Sumatif (per bab), STS, SAS, Praktik, Ujian(lama)
  const kolom=[...new Set(rows.map(kj))].sort((a,b)=>{const[ja,ta]=a.split('|'),[jb,tb]=b.split('|');return urutJenis(ja)-urutJenis(jb)||ta.localeCompare(tb,'id',{numeric:true})});
  const lbl=k=>{const[j,t]=k.split('|');return j+(t?' '+t:'')};
  const nilaiSel=(ns,k)=>{const a=ns.filter(n=>kj(n)==k).map(n=>n.nilai);return a.length?fx(avg(a)):''};
  H=['No','NIS','Nama',...kolom.map(lbl),'Nilai akhir','Status'];
  R=sis.map((s,i)=>{const ns=dari(s,perRow),f=akhir(ns,c);return[i+1,s.nis||'',s.nama,...kolom.map(k=>nilaiSel(ns,k)),f==null?'-':fx(f),f==null?'Belum ada nilai':f>=c.kktp?'Tuntas':'Belum tuntas']});
  Q('hasil').innerHTML=`<h3>${esc(mp)} &mdash; ${esc(kl)} <small>(KKTP ${c.kktp}; bobot formatif ${c.bf}% · sumatif ${c.bs}% · ujian ${c.bu}%)</small></h3>`+(kolom.length?'':'<p>Belum ada nilai untuk mapel ini.</p>')+
   tabel(H,R.map(r=>`<tr>${r.map((v,j)=>`<td${(j>=3&&j<r.length-1&&v!==''&&v!='-'&&+v<c.kktp)||v=='Belum tuntas'?' class=low':''}>${esc(v)}</td>`).join('')}</tr>`))+'<p><small>Formatif = tugas tiap bab; Sumatif = ulangan tiap bab; STS/SAS = sumatif tengah/akhir semester. Guru pengisi: '+esc([...new Set(rows.map(n=>n.guru).filter(Boolean))].join(', ')||'-')+'.</small></p>'};
 const jalan=async()=>{Q('go').disabled=Q('mu').disabled=true;
  try{await tampil()}catch(e){Q('hasil').textContent='Gagal memuat nilai.';toast(e.message,false)}Q('go').disabled=Q('mu').disabled=false};
 Q('go').onclick=jalan;
 Q('mu').onclick=()=>{Memo.buang('nilai');window.FC.del('siswa:k:'+Q('kl').value);jalan()};
 Q('ex').onclick=()=>H&&exportCSV('monitoring-nilai',H,R)},

/* ---------- Jurnal: Jurnal Kelas (tabel belum diisi + tabel sudah diisi) dan Jurnal Guru Mengajar ---------- */
async jurnal(){
 const [K]=await MON.km(),gr=await MON.guru();let J=[],T=[],P=[],tab='kelas';
 const pad=n=>String(n).padStart(2,'0'),fmt=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 Q('main').innerHTML=`<h1>Monitoring Jurnal</h1>
  <div class="tab"><button data-t="kelas" class="on">Jurnal Kelas</button><button data-t="mengajar">Jurnal Guru Mengajar</button></div>
  <div class=alat><label>Kelas<select id=fk><option value="">Semua</option>${K.map(k=>`<option>${esc(k)}</option>`).join('')}</select></label><label>Guru<select id=fg><option value="">Semua</option>${gr.map(([u,n])=>`<option value="${esc(u)}">${esc(n)}</option>`).join('')}</select></label>
   <label>Dari<input type=date id=d1></label><label>Sampai<input type=date id=d2></label>
   <label id=lst>Status<select id=fs><option value="">Semua</option><option>Tidak masuk</option><option>Belum diisi</option></select></label>
   <input id=q placeholder="Cari materi / mapel..."><button class=btn2 id=mu>Muat ulang data</button>
   <button class=btn2 id=ex>Ekspor Excel</button><button class=btn2 onclick=print()>Cetak</button></div>
  <div class=card id=tugas></div>
  <div class=card id=hasil>Memuat...</div>`;
 let H,R;

 /* ---------- Indeks presensi (dibangun di memori dari koleksi `presensi`) ----------
    Dokumen baru : satu dokumen per tanggal+pid, isi rows:[{status}]
    Dokumen lama : satu dokumen per siswa (tanggal, kelas, mapel, status)
    Kunci: "tanggal|pid" dan "tanggal|kelas|mapel" -> {H,I,S,A} */
 let idxP=new Map();
 const SH={Hadir:'H',Izin:'I',Sakit:'S',Alpa:'A'};
 const bangunP=()=>{
  idxP=new Map();const kunciBaru=new Set();
  // 1) format baru
  P.forEach(p=>{
   if(!p.tanggal||!presensiBaru(p))return;
   const c={H:0,I:0,S:0,A:0};
   p.rows.forEach(r=>{const x=SH[r.status];if(x)c[x]++});
   const k3=p.tanggal+'|'+p.kelas+'|'+p.mapel;
   idxP.set(p.tanggal+'|'+p.pid,c);
   idxP.set(k3,c);kunciBaru.add(k3)});
  // 2) format lama (dilewati bila sudah ada dokumen format baru untuk kunci yang sama)
  P.forEach(p=>{
   if(!p.tanggal||presensiBaru(p)||!SH[p.status])return;
   const k3=p.tanggal+'|'+p.kelas+'|'+p.mapel;
   if(kunciBaru.has(k3))return;
   if(!idxP.has(k3))idxP.set(k3,{H:0,I:0,S:0,A:0});
   idxP.get(k3)[SH[p.status]]++})};
 const cariP=t=>(t.pid&&idxP.get(t.tanggal+'|'+t.pid))||idxP.get(t.tanggal+'|'+t.kelas+'|'+t.mapel)||null;

 const gambar=()=>{const k=Q('fk').value,g=Q('fg').value,a=Q('d1').value,b=Q('d2').value,q=Q('q').value.toLowerCase(),fs=Q('fs').value;

  /* --- Tabel Jurnal Kelas yang BELUM diisi (hanya tab Jurnal Kelas) --- */
  Q('tugas').style.display=Q('lst').style.display=tab=='kelas'?'':'none';
  if(tab=='kelas'){
   const bb=(()=>{const d=new Date();d.setMonth(d.getMonth()-1);return fmt(d)})(); // batas 1 bulan
   const mj=new Map(J.filter(j=>j.id).map(j=>[j.id,j]));
   const baris=t=>{const j=mj.get(t.jurnalId),terisi=t.status=='Terisi';
    let st,oto=false;
    if(terisi)st='Hadir';                                  // jurnal sudah diisi (tidak ditampilkan di tabel ini)
    else if(String(t.tanggal)<bb){st='Tidak masuk';oto=true}
    else st='Belum diisi';
    return{...t,st,oto,kg:terisi?((j&&j.kegiatan)||t.kegiatan||''):''}};
   const U=T.filter(t=>(!k||t.kelas==k)&&(!g||t.guruId==g)&&(!a||t.tanggal>=a)&&(!b||t.tanggal<=b)&&(!q||JSON.stringify([t.mapel,t.guru,t.kegiatan]).toLowerCase().includes(q))).map(baris);
   const hit=s=>U.filter(t=>t.st==s).length;
   const V=U.filter(t=>t.st!='Hadir'&&(!fs||t.st==fs)).sort((x,y)=>String(y.tanggal).localeCompare(String(x.tanggal))||String(x.jam).localeCompare(String(y.jam),'id',{numeric:true}));
   const kls=t=>' class=low';
   Q('tugas').innerHTML=`<h3>Jurnal Kelas yang Belum Diisi</h3>
    <p><small>${U.length} jam pelajaran &middot; Sudah diisi ${hit('Hadir')} &middot; Tidak masuk ${hit('Tidak masuk')} &middot; Belum diisi ${hit('Belum diisi')}</small></p>`+
    (V.length?`<div style="overflow-x:auto"><table><thead><tr><th>Hari/Tgl</th><th>Jam</th><th>Kelas</th><th>Guru</th><th>Mapel</th><th>Status</th></tr></thead><tbody>`+
     V.map(t=>`<tr><td>${esc(tglID(t.tanggal,1))}</td><td>${esc(t.jam||'-')}</td><td>${esc(t.kelas)}</td><td>${esc(t.guru||'-')}</td><td>${esc(t.mapel)}</td><td${kls(t)}>${esc(t.st)}${t.oto?' <small>(otomatis)</small>':''}</td></tr>`).join('')+`</tbody></table></div>`
     :'<p>Semua jurnal pada filter ini sudah diisi 🎉</p>');
  }

  /* --- Jurnal yang sudah masuk --- */
  const L=J.filter(j=>(j.jenis||'kelas')==tab&&(!k||j.kelas==k)&&(!g||j.guruId==g)&&(!a||j.tanggal>=a)&&(!b||j.tanggal<=b)&&(!q||JSON.stringify([j.materi,j.mapel,j.kegiatan]).toLowerCase().includes(q))).sort((x,y)=>String(y.tanggal).localeCompare(String(x.tanggal)));

  if(tab=='kelas'){
   const mt=new Map(T.filter(t=>t.jurnalId).map(t=>[t.jurnalId,t]));
   H=['Hari/Tgl','Jam','Kelas','Guru','Mapel','Materi','Kegiatan','H','I','S','A','Kendala','Tindak lanjut','Status'];
   R=L.map(j=>{const t=mt.get(j.id),p=cariP({tanggal:j.tanggal,pid:t&&t.pid,kelas:j.kelas,mapel:j.mapel});
    return[tglID(j.tanggal,1),j.jam||(t&&t.jam)||'-',j.kelas,j.guru,j.mapel,j.materi,j.kegiatan,
     ...['H','I','S','A'].map(x=>p?p[x]:''),j.kendala||'-',j.tindak||'-','Hadir']});
   Q('hasil').innerHTML=`<h3>Jurnal Kelas yang Sudah Diisi</h3><p><small>${L.length} jurnal ditemukan.</small></p>`+
    (L.length?`<div style="overflow-x:auto"><table><thead>
     <tr><th rowspan=2>Hari/Tgl</th><th rowspan=2>Jam</th><th rowspan=2>Kelas</th><th rowspan=2>Guru</th><th rowspan=2>Mapel</th><th rowspan=2>Materi</th><th rowspan=2>Kegiatan</th><th colspan=4>Presensi Siswa</th><th rowspan=2>Kendala</th><th rowspan=2>Tindak lanjut</th><th rowspan=2>Status</th></tr>
     <tr><th>H</th><th>I</th><th>S</th><th>A</th></tr></thead><tbody>`+
     R.map(r=>`<tr>${r.map((v,i)=>`<td${(i>=5&&i<=6)||(i>=11&&i<=12)?' style="white-space:normal;min-width:120px"':''}>${esc(v)}</td>`).join('')}</tr>`).join('')+`</tbody></table></div>`
     :'<p>Belum ada jurnal pada filter ini.</p>');
  }else{
   H=['Hari/Tgl','Kelas','Jam ke','Guru','Mapel','Materi','Tujuan pembelajaran','Kegiatan','Penilaian','Kehadiran (H/I/S/A)'];
   R=L.map(j=>[tglID(j.tanggal,1),j.kelas,j.jam||'-',j.guru,j.mapel,j.materi,j.tujuan||'-',j.kegiatan,j.penilaian||'-',j.hadir?[j.hadir.H,j.hadir.I,j.hadir.S,j.hadir.A].join('/'):'-']);
   Q('hasil').innerHTML=`<h3>Jurnal Guru Mengajar</h3><p><small>${L.length} jurnal ditemukan.</small></p>`+tabel(H,R.map(r=>`<tr>${r.map(v=>`<td style="white-space:normal;min-width:90px">${esc(v)}</td>`).join('')}</tr>`))}};

 // Semua filter bekerja pada data di memori (0 read). Pencarian diberi jeda agar tidak merender tiap ketukan.
 let tm;const tunda=()=>{clearTimeout(tm);tm=setTimeout(gambar,200)};
 document.querySelector('.tab').onclick=e=>{const t=e.target.dataset.t;if(!t)return;tab=t;document.querySelectorAll('.tab button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));gambar()};
 ['fk','fg','d1','d2','fs'].forEach(i=>Q(i).onchange=gambar);Q('q').oninput=tunda;
 Q('ex').onclick=()=>H&&exportCSV('jurnal-'+tab,H,R);

 const muat=async paksa=>{Q('mu').disabled=true;
  try{
   // Sumber: jurnal + jam dari Jadwal (dicocokkan dengan jurnal) + presensi (cache pusat, sama dengan halaman guru).
   [J,T,P]=await Promise.all([DB.list('jurnal',{paksa}),JurnalJadwal.tugas({hari:62,paksa}),DB.list('presensi',{paksa})]);
   bangunP();
   gambar()
  }catch(e){Q('hasil').textContent='Gagal memuat jurnal.';toast(e.message,false)}Q('mu').disabled=false};
 Q('mu').onclick=()=>muat(true);

 muat()},

/* ---------- RCHK (kemajuan, hanya melihat) ---------- */
rchk(){return RchkLihat()}
};