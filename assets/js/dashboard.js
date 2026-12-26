/* =====================================================
   DASBOR — admin (seluruh sekolah) dan guru (hanya data milik guru tersebut)
   Dasbor orang tua ada di ORANGTUA/js/anak-saya.js.
===================================================== */
async function Dash(){const m=Q('main'),adm=ADM(),L=c=>DB.list(c);
 m.innerHTML=`<h1>Dashboard ${adm?'Sekolah':'Guru'} <small style="font-weight:400;font-size:13px">${esc(TA())} &middot; ${esc(SEM())}</small></h1><div id=kb></div>${adm?'<div id=ck></div>':'<div id=tg></div>'}<div class=grid id=cards></div><div class="grid g2"><div class=card><h3>${adm?'Jurnal mengajar terbaru':'Jadwal hari ini'}</h3><div style="overflow:auto"><table id=jd></table></div></div><div class=card><h3>Peringatan siswa</h3><div id=wr></div></div></div><div class="grid g2">${[1,2,3,4].map(i=>`<div class=card><canvas id=c${i}></canvas></div>`).join('')}</div>`;
 if(adm){ // pengingat cadangan: tanpa server tidak ada cadangan terjadwal, jadi admin diingatkan tiap 30 hari
  const t=+LS.get('cadangan_terakhir')||0,hari=t?Math.floor((Date.now()-t)/864e5):null;
  const tt=(AKTIF.ctl&&AKTIF.ctl.sinkronTertunda||[]).length;   // sinkronisasi master -> catatan yang belum selesai
  if(tt)Q('ck').innerHTML+=`<div class="card" style="margin-bottom:14px;border-left:4px solid #c0392b"><b>${tt} sinkronisasi data master belum selesai.</b> Buka <a href="${ROOT}ADMIN/pengaturan/pemeliharaan.html">Pemeliharaan Data</a> &gt; Periksa &amp; selaraskan relasi &gt; Lanjutkan.</div>`;
  if(hari===null||hari>=30)Q('ck').innerHTML+=`<div class=card style="margin-bottom:14px"><b>Pengingat cadangan:</b> ${hari===null?'belum ada cadangan yang diunduh dari perangkat ini':'cadangan terakhir '+hari+' hari lalu'}. Unduh di <a href="${ROOT}ADMIN/pengaturan/pemeliharaan.html">Pengaturan &gt; Pemeliharaan Data</a>.</div>`}
 if(adm)sinkronKelas().catch(()=>{}).then(()=>syncAkses()).then(n=>{if(n)toast(n+' hak akses guru disinkronkan')}).catch(()=>{});
 else{ // ringkasan penugasan: menu Wali Kelas / Wali Siswa muncul otomatis sesuai penugasan admin
  const p=[];
  if(ME.pairs.length){const per={};ME.pairs.forEach(x=>{const[k,mp]=x.split('|');(per[mp]=per[mp]||[]).push(k)});
   p.push(`<p><b>Mata pelajaran yang diampu (${Object.keys(per).length}):</b></p><ul>${Object.keys(per).sort().map(mp=>`<li><b>${esc(mp)}</b> &mdash; kelas ${per[mp].sort(urutKelas).map(esc).join(', ')}</li>`).join('')}</ul>`)}
  if(ME.waliKelas.length)p.push(`<p><b>Wali kelas:</b> ${ME.waliKelas.map(esc).join(', ')} &mdash; <a href="${ROOT}GURU/walikelas/dashboard.html">buka Dashboard Kelas</a></p>`);
  if(ME.binaan.length)p.push(`<p><b>Wali siswa:</b> ${ME.binaan.length} siswa binaan &mdash; <a href="${ROOT}GURU/walisiswa/binaan.html">buka Siswa Binaan</a></p>`);
  Q('tg').innerHTML=`<div class=card><h3>Penugasan Anda</h3>${p.join('')||'<p>Belum ada penugasan. Hubungi admin sekolah.</p>'}</div>`}
 try{
  /* TAHAP 1 (murah): tidak membaca seluruh nilai & presensi. Dulu setiap membuka dasbor membaca SEMUANYA (ribuan dokumen) hanya
     untuk kartu statistik. Kehadiran, nilai, ketuntasan, dan grafik (TAHAP 2) langsung tampil bila datanya sudah ada di cache
     (mis. habis membuka halaman nilai), selain itu dimuat saat tombol "Muat statistik lengkap" ditekan. */
  const jurTerbaru=async()=>Memo.ambilTTL('dash:jurnal:terbaru',60e3,async()=>(await fs.collection('jurnal').orderBy('tanggal','desc').limit(8).get()).docs.map(d=>({id:d.id,...d.data()})),false,{deps:['jurnal']});
  // PERUBAHAN 1: hasil siswa ditampung di sis0 (semua siswa yang bisa dibaca guru: kelas diampu + siswa binaan)
  const [sis0,pel,rem,jur,cat,jad,mi,gr]=await Promise.all([...['siswa','pelanggaran','remedial'].map(L),adm?jurTerbaru():L('jurnal'),L('catatan'),adm?[]:L('jadwal'),infoMapel(),adm?L('guru'):[]]);
  // PERUBAHAN 2: guru hanya menghitung siswa dari kelas yang diampu (penugasan mapel). Siswa binaan bukan kelas yang diampu.
  const ampu=new Set((ME.pairs||[]).map(x=>kunciKelas(x.split('|')[0])));
  const binaanNis=new Set((ME.binaan||[]).map(b=>String(b.nis)));
  const dalam=r=>adm||ampu.has(kunciKelas(r.kelas));              // data milik kelas yang diampu
  const peringatan=r=>dalam(r)||binaanNis.has(String(r.nis));      // kelas yang diampu + siswa binaan (khusus panel peringatan)
  const sis=adm?sis0:sis0.filter(dalam);
  const bp=AKTIF.batasPoin||50,hari=hariIni(),pct2=(a,b)=>b?Math.round(a/b*100):0,kelas=[...new Set(sis.map(s=>s.kelas))].sort(urutKelas);
  // PERUBAHAN 3: kartu Siswa/Kelas memakai kelas yang diampu; ada kartu "Siswa binaan" terpisah; Catatan khusus & Remedial disaring
  const kartu=h=>[...(adm?[['Guru',gr.filter(g=>!['PENSIUN','PINDAH','NONAKTIF'].includes(String(g.status||'').toUpperCase())).length]]:[]),['Siswa',sis.length],['Kelas',kelas.length],...(!adm&&ME.binaan.length?[['Siswa binaan',ME.binaan.length]]:[]),['Kehadiran',h?pct2(h.hadir,h.n)+'%':'—'],['Rata-rata nilai',h?avg(h.nil.map(n=>n.nilai)).toFixed(1):'—'],['Tuntas',h?pct2(h.tuntas,h.nil.length)+'%':'—'],['Jurnal terisi',adm?(h?h.jur:'—'):jur.length],['Catatan khusus',new Set(cat.filter(dalam).map(c=>c.nama)).size],['Remedial belum',rem.filter(dalam).filter(r=>r.status!='Selesai').length]];
  const gambarKartu=h=>{Q('cards').innerHTML=kartu(h).map(([l,v])=>`<div class="card stat"><span>${l}</span><b>${v}</b></div>`).join('')};
  gambarKartu(null);
  // Kalender pendidikan: hari ini efektif atau libur (cekHari = satu sumber untuk semua halaman).
  const hr=namaHariDari(hari),cek=cekHari(hari),kekurangan=adm?Kalender.kekurangan():[];
  Q('kb').innerHTML=(cek.efektif?'':`<div class=card style="border-left:4px solid #f5b800;margin-bottom:12px"><b>Hari ini bukan hari efektif belajar</b><br><span>${esc(tglID(hari))} &mdash; ${esc(cek.alasan||'Libur')}.</span><br><small>Jadwal pelajaran, jurnal, dan presensi tidak ditampilkan pada hari ini.</small></div>`)
   +(kekurangan.length?`<div class=card style="border-left:4px solid #e0554f;margin-bottom:12px"><b>Kalender semester belum lengkap</b><ul style="margin:6px 0 6px 18px">${kekurangan.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><a class=btn2 href="${ROOT}ADMIN/akademik/periode.html">Atur di Periode Akademik</a></div>`:'');
  Q('jd').innerHTML=adm?jur.sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal))).slice(0,8).map(j=>`<tr><td>${esc(tglID(j.tanggal,1))}</td><td>${esc(j.kelas)}</td><td>${esc(j.guru)}</td><td>${esc(j.mapel)}</td></tr>`).join('')||'<tr><td>Belum ada jurnal.</td></tr>'
   :!cek.efektif?`<tr><td colspan=4><b>${esc(cek.alasan||'Libur')}</b> &mdash; tidak ada jadwal pelajaran.</td></tr>`
   :jad.filter(j=>j.hari==hr&&j.guruId==ME.uid).sort((a,b)=>String(a.jam).localeCompare(String(b.jam),'id',{numeric:true})).map(j=>`<tr><td>${esc(j.jam)}</td><td>${esc(j.kelas)}</td><td>${esc(j.mapel)}</td><td>${jur.some(x=>x.tanggal==hari&&x.kelas==j.kelas&&x.mapel==j.mapel)?'Jurnal terisi':'Jurnal belum diisi'}</td></tr>`).join('')||'<tr><td>Tidak ada jadwal hari ini.</td></tr>';
  // PERUBAHAN 4: panel peringatan = kelas yang diampu + siswa binaan
  const poin={};pel.filter(peringatan).forEach(p=>poin[p.nama]=(poin[p.nama]||0)+ +p.poin);
  const w=[...Object.entries(poin).filter(([,v])=>v>=bp).map(([n,v])=>`${n}: ${v} poin pelanggaran`),...rem.filter(peringatan).filter(r=>r.status!='Selesai').map(r=>`${r.nama}: belum remedial`)];
  // Guru: Jurnal Kelas dari jam di Jadwal yang belum diisi 7 hari terakhir (hari ini tidak dihitung: jamnya belum tentu sudah berlalu).
  let jb=0;
  if(!adm&&typeof JurnalJadwal!='undefined'){const lb=await hariLibur(),m7=new Date(hari+'T00:00:00');m7.setDate(m7.getDate()-7);
   jb=JurnalJadwal.cocokkan(JurnalJadwal.susun(jad.filter(j=>j.guruId==ME.uid),lb,JurnalJadwal.iso(m7),hari),jur).filter(t=>t.status!=='Terisi'&&t.tanggal<hari).length}
  Q('wr').innerHTML=(w.map(x=>`<p class=bahaya>${esc(x)}</p>`).join('')+(jb?`<p class=bahaya>${jb} Jurnal Kelas dari jadwal belum diisi (7 hari terakhir) &mdash; <a href="${ROOT}GURU/pembelajaran/jurnal.html">isi sekarang</a></p>`:''))||'Tidak ada peringatan.';
  const warna=getComputedStyle(document.documentElement).getPropertyValue('--nm-accent').trim()||'#2B86E8';
  const ch=(id,type,t,lb,d)=>{if(typeof Chart=='undefined'||!Q(id))return;new Chart(Q(id),{type,data:{labels:lb,datasets:[{label:t,data:d,backgroundColor:[warna,'#7DB9F7','#1F8A57','#D9534F']}]},options:{plugins:{title:{display:true,text:t}}}})};
  ch('c4','bar','Poin pelanggaran per siswa',Object.keys(poin),Object.values(poin));
  /* TAHAP 2 (berat): kehadiran, nilai, ketuntasan, grafik. presensi model lama & baru diratakan oleh ratakanPresensi (util.js). */
  const stat=async()=>{
   const [pre0,nil,jurAll]=await Promise.all([L('presensi'),L('nilai'),adm?L('jurnal'):jur]);
   const lb=await hariLibur(),pre=ratakanPresensi(pre0).filter(p=>!lb(p.tanggal));
   const h={n:pre.length,hadir:pre.filter(p=>p.status=='Hadir').length,nil,tuntas:nil.filter(n=>+n.nilai>=kk(mi,n.mapel,n.kelas)).length,jur:jurAll.length};
   gambarKartu(h);
   ch('c1','doughnut','Kehadiran',['Hadir','Izin','Sakit','Alpa'],['Hadir','Izin','Sakit','Alpa'].map(s=>pre.filter(p=>p.status==s).length));
   ch('c2','bar','Rata-rata nilai per kelas',kelas,kelas.map(k=>avg(nil.filter(n=>n.kelas==k).map(n=>n.nilai)).toFixed(1)));
   ch('c3','pie','Ketuntasan',['Tuntas','Belum'],[h.tuntas,nil.length-h.tuntas])};
  const siap=['presensi','nilai',...(adm?['jurnal']:[])].every(c=>Memo.entri(DB.kunci(c)));
  if(siap)await stat();
  else{Q('cards').insertAdjacentHTML('afterend','<div class=card id=msk style="margin-bottom:14px"><small>Kehadiran, nilai, ketuntasan, dan grafik membaca seluruh nilai dan presensi periode ini (bisa ribuan dokumen), jadi dimuat hanya bila diminta.</small> <button class=btn id=ms>Muat statistik lengkap</button></div>');
   Q('ms').onclick=async()=>{Q('ms').disabled=true;Q('ms').textContent='Memuat...';try{await stat();Q('msk').remove()}catch(e){Q('ms').disabled=false;Q('ms').textContent='Muat statistik lengkap';toast('Gagal memuat statistik: '+e.message,false)}}}
 }catch(e){toast('Gagal memuat dasbor: '+e.message,false)}}