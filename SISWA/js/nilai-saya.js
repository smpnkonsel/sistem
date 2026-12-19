/* SAGU Tahap 5 — nilai akademik siswa */
window.SAGUNilaiSiswa=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const angka=v=>v===''||v==null||isNaN(Number(v))?null:Number(v);
 const fmt=v=>v==null?'-':v.toLocaleString('id-ID',{maximumFractionDigits:2});
 const css='<style>.ns-wrap{display:grid;gap:14px}.ns-card{border:1px solid var(--nm-line);border-radius:14px;padding:14px;background:var(--nm-card)}.ns-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}.ns-head h2{margin:0}.ns-row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--nm-line)}.ns-muted{color:var(--nm-muted);font-size:13px}.ns-low{color:#D9534F;font-weight:700}.ns-ok{color:#1F8A57;font-weight:700}</style>';

 async function render(){
  if(ME.role!=='siswa')throw Error('Halaman ini khusus siswa.');
  const main=Q('main');main.innerHTML='<h1>Nilai Saya</h1><p>Memuat nilai akademik...</p>';
  try{
   const [snap,mi]=await Promise.all([
    Memo.ambilTTL(`siswa:nilai:${ME.nis}:${TA()}:${SEM()}`,45e3,async()=>{const s=await fs.collection('nilai').where('nis','==',String(ME.nis)).get();return s.docs.map(d=>({id:d.id,...d.data()}))},false,{deps:['nilai']}),
    infoMapel().catch(()=>null)
   ]);
   // Hanya tahun pelajaran dan semester aktif.
   const rows=snap.filter(x=>(!x.ta||x.ta===TA())&&(!x.sem||x.sem===SEM()))
    .sort((a,b)=>String(a.jenis||'').localeCompare(String(b.jenis||''),'id')||String(a.tp||'').localeCompare(String(b.tp||''),'id',{numeric:true}));
   const groups={};rows.forEach(x=>(groups[x.mapel||'Mata pelajaran lain']??=[]).push(x));

   const bagian=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'id')).map(mp=>{
    const items=groups[mp],list=items.map(x=>angka(x.nilai)).filter(v=>v!=null);
    const rata=list.length?list.reduce((a,b)=>a+b,0)/list.length:null;
    const kktp=mi?Number(kk(mi,items[0].mapel,items[0].kelas||ME.kelas)):null;
    const status=rata==null||!kktp?'':rata>=kktp?'<span class="ns-ok">Tuntas</span>':'<span class="ns-low">Belum tuntas</span>';
    return `<section class="ns-card"><div class="ns-head"><h2>${esc(mp)}</h2><div>Rata-rata <b>${fmt(rata)}</b> ${status}</div></div>
    ${kktp?`<p class="ns-muted">KKTP ${esc(kktp)}</p>`:''}
    ${items.map(x=>{const v=angka(x.nilai);return `<div class="ns-row"><div><b>${esc(x.tp||x.jenis||'Penilaian')}</b><div class="ns-muted">${esc(x.jenis||'-')}, ${x.sumberOnline?'penilaian online':'penilaian guru'}</div></div><b class="${kktp&&v!=null&&v<kktp?'ns-low':''}">${fmt(v)}</b></div>`}).join('')}
    </section>`;
   }).join('');

   main.innerHTML=css+`<div class="ns-wrap"><div><h1>Nilai Saya</h1><p class="ns-muted">${esc(ME.nama)}, NIS ${esc(ME.nis)}<br>Tahun Pelajaran ${esc(TA())}, Semester ${esc(SEM())}</p></div>${bagian||'<div class="ns-card">Belum ada nilai pada periode ini.</div>'}</div>`;
  }catch(e){main.innerHTML=`<h1>Nilai Saya</h1><div class="card">Gagal memuat nilai: ${esc(e.message)}</div>`}
 }
 return {render};
})();