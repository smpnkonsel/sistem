/* SISWA > Kegiatan Sekolah & Kehadiran. Hanya membaca, sesuai firestore.rules.
   Kunci baca: jadwal & rencana per kelas, presensi per NIS; tanpa listener realtime. */
(()=>{
const urut=(a,f)=>[...a].sort((x,y)=>String(x[f]||'').localeCompare(String(y[f]||''),'id',{numeric:true}));
const baca=async q=>(await q.get()).docs.map(d=>({id:d.id,...d.data()}));
const tabel=(h,r,kosong)=>r.length?`<div style="overflow-x:auto"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(b=>`<tr>${b.map(c=>`<td>${esc(c??'-')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<p>${kosong}</p>`;
async function halaman(judul,muat){
 const m=document.getElementById('main'),tulis=isi=>{const el=m.querySelector('[data-hal="'+judul+'"]');if(el)el.innerHTML=isi};
 m.innerHTML=`<h1>${judul}</h1><div class="card" data-hal="${judul}">Memuat…</div>`;
 try{tulis(await muat())}catch(e){console.warn(judul,e);tulis('<p>Data gagal dimuat. Periksa koneksi lalu buka ulang halaman ini.</p>')}}
async function kelasku(){const p=await getDok('siswa',String(ME.nis),{strict:true});return String((p&&p.kelas)||ME.kelas||'')}
const HARI=['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
window.SiswaSekolah={
 jadwal:()=>halaman('Jadwal Pelajaran',async()=>{
  const k=await kelasku();if(!k)return'<p>Kelasmu belum ditentukan. Hubungi admin sekolah.</p>';
  const r=(await baca(fs.collection('jadwal').where('kelas','==',k))).filter(x=>jadwalBerlaku(x)&&(!x.ta||x.ta==AKTIF.ta));
  r.sort((a,b)=>HARI.indexOf(a.hari)-HARI.indexOf(b.hari)||String(a.jam).localeCompare(String(b.jam),'id',{numeric:true}));
  return `<h3>Kelas ${esc(k)}</h3>`+tabel(['Hari','Jam','Mata pelajaran','Guru'],r.map(j=>[j.hari,j.jam,j.mapel,j.guru]),'Jadwal belum tersedia.')}),
 kalender:()=>halaman('Kalender Akademik',async()=>{
  const r=urut(await DB.list('kalender'),'tanggal');
  return tabel(['Tanggal','Jenis','Keterangan'],r.map(k=>[tglID(k.tanggal,1)+(k.sampai&&k.sampai!=k.tanggal?' s.d. '+tglID(k.sampai,1):''),k.jenis,k.ket]),'Belum ada agenda.')}),
 pengumuman:()=>halaman('Pengumuman Sekolah',async()=>{
  const r=await baca(fs.collection('pengumuman').orderBy('tanggal','desc').limit(5));
  return r.map(p=>`<article><h3>${esc(p.judul)}</h3><small>${esc(tglID(p.tanggal,1))}</small><p style="white-space:pre-wrap">${esc(p.isi)}</p></article>`).join('')||'<p>Belum ada pengumuman.</p>'}),
 kehadiran:()=>halaman('Kehadiran Saya',async()=>{
  const nis=String(ME.nis),ambil=k=>baca(fs.collection(k).where('nis','==',nis));
  const [lb,ringkas,lama]=await Promise.all([hariLibur(),ambil('presensi_siswa'),ambil('presensi')]);
  const baru=ringkas.flatMap(d=>Object.values(d.data||{}).map(x=>({...x,kelas:x.kelas||d.kelas})));
  const kunci=p=>`${p.tanggal}|${p.kelas}|${p.mapel}|${+p.pertemuan||1}`,ada=new Set(baru.map(kunci));
  const r=[...baru,...lama.filter(p=>!ada.has(kunci(p)))].filter(p=>!lb(p.tanggal)).sort((a,b)=>String(b.tanggal||'').localeCompare(String(a.tanggal||'')));
  const n={};r.forEach(p=>n[p.status]=(n[p.status]||0)+1);
  return `<h3>Rekap</h3>`+tabel(['Status','Jumlah'],Object.entries(n),'Belum ada data presensi.')+(r.length?`<h3>Riwayat</h3>`+tabel(['Tanggal','Mata pelajaran','Pertemuan','Status'],r.map(p=>[tglID(p.tanggal,1),p.mapel,p.pertemuan,p.status]),''):'')})
};})();
