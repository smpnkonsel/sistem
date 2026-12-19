HAL.dashboard=async(me,el)=>{
 const r=rataMapel(await milikSaya('nilai',me));
 el.innerHTML=kartu(`<h2>${aman(me.nama)}</h2><p>Kelas ${aman(me.kelas||'-')}</p>`)
 +kartu(r.length?`Rata-rata nilai: <b>${Math.round(r.reduce((a,x)=>a+x.rata,0)/r.length)}</b>, ${r.filter(x=>x.rata<KKM).length} mapel perlu ditingkatkan.`:'Belum ada nilai.');
};
HAL['profil/profil']=async(me,el)=>{
 el.innerHTML=tabel(['Data','Isi'],[['Nama',me.nama],['NIS',me.nis],['Kelas',me.kelas],['Email',me.email]]);
};
