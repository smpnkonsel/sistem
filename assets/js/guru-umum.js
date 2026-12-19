/* GuruUmum — satu aturan normalisasi, pencocokan, dan penyimpanan data guru.
   Koleksi memakai nama penuh sagu_guru/sagu_users melalui Firebase compat.
   Field data guru: nama, nip, hp, jabatan, mapel (+ akun: username, email, sandi, aktif). */
(function(global){
 'use strict';
 const DOMAIN='@smp.belajar.id';
 const db=()=>firebase.firestore();
 const rapikan=v=>String(v??'').replace(/\s+/g,' ').trim();
 const tanpaGelar=n=>rapikan(n).split(',')[0];
 const bersih=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 const normHpCadangan=v=>{
  let s=rapikan(v).replace(/^'/,'').replace(/[\s\-().]/g,'');
  if(s.startsWith('+62'))s='0'+s.slice(3);else if(s.startsWith('62'))s='0'+s.slice(2);else if(/^8\d+$/.test(s))s='0'+s;
  return s;
 };
 function olah(m={}){
  const nama=rapikan(m.nama),nip=rapikan(m.nip).replace(/^'/,'').replace(/\s/g,''),hp=(global.ImpUmum&&typeof ImpUmum.normHp==='function'?ImpUmum.normHp(m.hp):normHpCadangan(m.hp));
  const jabatan=rapikan(m.jabatan),mapel=rapikan(m.mapel);
  if(nama.length<2)return{galat:'Nama guru minimal 2 karakter.'};
  if(nip&&!/^\d{8,20}$/.test(nip))return{galat:'NIP harus berupa 8–20 digit angka.'};
  if(nip.length>15&&/^0+$/.test(nip.slice(15)))return{galat:'NIP terdeteksi rusak akibat Excel mengubah angka panjang menjadi notasi ilmiah. Impor ulang dari kolom teks.'};
  if(hp&&!/^0\d{8,14}$/.test(hp))return{galat:'No. HP tidak valid ('+hp+').'};
  if(jabatan.length>60)return{galat:'Jabatan maksimal 60 karakter.'};
  if(mapel.length>200)return{galat:'Mata pelajaran maksimal 200 karakter.'};
  return{nama,...(nip?{nip}:{}),...(hp?{hp}:{}),...(jabatan?{jabatan}:{}),...(mapel?{mapel}:{})};
 }
 const idDari=nip=>String(nip||'').replace(/[\/\s.#$\[\]]/g,'');
 function kredensial(nama,akhiran=''){
  const dasar=bersih(tanpaGelar(nama));if(!dasar)throw Error('Nama guru kosong.');
  const username=dasar+String(akhiran||'');
  let sandi=bersih(tanpaGelar(nama).split(/\s+/)[0])+(Math.floor(Math.random()*90)+10);
  while(sandi.length<6)sandi+=Math.floor(Math.random()*10);
  return{username,email:username+DOMAIN,sandi};
 }
 function buatAkun(nama,dipakai){
  const dasar=bersih(tanpaGelar(nama));let u=dasar,n=2;
  while(dipakai.has(u))u=dasar+n++;
  dipakai.add(u);return kredensial(nama,u===dasar?'':u.slice(dasar.length));
 }
 async function muatIndeks(){
  const snap=await db().collection('sagu_guru').get(),perNip=new Map(),perId=new Map(),perNama=new Map(),dipakai=new Set();
  snap.docs.forEach(doc=>{
   const d=doc.data()||{},item={ref:doc.ref,id:doc.id,d};
   perId.set(doc.id,item);
   if(d.nip)perNip.set(String(d.nip).replace(/\s/g,''),item);
   const kn=bersih(tanpaGelar(d.nama));if(kn){if(!perNama.has(kn))perNama.set(kn,[]);perNama.get(kn).push(item);}
   if(d.username)dipakai.add(String(d.username).toLowerCase());
   if(d.email)dipakai.add(String(d.email).split('@')[0].toLowerCase());
  });
  return{perNip,perId,perNama,dipakai};
 }
 function cari(ix,nama,nip){
  const n=String(nip||'').replace(/\s/g,''),kn=bersih(tanpaGelar(nama));
  if(n&&ix.perNip.has(n))return{item:ix.perNip.get(n),nipBerganti:false};
  if(n&&ix.perId.has(idDari(n)))return{item:ix.perId.get(idDari(n)),nipBerganti:false};
  const namaList=ix.perNama.get(kn)||[];
  const tanpa=namaList.filter(x=>!x.d.nip);
  if(tanpa.length===1)return{item:tanpa[0],nipBerganti:false};
  if(n&&namaList.length===1)return{item:namaList[0],nipBerganti:true};
  if(!n&&namaList.length===1)return{item:namaList[0],nipBerganti:false};
  if(!n&&namaList.length>1)return{item:null,nipBerganti:false,ambigu:true};
  return{item:null,nipBerganti:false};
 }
 function antrian(){const q=new Map();return{
  masuk(ref,data,extra={}){if(extra.hapus)q.delete(extra.hapus.path);const p=ref.path,old=q.get(p)||{};q.set(p,{ref,data:{...(old.data||{}),...data},hapus:old.hapus||extra.hapus,uid:old.uid||extra.uid});},
  daftar(){return [...q.values()];},get size(){return q.size;}
 };}
 function terapkan(ix,mentah){
  const v=olah(mentah);if(v.galat)return{status:'galat',galat:v.galat};
  const hasil=cari(ix,v.nama,v.nip),ada=hasil.item;
  if(hasil.ambigu)return{status:'galat',galat:'Ada lebih dari satu guru dengan nama tersebut. Isi NIP agar data yang benar dapat dicocokkan.'};
  if(!ada){
   const akun=buatAkun(v.nama,ix.dipakai),ref=v.nip?db().collection('sagu_guru').doc(idDari(v.nip)):db().collection('sagu_guru').doc();
   const data={nama:v.nama,...(v.nip?{nip:v.nip}:{}),...(v.hp?{hp:v.hp}:{}),...(v.jabatan?{jabatan:v.jabatan}:{}),...(v.mapel?{mapel:v.mapel}:{}),...akun,aktif:false};
   const item={ref,id:ref.id,d:data};if(v.nip)ix.perNip.set(v.nip,item);ix.perId.set(ref.id,item);
   const kn=bersih(tanpaGelar(v.nama));if(!ix.perNama.has(kn))ix.perNama.set(kn,[]);ix.perNama.get(kn).push(item);
   return{status:'baru',tulis:{ref,data}};
  }
  const lama=ada.d,refLama=ada.ref,idLama=ada.id,isi={nama:v.nama,...(v.nip?{nip:v.nip}:{}),...(v.hp?{hp:v.hp}:{}),...(v.jabatan?{jabatan:v.jabatan}:{}),...(v.mapel?{mapel:v.mapel}:{})};
  if(!lama.email){const a=buatAkun(v.nama,ix.dipakai);Object.assign(isi,a);}
  const tujuan=v.nip?idDari(v.nip):ada.id,pindah=tujuan!==idLama;
  const data=pindah?{...lama,...isi}:Object.fromEntries(Object.entries(isi).filter(([k,val])=>String(lama[k]??'')!==String(val??'')));
  if(pindah){
   const ref=db().collection('sagu_guru').doc(tujuan);
   ada.id=tujuan;ada.ref=ref;ada.d={...lama,...isi};
   ix.perId.set(tujuan,ada);if(v.nip)ix.perNip.set(v.nip,ada);
   return{status:'ubah',pindah:true,gantiNip:hasil.nipBerganti,tulis:{ref,data:{...lama,...isi},hapus:refLama,uid:lama.uid}};
  }
  if(!Object.keys(data).length)return{status:'tetap',gantiNip:hasil.nipBerganti};
  ada.d={...lama,...data};if(v.nip)ix.perNip.set(v.nip,ada);
  return{status:'ubah',gantiNip:hasil.nipBerganti,tulis:{ref:ada.ref,data,uid:lama.uid}};
 }
 async function sinkronProfil(me,u){
  if(!me||!me.uid)throw Error('Identitas akun guru tidak ditemukan.');
  if(me.role!=='guru')throw Error('Hanya akun guru yang dapat mengubah profil guru.');
  const v=olah({nama:u.nama,nip:u.nip,hp:u.hp});if(v.galat)throw Error(v.galat);
  const foto=String(u.foto||'').trim(),nip=v.nip||'';
  // Pemeriksaan NIP bersifat best-effort: bila Rules melarang query, simpan tetap dilanjutkan.
  if(nip){try{
   const q=await db().collection('sagu_guru').where('nip','==',nip).get();
   const lain=q.docs.find(d=>d.id!==String(me.guruDocId||''));
   if(lain)throw Error('NIP tersebut sudah digunakan guru lain.');
  }catch(e){if(e.message==='NIP tersebut sudah digunakan guru lain.')throw e;}}
  const lamaNama=String(me.nama||''),namaBerubah=lamaNama.trim()!==v.nama.trim();
  const profil={nama:v.nama,nip,hp:v.hp||'',foto};
  await db().collection('sagu_users').doc(me.uid).update(profil);
  let adminIkut=true;
  if(me.guruDocId){try{
   await db().collection('sagu_guru').doc(String(me.guruDocId)).update({nama:v.nama,nip,...(v.hp?{hp:v.hp}:{hp:''}),diperbaruiPada:firebase.firestore.FieldValue.serverTimestamp()});
  }catch(e){adminIkut=false;console.warn('Pembaruan Data Guru menunggu admin:',e);}}
  if(namaBerubah){try{
   const q=await db().collection('sagu_penugasan').where('guruId','==',me.uid).get();
   for(let i=0;i<q.docs.length;i+=400){const b=db().batch();q.docs.slice(i,i+400).forEach(d=>b.update(d.ref,{guru:v.nama}));await b.commit();}
  }catch(e){adminIkut=false;console.warn('Pembaruan penugasan menunggu admin:',e);}}
  try{await db().collection('sagu_sinkron').doc('guru_'+me.uid).set({jenis:'guru',uid:me.uid,nama:v.nama,dibuat:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});}
  catch(e){adminIkut=false;console.warn('Antrian sinkron guru gagal:',e);}
  ['guru','users','opts:@guru','guru:daftar'].forEach(k=>{try{Memo.buang(k)}catch(_){}});
  return{profil,adminIkut,namaBerubah};
 }
 async function simpan(daftar){
  const db0=db(),items=Array.isArray(daftar)?daftar:[];
  for(let i=0;i<items.length;i+=150){
   const batch=db0.batch();
   items.slice(i,i+150).forEach(x=>{
    batch.set(x.ref,{...x.data,diperbaruiPada:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
    if(x.hapus)batch.delete(x.hapus);
    const uid=x.uid||(x.data&&x.data.uid);
    if(uid){const u={};['nama','nip','hp'].forEach(k=>{if(k in x.data)u[k]=x.data[k];});if(x.hapus)u.guruDocId=x.ref.id;if(Object.keys(u).length)batch.set(db0.collection('sagu_users').doc(uid),u,{merge:true});}
   });
   await batch.commit();
  }
  ['guru','users','opts:@guru','guru:daftar'].forEach(k=>{try{Memo.buang(k)}catch(_){}});
  return items.length;
 }
 global.GuruUmum={DOMAIN,olah,idDari,kredensial,buatAkun,muatIndeks,cari,terapkan,antrian,simpan,sinkronProfil};
})(window);