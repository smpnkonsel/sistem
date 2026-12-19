HAL['nilai/nilai-saya']=async(me,el)=>{
 const n=await milikSaya('nilai',me);
 el.innerHTML=tabel(['Mapel','Keterangan','Semester','Nilai'],n.map(x=>[x.mapel,x.jenis||x.judul||'-',[x.ta,x.sem].filter(Boolean).join(' '),x.nilai]),'Belum ada nilai.');
};
