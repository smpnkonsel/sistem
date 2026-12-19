const rataSaya=async me=>rataMapel(await milikSaya('nilai',me));
HAL['perkembangan/dashboard']=async(me,el)=>{
 const r=await rataSaya(me);
 el.innerHTML=(r.map(x=>kartu(`${aman(x.mapel)}: <b>${x.rata}</b><div class="bar" style="width:${Math.max(0,Math.min(100,x.rata))}%"></div>`)).join('')||kartu('Belum ada nilai.'))
 +kartu('<a href="kekurangan.html">Perlu ditingkatkan</a> | <a href="rekomendasi.html">Rekomendasi</a> | <a href="remedial.html">Remedial</a>');
};
HAL['perkembangan/kekurangan']=async(me,el)=>{
 const r=(await rataSaya(me)).filter(x=>x.rata<KKM);
 el.innerHTML=tabel(['Mapel','Rata-rata'],r.map(x=>[x.mapel,x.rata]),'Tidak ada mapel di bawah batas tuntas.');
};
HAL['perkembangan/rekomendasi']=async(me,el)=>{
 const r=(await rataSaya(me)).filter(x=>x.rata<KKM);
 el.innerHTML=r.map(x=>kartu(`<b>${aman(x.mapel)}</b><p>Pelajari lagi materinya, kerjakan latihan, lalu tanyakan bagian yang sulit kepada guru.</p>`)).join('')||kartu('Pertahankan belajar Anda.');
};
HAL['perkembangan/remedial']=async(me,el)=>{
 const r=await milikSaya('remedial',me);
 el.innerHTML=tabel(['Mapel','Status'],r.map(x=>[x.mapel,x.status||'Belum']),'Tidak ada remedial.');
};
