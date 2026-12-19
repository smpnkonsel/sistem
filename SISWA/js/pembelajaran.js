HAL['pembelajaran/materi']=async(me,el)=>{
 const m=await ambil(fs.collection('materi'));
 el.innerHTML=tabel(['Mapel','Tingkat','Materi','Submateri'],m.map(x=>[x.mapel,x.tingkat||x.kelas,x.judul||x.materi||x.nama,[].concat(x.submateri||x.sub||[]).join(', ')]),'Belum ada materi.')
 +kartu('<a href="pertemuan.html">Lihat pertemuan berikutnya</a>');
};
HAL['pembelajaran/pertemuan']=async(me,el)=>{
 const hari=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],kini=new Date().getDay();
 const jarak=h=>(hari.indexOf(h)-kini+7)%7||7;
 const j=await ambil(fs.collection('jadwal').where('kelas','==',me.kelas));
 j.sort((a,b)=>jarak(a.hari)-jarak(b.hari)||String(a.jam).localeCompare(String(b.jam),'id',{numeric:true}));
 el.innerHTML=tabel(['Hari','Jam','Mapel'],j.map(x=>[x.hari,x.jam,x.mapel]),'Belum ada jadwal untuk kelas Anda.');
};
