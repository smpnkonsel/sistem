// Firestore + Auth palsu (API compat v10 yang dipakai aplikasi) untuk uji beban/galat tanpa jaringan.
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
function makeFirebase(seed,uid,opt={}){
 const stats={reads:0,writes:0,byCol:{},queries:0,log:[]};
 const store={};for(const [c,docs] of Object.entries(seed))store[c]=clone(docs);
 const col=n=>store[n]||(store[n]={});
 const cnt=(n,k)=>{stats.reads+=k;stats.byCol[n]=(stats.byCol[n]||0)+k;stats.queries++};
 const isTs=v=>v&&v.__ts;
 const norm=d=>{const o={};for(const [k,v] of Object.entries(d))o[k]=isTs(v)?{seconds:Math.floor(Date.now()/1000)}:v;return o};
 class DocSnap{constructor(id,d,ref){this.id=id;this._d=d;this.exists=d!==undefined;this.ref=ref}data(){return clone(this._d)}}
 class QSnap{constructor(docs){this.docs=docs;this.empty=!docs.length;this.size=docs.length}forEach(f){this.docs.forEach(f)}}
 class Query{
  constructor(n,f=[],l=null,o=null){this.n=n;this.f=f;this.l=l;this.o=o}
  where(a,op,b){return new Query(this.n,[...this.f,[a,op,b]],this.l,this.o)}
  limit(x){return new Query(this.n,this.f,x,this.o)}
  orderBy(a,d){return new Query(this.n,this.f,this.l,[a,d||'asc'])}
  async get(){let r=Object.entries(col(this.n)).filter(([id,d])=>this.f.every(([a,op,b])=>{const v=d[a];return op=='=='?v===b:op=='array-contains'?Array.isArray(v)&&v.includes(b):op=='>='?v>=b:op=='<='?v<=b:op=='in'?b.includes(v):true}));
   if(this.o){const [a,d]=this.o;r.sort((x,y)=>(x[1][a]>y[1][a]?1:-1)*(d=='desc'?-1:1))}
   if(this.l)r=r.slice(0,this.l);
   cnt(this.n,Math.max(1,r.length));
   return new QSnap(r.map(([id,d])=>new DocSnap(id,d,new DocumentReference(this.n,id))))}
 }
 class CollectionReference extends Query{
  constructor(n){super(n)}
  get id(){return this.n}
  doc(id){return new DocumentReference(this.n,id||('auto'+Math.random().toString(36).slice(2,10)))}
  async add(d){const r=this.doc();await r.set(d);return r}
 }
 class DocumentReference{
  constructor(n,id){this._n=n;this.id=id}
  get parent(){return new CollectionReference(this._n)}
  async get(){cnt(this._n,1);const d=col(this._n)[this.id];return new DocSnap(this.id,d,this)}
  async set(d,o){stats.writes++;stats.log.push('set '+this._n);const c=col(this._n);c[this.id]=o&&o.merge?{...(c[this.id]||{}),...norm(clone(d))}:norm(clone(d))}
  async update(d){stats.writes++;stats.log.push('update '+this._n);const c=col(this._n);if(!c[this.id])throw Object.assign(Error('not-found'),{code:'not-found'});
   const baru={...c[this.id],...norm(clone(d))};
   if(opt.enforce){ // cermin sebagian Security Rules: snilaiOk & spresOk
    if(this._n=='sagu_nilai'&&!(typeof baru.nilai=='number'&&baru.nilai>=0&&baru.nilai<=100))throw Object.assign(Error('permission-denied'),{code:'permission-denied'});
    if(this._n=='sagu_presensi'&&!(['Hadir','Izin','Sakit','Alpa'].includes(baru.status)||Array.isArray(baru.rows)))throw Object.assign(Error('permission-denied'),{code:'permission-denied'})}
   Object.assign(c[this.id],norm(clone(d)))}
  async delete(){stats.writes++;stats.log.push('delete '+this._n);delete col(this._n)[this.id]}
 }
 class WriteBatch{
  constructor(){this.o=[]}
  set(r,d,op){this.o.push(()=>r.set(d,op));return this}
  update(r,d){this.o.push(()=>r.update(d));return this}
  delete(r){this.o.push(()=>r.delete());return this}
  async commit(){const snap=clone(store),w0=stats.writes;try{for(const f of this.o)await f()}catch(e){for(const k of Object.keys(store))delete store[k];Object.assign(store,snap);stats.writes=w0;this.o=[];throw e}this.o=[]}   // atomik seperti Firestore
 }
 const fsInst={collection:n=>new CollectionReference(n),batch:()=>new WriteBatch()};
 const fsFn=()=>fsInst;fsFn.FieldValue={serverTimestamp:()=>({__ts:true}),arrayUnion:(...a)=>a,delete:()=>null};
 let cur=uid?{uid,email:uid+'@x',reauthenticateWithCredential:async()=>{},updatePassword:async()=>{},delete:async()=>{}}:null;
 const subs=[];
 const authInst={get currentUser(){return cur},onAuthStateChanged(cb){subs.push(cb);setTimeout(()=>cb(cur),0);return()=>{const i=subs.indexOf(cb);if(i>=0)subs.splice(i,1)}},
  async setPersistence(){},async signOut(){cur=null;subs.slice().forEach(f=>f(null))},async signInWithEmailAndPassword(){return{user:cur}},async createUserWithEmailAndPassword(){return{user:{uid:'new1',delete:async()=>{}}}}};
 const authFn=()=>authInst;authFn.Auth={Persistence:{SESSION:'s',LOCAL:'l',NONE:'n'}};authFn.EmailAuthProvider={credential:()=>({})};
 const apps=[];
 const fb={apps,initializeApp(c,n){const a={name:n||'[DEFAULT]',options:c,auth:()=>authInst,delete:async()=>{}};apps.push(a);return a},app:()=>apps[0]||{options:{}},firestore:fsFn,auth:authFn};
 return{fb,stats,store};
}
module.exports={makeFirebase};
