/* =====================================================
   PESAN KE ORANG TUA (bersama: admin > Komunikasi > Notifikasi, guru > Komunikasi > Notifikasi)
   Disimpan di sagu_pesan, satu dokumen per siswa (nis). Orang tua membacanya di Jadwal & Informasi / Beranda.
===================================================== */
const linkWA=(hp,t)=>'https://wa.me/'+String(hp||'').replace(/\D/g,'').replace(/^0/,'62')+'?text='+encodeURIComponent(t||'');
// opsi: {siswa:[...], dari:'Kepala Sekolah'|nama guru, peran:'admin'|'guru', labelSemua, onSent}
function kirimPesanUI(o){
 const S=o.siswa,kls=[...new Set(S.map(s=>s.kelas))].sort(urutKelas);
 const m=bukaModal(`<div class="bt-head"><h3>Kirim notifikasi ke orang tua</h3><button class="btn2" id="px">Tutup</button></div>
  <form class="fm" id="pf" style="max-width:none">
   <label>Pengirim<input value="${esc(o.dari)}" readonly></label>
   <label>Isi pesan<textarea name="pesan" rows="4" required maxlength="800" placeholder="Tulis pesan untuk orang tua..."></textarea></label>
   <div><b>Tujuan</b><div class="alat tj-grup" style="margin:6px 0"><label class="ck"><input type="radio" name="tj" value="kelas" checked>Per kelas</label><label class="ck"><input type="radio" name="tj" value="siswa">Siswa tertentu</label><label class="ck"><input type="radio" name="tj" value="semua">${esc(o.labelSemua||'Semua orang tua')} (${S.length})</label></div>
    <div id="tk" class="daftar-centang">${kls.map(k=>`<label class="ck"><input type="checkbox" value="${esc(k)}">${esc(k)} <small>(${S.filter(s=>s.kelas==k).length})</small></label>`).join('')||'Belum ada kelas.'}</div>
    <div id="ts" hidden><div class="alat"><input id="pq" placeholder="Cari nama atau NIS..."></div><div class="daftar-centang" id="tl"></div></div></div>
   <div class="alat"><button class="btn">Kirim</button></div></form>`,760);
 const pil=new Set(),f=m.querySelector('#pf'),tk=m.querySelector('#tk'),ts=m.querySelector('#ts');
 m.querySelector('#px').onclick=tutupModal;
 const gam=()=>{const q=m.querySelector('#pq').value.toLowerCase();m.querySelector('#tl').innerHTML=S.filter(s=>!q||(s.nama+' '+s.nis).toLowerCase().includes(q)).slice(0,60).map(s=>`<label class="ck"><input type="checkbox" value="${esc(s.nis)}"${pil.has(String(s.nis))?' checked':''}>${esc(s.nama)} <small>(${esc(s.kelas)})</small></label>`).join('')||'Tidak ada hasil.'};
 m.querySelector('#pq').oninput=gam;gam();
 m.querySelector('#tl').onchange=e=>{e.target.checked?pil.add(e.target.value):pil.delete(e.target.value)};
 f.querySelectorAll('[name=tj]').forEach(r=>r.onchange=()=>{const v=f.querySelector('[name=tj]:checked').value;tk.hidden=v!='kelas';ts.hidden=v!='siswa'});
 f.onsubmit=async e=>{e.preventDefault();const v=f.querySelector('[name=tj]:checked').value,teks=f.querySelector('[name=pesan]').value.trim();let T=[];
  if(v=='semua')T=S;else if(v=='kelas'){const ks=[...tk.querySelectorAll('input:checked')].map(c=>c.value);T=S.filter(s=>ks.includes(s.kelas))}else T=S.filter(s=>pil.has(String(s.nis)));
  if(!T.length)return toast('Pilih tujuan pesan terlebih dahulu.',false);if(!teks)return;
  if(T.length>20&&!(await SAKTIUI.confirm(`Kirim pesan ke ${T.length} orang tua?`)))return;
  const bt=f.querySelector('.btn');bt.disabled=true;
  try{for(let i=0;i<T.length;i+=400){const b=fs.batch();
    T.slice(i,i+400).forEach(s=>b.set(fs.collection('pesan').doc(),{nis:String(s.nis),nama:s.nama,kelas:s.kelas,hp:s.hp||'',pesan:teks,tanggal:hariIni(),dari:o.dari,peran:o.peran,guruId:ME.uid,guru:ME.nama,ta:TA(),sem:SEM(),dibuat:Date.now()}));
    await b.commit()}
   tutupModal();toast(`Notifikasi terkirim ke ${T.length} orang tua`);if(o.onSent)o.onSent()}
  catch(x){bt.disabled=false;toast('Gagal mengirim: '+x.message,false)}}}