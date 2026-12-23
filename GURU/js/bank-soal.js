/* SAKTI — GURU > BANK SOAL (gabungan)
   Tab 1 "Soal Uraian" : koleksi bank_soal (soal uraian dibuat satu per satu, tanpa kunci jawaban)
   Tab 2 "Paket DOCX"  : koleksi bank_soal_paket (tautan DOCX Google Drive, pratinjau lewat Mammoth)
   Di layar soal dikelompokkan per tingkat (VII, VIII, IX). Field "kelas" diisi salah satu rombel penugasan agar lolos pemeriksaan database; penugasan/ujian sebaiknya mencocokkan field "tingkat". */
window.GuruBankSoal = (() => {
  const $ = id => document.getElementById(id), H = v => esc(String(v ?? ''));
  const PATH_DUKUNG = '../../assets/js/soal/';   // modul bersama GURU & SISWA: storage.js, parser.js, pratinjau.js (relatif terhadap berkas ini)
  const KOLEKSI_PAKET = 'bank_soal_paket';
  const JENIS = [['SAS','SAS – Sumatif Akhir Semester'],['PTS','PTS – Penilaian Tengah Semester'],['UH','UH – Ulangan Harian'],['RM','RM – Remedial']];
  let rows=[], paket=[], paketGalat='', tab='soal', filter={pair:'',q:''}, pf='';

  /* ---------- util ---------- */
  // "VII A" -> "VII", "8B" -> "8"
  const tk=k=>{const s=String(k??'').trim(),m=s.match(/^(XII|XI|X|IX|VIII|VII|\d+)/i);return m?m[1].toUpperCase():s};
  const kunciPair=x=>`${tk(x.kelas)}|${x.mapel}`;
  const pairs=()=>{
    const unik=new Map();
    (ME.pairs||[]).forEach(p=>{const [asli,mapel]=p.split('|'),kelas=tk(asli),key=`${kelas}|${mapel}`;if(!unik.has(key))unik.set(key,{kelas,mapel,key,asli})});
    return [...unik.values()].sort((a,b)=>urutKelas(a.asli,b.asli)||a.mapel.localeCompare(b.mapel,'id'));
  };
  const pairOpts=(sel,blank)=>(blank?`<option value="">${blank}</option>`:'')+pairs().map(p=>`<option value="${H(p.key)}"${p.key===sel?' selected':''}>Kelas ${H(p.kelas)} — ${H(p.mapel)}</option>`).join('');
  const bacaPair=id=>pairs().find(p=>p.key===$(id).value);
  const waktu=x=>Number(x.diperbarui||x.dibuat||0)||0;
  const ambilIdDrive=teks=>{const t=String(teks||'').trim();if(!t)return'';let m=t.match(/\/d\/([a-zA-Z0-9_-]{10,})/);if(m)return m[1];m=t.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);if(m)return m[1];return/^[a-zA-Z0-9_-]{10,}$/.test(t)?t:''};
  const uraian=()=>rows.filter(x=>x.tipe==='uraian');

  function gaya(){
    if(document.getElementById('bs-gaya-gabungan'))return;
    const s=document.createElement('style');s.id='bs-gaya-gabungan';
    s.textContent=`.bs-wrap[hidden]{display:none}.bs-tabs{display:flex;gap:8px;flex-wrap:wrap}.bs-tabs button{flex:0 1 auto}
.bs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.bs-field{display:flex;flex-direction:column;gap:6px;min-width:0}.bs-field.full{grid-column:1/-1}
.bs-field select,.bs-field input:not([type=checkbox]),.bs-field textarea{width:100%;box-sizing:border-box}
.bs-field textarea{resize:vertical}
.bs-meta{display:flex;gap:12px;flex-wrap:wrap;margin:4px 0}.bs-stats{display:flex;gap:24px;flex-wrap:wrap}
.bs-nomor{margin:8px 0 0;padding-left:24px}.bs-nomor li{padding:12px 0;border-top:1px solid rgba(127,127,127,.25)}
.bs-cek{justify-content:flex-end}
@media (max-width:600px){.bs-grid{grid-template-columns:1fr}}
.bs-modal{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px}
.bs-box{background:var(--card,#fff);color:inherit;width:min(820px,100%);max-height:88vh;display:flex;flex-direction:column;border-radius:16px;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.bs-box .isi{margin-top:12px;overflow:auto;flex:1;min-height:0}`;
    document.head.appendChild(s);
  }

  /* ---------- kerangka halaman ---------- */
  function shell(){ $('main').innerHTML=`<div class="bs-wrap">
    <div><h1>Bank Soal</h1><p class="bs-muted">Kelola soal berdasarkan mata pelajaran dan tingkat kelas.</p></div>
    <div class="bs-tabs"><button class="btn2" type="button" data-tab="soal">Soal Uraian</button><button class="btn2" type="button" data-tab="paket">Paket DOCX (Google Drive)</button></div>

    <div class="bs-wrap" id="bs-panel-soal">
      <div class="bs-stats"><div class="bs-stat"><b id="bs-total">0</b> <small>Total soal uraian</small></div><div class="bs-stat"><b id="bs-aktif">0</b> <small>Soal aktif</small></div></div>
      <div class="card bs-toolbar"><select id="bs-filter-pair"></select><input id="bs-search" placeholder="Cari soal..."><span style="flex:1"></span><button class="btn" id="bs-add">+ Buat Soal Uraian</button></div>
      <div class="card" id="bs-editor-wrap" hidden></div><div class="bs-wrap" id="bs-list"><div class="bs-empty card">Memuat bank soal...</div></div>
    </div>

    <div class="bs-wrap" id="bs-panel-paket" hidden>
      <div class="card bs-toolbar"><select id="bp-filter-pair"></select><span style="flex:1"></span><button class="btn" id="bp-add">+ Tambah Paket DOCX</button></div>
      <div class="card" id="bp-editor-wrap" hidden></div><div class="bs-wrap" id="bp-list"><div class="bs-empty card">Memuat paket soal...</div></div>
    </div></div>`;
  }
  function setTab(t){
    tab=t;$('bs-panel-soal').hidden=t!=='soal';$('bs-panel-paket').hidden=t!=='paket';
    document.querySelectorAll('[data-tab]').forEach(b=>{b.className=b.dataset.tab===t?'btn':'btn2'});
  }

  /* ---------- data ---------- */
  /* paksa=true hanya bila dipanggil eksplisit; DB.add/update/remove sudah memperbarui cache lokal, jadi tidak perlu baca ulang tiap buka halaman atau tiap simpan. */
  async function load(paksa=false){
    paketGalat='';
    [rows,paket]=await Promise.all([
      DB.list('bank_soal',{paksa}),
      DB.list(KOLEKSI_PAKET,{paksa}).catch(err=>{console.error(err);paketGalat=err.message||String(err);return []})]);
    $('bs-filter-pair').innerHTML=pairOpts(filter.pair,'Semua kelas/mapel saya');
    $('bp-filter-pair').innerHTML=pairOpts(pf,'Semua kelas/mapel saya');
    draw();drawPaket();
  }

  /* ---------- TAB 1: SOAL URAIAN ---------- */
function draw(){
  const semua=uraian();
  $('bs-total').textContent=semua.length;$('bs-aktif').textContent=semua.filter(x=>x.aktif!==false).length;
  const q=filter.q.toLowerCase(),list=semua.filter(x=>(!filter.pair||kunciPair(x)===filter.pair)&&(!q||[x.pertanyaan,x.mapel,x.kelas].join(' ').toLowerCase().includes(q)));
  const urut=x=>Number(x.dibuat||x.diperbarui||0)||0,grup=new Map();
  [...list].sort((a,b)=>urut(a)-urut(b)).forEach(x=>{const k=kunciPair(x);if(!grup.has(k))grup.set(k,[]);grup.get(k).push(x)});
  $('bs-list').innerHTML=list.length?[...grup.entries()].map(([k,g])=>`<section class="card">
    <div class="bs-toolbar" style="justify-content:space-between"><div><h3 style="margin:0">Kelas ${H(tk(g[0].kelas))} · ${H(g[0].mapel)}</h3><div class="bs-meta">${g.length} soal uraian</div></div><button class="btn2" data-edit-grup="${H(k)}">Ubah Semua Soal</button></div>
    <ol class="bs-nomor">${g.map(x=>`<li><div style="white-space:pre-wrap">${H(x.pertanyaan)}</div><div class="bs-meta"><span>${Number(x.bobot)||1} poin</span><span>${x.aktif===false?'Nonaktif':'Aktif'}</span></div></li>`).join('')}</ol></section>`).join('')
    :`<div class="bs-empty card">${semua.length?'Tidak ada soal yang sesuai filter.':'Belum ada soal uraian. Klik “Buat Soal Uraian” untuk memulai.'}</div>`;
}
function form(key=null){
  const P=pairs();if(!P.length)return toast('Belum ada penugasan kelas dan mapel.',false);
  const edit=!!key,urut=x=>Number(x.dibuat||x.diperbarui||0)||0;
  const lama=edit?uraian().filter(x=>kunciPair(x)===key).sort((a,b)=>urut(a)-urut(b)):[];
  if(edit&&!lama.length)return toast('Soal tidak ditemukan.',false);
  const pair=edit?key:(filter.pair||P[0].key),dihapus=[];
  $('bs-editor-wrap').hidden=false;
  $('bs-editor-wrap').innerHTML=`<div class="bs-toolbar" style="justify-content:space-between"><h2 style="margin:0">${edit?'Ubah Semua Soal':'Buat Soal Uraian'}</h2><button class="btn2" type="button" id="bs-close">Tutup</button></div>
  <form id="bs-form"><div class="bs-grid" style="margin-top:14px">
    <div class="bs-field full"><label for="bs-pair">Kelas dan Mata Pelajaran *</label><select id="bs-pair" required ${edit?'disabled':''}>${pairOpts(pair)}</select></div></div>
    <div id="bs-daftar"></div>
    <div class="bs-actions"><button class="btn2" type="button" id="bs-tambah">+ Tambah soal lagi</button></div>
    <div class="bs-actions"><button class="btn" id="bs-save" type="submit">${edit?'Simpan Perubahan':'Simpan Semua Soal'}</button><button class="btn2" id="bs-cancel" type="button">Batal</button></div></form>`;
  const daftar=$('bs-daftar');
  const nomori=()=>{const items=daftar.querySelectorAll('.bs-item');items.forEach((el,i)=>{el.querySelector('.bs-no').textContent=`Soal ${i+1}`;el.querySelector('.bs-buang').hidden=items.length<2})};
  const tambah=(x={})=>{
    const el=document.createElement('div');el.className='bs-item bs-grid';el.style.marginTop='18px';
    if(x.id)el.dataset.id=x.id;
    el.innerHTML=`<label class="bs-field full"><span><span class="bs-no"></span> *</span><textarea class="bs-teks" rows="4" maxlength="8000" placeholder="Tuliskan soal uraian...">${H(x.pertanyaan||'')}</textarea></label>
    <label class="bs-field"><span>Bobot / poin *</span><input class="bs-bobot" type="number" min="1" max="100" step="1" value="${H(x.bobot??1)}" required></label>
    <div class="bs-field bs-cek"><label><input class="bs-aktif" type="checkbox" ${x.aktif===false?'':'checked'}> Soal aktif</label><button class="btn2 bs-btn-danger bs-buang" type="button">Hapus soal ini</button></div>`;
    daftar.appendChild(el);nomori();return el;
  };
  if(edit)lama.forEach(tambah);else tambah();
  daftar.onclick=e=>{const h=e.target.closest('.bs-buang');if(!h)return;const el=h.closest('.bs-item');if(el.dataset.id)dihapus.push(el.dataset.id);el.remove();nomori()};
  $('bs-tambah').onclick=()=>tambah().querySelector('textarea').focus();
  const close=()=>{$('bs-editor-wrap').hidden=true};$('bs-close').onclick=$('bs-cancel').onclick=close;
  $('bs-form').onsubmit=async e=>{e.preventDefault();
    const p=pairs().find(z=>z.key===pair);if(!p)return toast('Pilih kelas dan mapel.',false);
    const isi=[...daftar.querySelectorAll('.bs-item')].map(el=>({id:el.dataset.id||'',teks:el.querySelector('.bs-teks').value.trim(),bobot:Number(el.querySelector('.bs-bobot').value),aktif:el.querySelector('.bs-aktif').checked}));
    const kosong=isi.findIndex(x=>!x.teks);if(kosong>=0)return toast(`Soal ${kosong+1} masih kosong. Isi atau hapus dulu.`,false);
    if(isi.some(x=>!Number.isInteger(x.bobot)||x.bobot<1||x.bobot>100))return toast('Bobot harus 1 sampai 100.',false);
    if(!isi.length&&!dihapus.length)return toast('Belum ada soal.',false);
    const button=$('bs-save'),label=button.textContent;button.disabled=true;button.textContent='Menyimpan...';
    try{
      for(const x of isi){
        const asal=x.id?lama.find(z=>z.id===x.id):null;
        const d={kelas:asal?.kelas||p.asli,mapel:p.mapel,tingkat:tingkat(asal?.kelas||p.asli),semester:SEM(),materiId:'',babNama:'',subNama:'',tpId:'',tpKode:'',tujuan:'',tipe:'uraian',pertanyaan:x.teks,opsi:[],kunci:'',bobot:x.bobot,pembahasan:'',aktif:x.aktif,diperbarui:Date.now()};
        if(x.id)await DB.update('bank_soal',x.id,d);else await DB.add('bank_soal',d);
      }
      for(const id of dihapus)await DB.remove('bank_soal',id);
      toast(edit?'Perubahan disimpan.':`${isi.length} soal disimpan.`);close();await load();
    }catch(err){
      console.error(err);toast('Sebagian gagal disimpan: '+err.message,false);close();await load(true);
    }};
}

  /* ---------- TAB 2: PAKET DOCX (GOOGLE DRIVE) ---------- */
  function drawPaket(){
    const box=$('bp-list');
    if(paketGalat){box.innerHTML=`<div class="card"><h3>Gagal memuat paket soal</h3><p class="bs-muted">${H(paketGalat)}</p></div>`;return}
    const list=paket.filter(x=>!pf||kunciPair(x)===pf).sort((a,b)=>waktu(b)-waktu(a));
    box.innerHTML=list.length?list.map(x=>`<article class="bs-question"><div class="bs-meta"><span class="bs-pill">${H(x.jenis||'Paket')}</span><span>Kelas ${H(tk(x.kelas))} · ${H(x.mapel)}</span><span>Google Drive</span></div><h3>${H(x.nama||`${x.jenis||''} ${x.mapel||''}`.trim()||'Paket Tanpa Nama')}</h3><div class="bs-actions"><button class="btn2" data-lihat="${H(x.id)}">Lihat soal</button><button class="btn2 bs-btn-danger" data-hapus-paket="${H(x.id)}">Hapus</button></div></article>`).join('')
      :`<div class="bs-empty card">${paket.length?'Tidak ada paket yang sesuai filter.':'Belum ada paket soal. Klik “Tambah Paket DOCX” untuk memulai.'}</div>`;
  }
  function formPaket(){
    const P=pairs();if(!P.length)return toast('Belum ada penugasan kelas dan mapel.',false);
    const w=$('bp-editor-wrap');w.hidden=false;
    w.innerHTML=`<div class="bs-toolbar" style="justify-content:space-between"><h2 style="margin:0">Tambah Paket DOCX</h2><button class="btn2" type="button" id="bp-close">Tutup</button></div>
    <form id="bp-form"><p class="bs-muted">Soal diambil dari dokumen DOCX di Google Drive (akses: siapa saja yang memiliki link). Tulis soal memakai templat Word, lengkap dengan baris <b>Kunci: X</b> di bawah tiap soal.</p>
    <div class="bs-grid" style="margin-top:14px">
      <div class="bs-field"><label for="bp-pair">Kelas dan Mata Pelajaran *</label><select id="bp-pair" required>${pairOpts(pf||P[0].key)}</select></div>
      <div class="bs-field"><label for="bp-jenis">Jenis ujian *</label><select id="bp-jenis">${JENIS.map(([k,t])=>`<option value="${H(k)}">${H(t)}</option>`).join('')}</select></div>
      <div class="bs-field full"><label for="bp-link">Link atau ID Google Drive *</label><input id="bp-link" autocomplete="off" placeholder="https://drive.google.com/file/d/ID/view" required></div>
      <div class="bs-field full"><label for="bp-nama">Nama paket (opsional)</label><input id="bp-nama" maxlength="120" placeholder="Kosongkan untuk memakai jenis + mapel"></div>
    </div><p id="bp-err" class="bs-note" style="display:none;color:#c0392b"></p>
    <div class="bs-actions"><button class="btn" id="bp-save" type="submit">Simpan Paket</button><button class="btn2" id="bp-cancel" type="button">Batal</button></div></form>`;
    const close=()=>{w.hidden=true};$('bp-close').onclick=$('bp-cancel').onclick=close;
    $('bp-form').onsubmit=async e=>{e.preventDefault();
      const err=t=>{const el=$('bp-err');el.textContent=t;el.style.display=t?'block':'none'};err('');
      const p=bacaPair('bp-pair'),jenis=$('bp-jenis').value,file=ambilIdDrive($('bp-link').value),nama=$('bp-nama').value.trim();
      if(!p)return err('Pilih kelas dan mapel.');if(!file)return err('Link atau ID Google Drive tidak valid.');
      const d={kelas:p.asli,mapel:p.mapel,tingkat:tingkat(p.asli),semester:SEM(),jenis,nama:nama||`${jenis} ${p.mapel}`,sumber:'drive',file,diperbarui:Date.now()};
      const b=$('bp-save');b.disabled=true;b.textContent='Menyimpan...';
      try{await DB.add(KOLEKSI_PAKET,d);toast('Paket soal disimpan.');close();await load()}
      catch(ex){b.disabled=false;b.textContent='Simpan Paket';console.error(ex);err('Gagal menyimpan paket: '+(ex.message||ex.code||'Kesalahan database'))}};
  }
  function tutupModal(){const m=$('bsModal');if(m)m.remove();document.body.style.overflow=''}
  function bukaModal(judul){
    tutupModal();const m=document.createElement('div');m.id='bsModal';m.className='bs-modal';
    m.innerHTML=`<div class="bs-box" role="dialog" aria-modal="true"><div class="bs-toolbar" style="justify-content:space-between;flex-wrap:nowrap"><b style="min-width:0;overflow-wrap:anywhere">${H(judul)}</b><button class="btn2" id="bsTutup" style="flex:none" aria-label="Tutup">✕</button></div><div class="isi" id="bsIsi"></div></div>`;
    document.body.appendChild(m);document.body.style.overflow='hidden';
    m.addEventListener('click',e=>{if(e.target===m)tutupModal()});$('bsTutup').onclick=tutupModal;return $('bsIsi');
  }
  function muatMammoth(){
    if(typeof mammoth!=='undefined')return Promise.resolve();
    return new Promise((ok,gagal)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';s.onload=ok;s.onerror=()=>gagal(new Error('Library Mammoth gagal dimuat.'));document.head.appendChild(s)});
  }
  async function lihat(id){
    const p=paket.find(x=>x.id===id),box=bukaModal(p?`${p.jenis?p.jenis+' ':''}${p.nama||'Paket soal'}`:'Paket soal');box.textContent='Memuat soal...';
    try{
      if(!p)throw new Error('Paket soal tidak ditemukan.');
      let storage,parser,pratinjau;
      try{[storage,parser,pratinjau]=await Promise.all([import(PATH_DUKUNG+'storage.js'),import(PATH_DUKUNG+'parser.js'),import(PATH_DUKUNG+'pratinjau.js')])}
      catch{throw new Error('Berkas storage.js, parser.js, dan pratinjau.js belum ada di folder js/. Salin dari proyek KW Learning.')}
      await muatMammoth();
      const buffer=await storage.ambilDokumen(p),hasil=await mammoth.convertToHtml({arrayBuffer:buffer}),qs=parser.parseSoalBaru(hasil.value);
      if(!qs.length)throw new Error('Tidak ada soal yang terbaca. Periksa format DOCX.');
      box.innerHTML=pratinjau.htmlSoal(qs);box.scrollTop=0;
    }catch(e){console.error(e);box.innerHTML=`<p style="color:#c0392b">${H(e.message||'Gagal membaca dokumen.')}</p>`}
  }
  async function hapusPaket(id){
    const p=paket.find(x=>x.id===id);if(!p||!(await SAKTIUI.confirm(`Hapus paket "${p.nama||'ini'}" secara permanen?`,{judul:'Hapus paket soal',bahaya:true,ok:'Ya, hapus'})))return;
    try{await DB.remove(KOLEKSI_PAKET,p.id);toast('Paket soal dihapus.');await load()}catch(err){toast('Gagal menghapus: '+err.message,false)}
  }

  /* ---------- render ---------- */
  async function render(){
    if(ME.role!=='guru')throw Error('Bank soal hanya tersedia untuk guru.');
    if(!ME.pairs?.length){$('main').innerHTML='<div class="card"><h2>Belum ada penugasan mengajar</h2><p>Hubungi Admin untuk mengatur kelas dan mata pelajaran.</p></div>';return}
    gaya();shell();setTab(tab);
    document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
    // tab soal uraian
    $('bs-add').onclick=()=>form();
    $('bs-filter-pair').onchange=e=>{filter.pair=e.target.value;draw()};
    $('bs-search').oninput=e=>{filter.q=e.target.value;draw()};
$('bs-list').onclick=e=>{
  const g=e.target.closest('[data-edit-grup]');
  if(g){form(g.dataset.editGrup);$('bs-editor-wrap').scrollIntoView({behavior:'smooth'})}
};// tab paket DOCX
    $('bp-add').onclick=formPaket;
    $('bp-filter-pair').onchange=e=>{pf=e.target.value;drawPaket()};
    $('bp-list').onclick=e=>{
      const v=e.target.closest('[data-lihat]');if(v)return lihat(v.dataset.lihat);
      const h=e.target.closest('[data-hapus-paket]');if(h)return hapusPaket(h.dataset.hapusPaket)};
    await load();
  }
  return {render};
})();