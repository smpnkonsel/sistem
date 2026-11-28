// Pemeriksaan tampilan di Chromium sungguhan (butuh: npm i -D playwright && npx playwright install chromium).
// node layar.js [akar] [lebar]   -> daftar halaman yang meluber ke samping / elemen lebih lebar dari layar
const path=require('path'),fs=require('fs');
let pw;try{pw=require('playwright')}catch(_){pw=require('/opt/npm-tools/node_modules/playwright')}
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),lebar=+process.argv[3]||375,shot=process.argv[4];
const fake=fs.readFileSync(path.join(__dirname,'fakefb.js'),'utf8'),seedSrc=fs.readFileSync(path.join(__dirname,'seed.js'),'utf8');
const ROLES={A:['A1','ADMIN','dashboard-admin.html'],G:['G1','GURU','dashboard-guru.html'],O:['O1','ORANGTUA','dashboard-orangtua.html']};
function* files(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);fs.statSync(p).isDirectory()?yield* files(p):yield p}}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const br=await pw.chromium.launch();const hasil=[];
 for(const [r,[uid,dir,dash]] of Object.entries(ROLES)){
  const pages=[dash,...[...files(path.join(root,dir))].filter(f=>f.endsWith('.html')).map(f=>path.relative(root,f)).sort()];
  const ctx=await br.newContext({viewport:{width:lebar,height:740}});
  await ctx.addInitScript(`(()=>{const module={exports:{}};${fake};const seedM={exports:{}};(function(module){${seedSrc}})(seedM);window.firebase=module.exports.makeFirebase(seedM.exports(),'${uid}').fb})()`);
  await ctx.route('**/*',route=>{const u=new URL(route.request().url());
   if(u.hostname!=='localhost'){return route.fulfill({status:200,contentType:/\.css|fonts\.googleapis/.test(u.href)?'text/css':'text/javascript',body:/chart/.test(u.href)?'window.Chart=function(){}':''})}
   const p=path.join(root,decodeURIComponent(u.pathname));
   if(!fs.existsSync(p)||fs.statSync(p).isDirectory())return route.fulfill({status:404,body:''});
   route.fulfill({status:200,contentType:mime[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
  for(const rel of pages){
   const pg=await ctx.newPage();const err=[];pg.on('pageerror',e=>err.push(e.message));
   await pg.goto('http://localhost/'+rel);await pg.waitForTimeout(700);
   const m=await pg.evaluate(()=>{const W=document.documentElement.clientWidth,over=[];
    document.querySelectorAll('#main *').forEach(e=>{const b=e.getBoundingClientRect();if(b.width&&b.right>W+1&&getComputedStyle(e).position!=='fixed'){let p=e.parentElement,scroll=false;while(p&&p.id!=='main'){const o=getComputedStyle(p).overflowX;if(o=='auto'||o=='scroll'||o=='hidden'){scroll=true;break}p=p.parentElement}if(!scroll)over.push(e.tagName+(e.id?'#'+e.id:'')+(e.className&&typeof e.className=='string'?'.'+e.className.split(' ')[0]:'')+' '+Math.round(b.right))}});
    const noLabel=[...document.querySelectorAll('#main input:not([type=hidden]):not([type=checkbox]):not([type=radio]),#main select,#main textarea')].filter(e=>!e.getAttribute('aria-label')&&!e.title&&!e.placeholder&&!(e.id&&document.querySelector('label[for="'+e.id+'"]'))&&!e.closest('label')&&!(e.previousElementSibling&&/LABEL|SPAN|B|STRONG/.test(e.previousElementSibling.tagName))).length;
    const imgNoAlt=[...document.querySelectorAll('img:not([alt])')].length,btnNoName=[...document.querySelectorAll('button')].filter(b=>!b.textContent.trim()&&!b.getAttribute('aria-label')&&!b.title).length;
    return{sw:document.documentElement.scrollWidth,W,over:[...new Set(over)].slice(0,4),noLabel,imgNoAlt,btnNoName,len:(document.getElementById('main')||{textContent:''}).textContent.trim().length}});
   if(shot&&rel==shot.split(',')[0])await pg.screenshot({path:shot.split(',')[1]});
   hasil.push({r,rel,...m,err:err.slice(0,2)});await pg.close()}
  await ctx.close()}
 await br.close();
 const luber=hasil.filter(x=>x.sw>x.W+1||x.over.length),galat=hasil.filter(x=>x.err.length||x.len<5);
 console.log(`lebar ${lebar}px: ${hasil.length} halaman | meluber: ${luber.length} | galat JS: ${galat.length}`);
 luber.forEach(x=>console.log(' LUBER',x.rel,'scrollW',x.sw,'/',x.W,x.over.join(' ; ')));galat.forEach(x=>console.log(' GALAT',x.rel,x.err.join('|'),x.len));
 const a=hasil.reduce((s,x)=>({noLabel:s.noLabel+x.noLabel,imgNoAlt:s.imgNoAlt+x.imgNoAlt,btnNoName:s.btnNoName+x.btnNoName}),{noLabel:0,imgNoAlt:0,btnNoName:0});console.log('a11y ringkas:',JSON.stringify(a));
 process.exit(luber.length||galat.length?1:0)})();
