'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/siswa-umum.js'),'utf8');
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
function harness(seed,options={}){
 const store=clone(seed),stats={reads:0,writes:0,batches:0,confirm:0};
 const col=n=>store[n]||(store[n]={});
 class Ref{constructor(n,id){this.n=n;this.id=id;this.path=n+'/'+id}async get(){stats.reads++;const d=col(this.n)[this.id];return{exists:d!==undefined,id:this.id,ref:this,data:()=>clone(d)}}}
 class Snap{constructor(n,id,d){this.id=id;this._d=d;this.ref=new Ref(n,id)}data(){return clone(this._d)}}
 class Query{constructor(n,filters=[]){this.n=n;this.filters=filters}where(k,op,v){return new Query(this.n,[...this.filters,[k,op,v]])}async get(){stats.reads++;const docs=Object.entries(col(this.n)).filter(([id,d])=>this.filters.every(([k,op,v])=>op==='=='?d[k]===v:op==='array-contains'?Array.isArray(d[k])&&d[k].includes(v):true)).map(([id,d])=>new Snap(this.n,id,d));return{docs,empty:!docs.length,size:docs.length}}}
 class Batch{constructor(){this.ops=[]}set(r,d,o){this.ops.push(['set',r,clone(d),o]);return this}update(r,d){this.ops.push(['update',r,clone(d)]);return this}delete(r){this.ops.push(['delete',r]);return this}async commit(){stats.batches++;if(options.failAt===stats.batches&&!stats.failed){stats.failed=true;throw Error('simulasi batch gagal')}const snapshot=clone(store);try{for(const [op,r,d,o] of this.ops){const c=col(r.n);if(op==='delete')delete c[r.id];else if(op==='set')c[r.id]=o&&o.merge?{...(c[r.id]||{}),...d}:d;else{if(!c[r.id])throw Error('not-found '+r.path);Object.assign(c[r.id],d)}stats.writes++}}catch(e){for(const k of Object.keys(store))delete store[k];Object.assign(store,snapshot);throw e}this.ops=[]}}
 const db={collection:n=>Object.assign(new Query(n),{doc:id=>new Ref(n,id)}),batch:()=>new Batch()};
 const firestore=()=>db;firestore.FieldValue={serverTimestamp:()=>({stamp:true})};
 const ctx={window:{SAGUUI:{confirm:async()=>{stats.confirm++;return true}}},firebase:{firestore},Memo:{buang(){}},LS:{get:()=>Date.now()},console,ImpUmum:{normHp:v=>String(v||'')},Rel:{cap:(c,d)=>d},TA:()=>'',SEM:()=>'',hariIni:()=>''};
 ctx.window.KKIndeks={};vm.createContext(ctx);vm.runInContext(source,ctx);
 return{S:ctx.window.SiswaUmum,store,stats,ctx};
}
(async()=>{
 const old='12345678',neu='87654321',kk='7404010101010001';
 const seed={
  sagu_siswa:{[old]:{nis:old,nama:'Siswa Uji',kelas:'VII A',jk:'L',nokk:kk}},
  sagu_presensi:{p1:{nis:old,nama:'Siswa Uji'}},sagu_nilai:{n1:{nis:old,nama:'Siswa Uji'}},
  sagu_catatan:{c1:{nis:old}},sagu_pelanggaran:{pl1:{nis:old}},sagu_remedial:{r1:{nis:old}},sagu_pengayaan:{e1:{nis:old}},sagu_presensi_siswa:{ps1:{nis:old}},
  sagu_penugasan:{w1:{jenis:'wali_siswa',nis:old},m1:{jenis:'mapel',nis:old}},
  sagu_users:{u1:{role:'siswa',nis:old},u2:{role:'wali_murid',anakNis:[old],anak:[{nis:old,nama:'Siswa Uji',kelas:'VII A'}]}},
  sagu_kk:{[kk]:{anak:{[old]:'Siswa Uji'}}}
 };
 const h=harness(seed),plan=await h.S.rencanaGantiNis(old,neu);
 assert(plan.jumlah>=10,'jumlah dokumen terdampak dihitung sebelum konfirmasi');
 const out=await h.S.gantiNis(old,neu);
 assert.strictEqual(out.ditulis,plan.ops.length);assert.strictEqual(h.stats.confirm,1);
 assert(!h.store.sagu_siswa[old]&&h.store.sagu_siswa[neu],'dokumen master berpindah');
 for(const c of ['sagu_presensi','sagu_nilai','sagu_catatan','sagu_pelanggaran','sagu_remedial','sagu_pengayaan','sagu_presensi_siswa'])assert.strictEqual(h.store[c][Object.keys(h.store[c])[0]].nis,neu,c+' diperbarui');
 assert.strictEqual(h.store.sagu_penugasan.w1.nis,neu);assert.strictEqual(h.store.sagu_penugasan.m1.nis,old,'penugasan mapel tidak ikut diubah');
 assert.strictEqual(h.store.sagu_users.u1.nis,neu);assert.strictEqual(h.store.sagu_users.u2.anakNis[0],neu);assert.strictEqual(h.store.sagu_users.u2.anak[0].nis,neu);
 assert.strictEqual(h.store.sagu_kk[kk].anak[neu],'Siswa Uji');assert(!Object.prototype.hasOwnProperty.call(h.store.sagu_kk[kk].anak,old));
 const again=await h.S.gantiNis(old,neu);assert.strictEqual(again.sudah,true,'persetujuan yang dijalankan ulang aman');
 const stale=harness(seed);stale.ctx.LS.get=()=>Date.now()-61*60*1000;
 await assert.rejects(()=>stale.S.gantiNis(old,neu),/cadangan data dalam 1 jam/);assert.strictEqual(stale.stats.writes,0,'cadangan kedaluwarsa menolak migrasi sebelum menulis');
 const besar=clone(seed);besar.sagu_presensi={};for(let i=0;i<405;i++)besar.sagu_presensi['p'+i]={nis:old,nama:'Siswa Uji'};
 const hBesar=harness(besar),hasilBesar=await hBesar.S.gantiNis(old,neu);
 assert(hasilBesar.ditulis>400 && hBesar.stats.batches===2,'operasi migrasi dibagi menjadi dua batch saat melewati 400 operasi');
 assert(Object.values(hBesar.store.sagu_presensi).every(x=>x.nis===neu),'semua 405 dokumen presensi berhasil dimigrasikan');
 const hPulih=harness(besar,{failAt:2});
 await assert.rejects(()=>hPulih.S.gantiNis(old,neu),/Migrasi NIS berhenti pada batch 2/);
 assert(!!hPulih.store.sagu_siswa[old]&&!hPulih.store.sagu_siswa[neu],'dokumen master lama tetap ada saat batch referensi gagal');
 await hPulih.S.gantiNis(old,neu);
 assert(!hPulih.store.sagu_siswa[old]&&!!hPulih.store.sagu_siswa[neu]&&Object.values(hPulih.store.sagu_presensi).every(x=>x.nis===neu),'migrasi dapat dilanjutkan setelah batch gagal tanpa membuat referensi ganda');
 console.log('LULUS: migrasi NIS runtime memindahkan seluruh referensi, menghitung dampak, meminta konfirmasi, menolak cadangan kedaluwarsa, membatasi batch 400, dan pulih aman setelah batch gagal.');
})().catch(e=>{console.error(e);process.exitCode=1});
