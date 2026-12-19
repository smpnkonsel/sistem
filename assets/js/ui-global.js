/* SAKTI GLOBAL UI — modal, toast, loading, toggle. Dimuat sekali pada layout persisten. */
(()=>{
 'use strict';
 if(window.SAKTIUI)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let modalAktif=null, opAktif=0, tombolAktif=null, tombolAsli=null, cssDicek=false;
 /* Sumber gaya tunggal = assets/css/ui-global.css. Bila halaman lupa memuatnya, tautan disisipkan otomatis
    dari lokasi berkas ini (tidak ada lagi salinan CSS kedua yang bisa tidak sinkron). */
 const SRC_JS=(document.currentScript&&document.currentScript.src)||'';
 function pastikanCss(){
  if(cssDicek)return;cssDicek=true;
  const p=document.createElement('div');p.className='sakti-modal-layer';p.style.visibility='hidden';document.body.append(p);
  const termuat=getComputedStyle(p).position==='fixed';p.remove();
  if(!termuat&&SRC_JS&&!document.getElementById('sakti-ui-css-otomatis')){
   const l=document.createElement('link');l.id='sakti-ui-css-otomatis';l.rel='stylesheet';l.href=new URL('../css/ui-global.css',SRC_JS).href;document.head.append(l);
  }
 }
 const pastikanRoot=()=>{
  pastikanCss();
  if(!document.getElementById('sakti-ui-root'))document.body.insertAdjacentHTML('beforeend','<div id="sakti-ui-root"><div id="sakti-modal-host"></div><div id="sakti-toast-host" aria-live="polite" aria-atomic="true"></div></div>');
  return document.getElementById('sakti-modal-host');
 };
 function tutupModal(v){if(!modalAktif)return;const m=modalAktif;modalAktif=null;document.removeEventListener('keydown',m.key,true);m.el.classList.remove('sakti-modal-show');setTimeout(()=>m.el.remove(),150);if(m.asal?.isConnected)m.asal.focus();m.resolve(v)}
 function dialog({jenis='info',judul='Informasi',pesan='',ok='Mengerti',batal='Batal',bahaya=false,input=false,nilai=''}){
  const host=pastikanRoot();if(modalAktif)tutupModal(false);
  return new Promise(resolve=>{
   const el=document.createElement('div');el.className='sakti-modal-layer';el.innerHTML=`<section class="sakti-modal" role="${jenis==='confirm'?'alertdialog':'dialog'}" aria-modal="true" aria-labelledby="sakti-modal-title" aria-describedby="sakti-modal-desc"><div class="sakti-modal-icon ${jenis}">${jenis==='error'?'!':jenis==='success'?'✓':jenis==='confirm'?'?':'i'}</div><h2 id="sakti-modal-title">${esc(judul)}</h2><p id="sakti-modal-desc">${esc(pesan)}</p>${input?`<textarea class="sakti-modal-input" rows="3">${esc(nilai)}</textarea>`:''}<div class="sakti-modal-actions">${jenis==='confirm'||input?`<button type="button" class="sakti-ui-btn secondary" data-result="cancel">${esc(batal)}</button>`:''}<button type="button" class="sakti-ui-btn ${bahaya?'danger':'primary'}" data-result="ok">${esc(ok)}</button></div></section>`;
   host.append(el);const asal=document.activeElement,inp=el.querySelector('textarea');
   const key=e=>{if(e.key==='Escape'){e.preventDefault();tutupModal(input?null:false)}if(e.key==='Enter'&&!e.shiftKey&&e.target.tagName!=='TEXTAREA'){e.preventDefault();el.querySelector('[data-result="ok"]').click()}};
   modalAktif={el,key,asal,resolve};document.addEventListener('keydown',key,true);
   el.addEventListener('click',e=>{if(e.target===el){tutupModal(input?null:false);return}const b=e.target.closest('[data-result]');if(!b)return;if(b.dataset.result==='cancel')tutupModal(input?null:false);else tutupModal(input?(inp?.value??''):true)});
   requestAnimationFrame(()=>{el.classList.add('sakti-modal-show');(bahaya?el.querySelector('[data-result="cancel"]'):inp||el.querySelector('[data-result="ok"]'))?.focus()});
  });
 }
 /* Jendela berisi form/konten bebas (mis. penilaian), selalu di tengah layar.
    Mengembalikan elemen panel; isi diatur pemanggil lewat panel.innerHTML.
    Ditutup dengan panel.remove(), tombol Esc, klik area gelap, atau saat pindah halaman. */
 function buka(lebar=720){
  const host=pastikanRoot();if(modalAktif)tutupModal(false);
  const el=document.createElement('div');el.className='sakti-modal-layer';
  const panel=document.createElement('section');panel.className='sakti-modal lebar';
  panel.style.width=`min(100%,${lebar}px)`;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  el.append(panel);host.append(el);
  const asal=document.activeElement;
  const key=e=>{if(e.key==='Escape'){e.preventDefault();tutupModal(false)}};
  modalAktif={el,key,asal,resolve:()=>{}};document.addEventListener('keydown',key,true);
  el.addEventListener('click',e=>{if(e.target===el)tutupModal(false)});
  panel.remove=()=>{if(modalAktif&&modalAktif.el===el)tutupModal(false);else el.remove()};
  requestAnimationFrame(()=>el.classList.add('sakti-modal-show'));
  return panel;
 }
 function setBusy(btn,label){if(!btn||btn.dataset.saktiBusy==='1')return;btn.dataset.saktiBusy='1';btn.dataset.saktiOldText=btn.innerHTML;btn.dataset.saktiWasDisabled=btn.disabled?'1':'0';btn.disabled=true;btn.setAttribute('aria-busy','true');btn.classList.add('sakti-btn-loading');btn.innerHTML=`<span class="sakti-spinner" aria-hidden="true"></span><span>${esc(label||btn.dataset.loadingText||'Memproses...')}</span>`}
 function clearBusy(btn){if(!btn||btn.dataset.saktiBusy!=='1')return;btn.innerHTML=btn.dataset.saktiOldText||btn.innerHTML;btn.disabled=btn.dataset.saktiWasDisabled==='1';btn.removeAttribute('aria-busy');btn.classList.remove('sakti-btn-loading');delete btn.dataset.saktiBusy;delete btn.dataset.saktiOldText;delete btn.dataset.saktiWasDisabled}
 function withButton(btn,fn,label){if(!btn)return fn();if(btn.dataset.saktiBusy==='1')return;setBusy(btn,label);return Promise.resolve().then(fn).finally(()=>clearBusy(btn))}
 function toast(pesan,ok=true){const host=document.getElementById('sakti-toast-host')||pastikanRoot().parentNode.querySelector('#sakti-toast-host');const el=document.createElement('div');el.className='sakti-toast '+(ok?'success':'error');el.innerHTML=`<span>${ok?'✓':'!'}</span><div>${esc(pesan)}</div><button type="button" aria-label="Tutup">×</button>`;host.append(el);el.querySelector('button').onclick=()=>el.remove();requestAnimationFrame(()=>el.classList.add('show'));setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),220)},4200)}
 function patchWrites(){try{const F=window.firebase?.firestore;if(!F)return;const pairs=[[F.DocumentReference?.prototype,['get','set','update','delete']],[F.CollectionReference?.prototype,['get','add']],[F.Query?.prototype,['get']],[F.WriteBatch?.prototype,['commit']]];for(const [proto,names] of pairs){if(!proto)continue;for(const name of names){const old=proto[name];if(typeof old!=='function'||old.__saktiWrapped)continue;const wrap=function(...args){const btn=tombolAktif; if(btn){opAktif++;setBusy(btn,btn.dataset.loadingText||(name==='get'?'Memuat...':'Menyimpan...'))}let out;try{out=old.apply(this,args)}catch(e){if(btn){opAktif=Math.max(0,opAktif-1);if(!opAktif)setTimeout(()=>{if(!opAktif)clearBusy(btn)},700)}throw e}return Promise.resolve(out).finally(()=>{if(btn){opAktif=Math.max(0,opAktif-1);if(!opAktif)setTimeout(()=>{if(!opAktif)clearBusy(btn)},700)}})};wrap.__saktiWrapped=true;proto[name]=wrap}}}catch(e){console.warn('SAKTI UI: pelacakan operasi Firebase tidak aktif',e)}}
 document.addEventListener('click',e=>{const b=e.target.closest('button, input[type="submit"], input[type="button"]');if(!b||b.disabled||b.closest('.sakti-modal-layer'))return;tombolAktif=b;queueMicrotask(()=>{if(!opAktif)tombolAktif=null})},true);
 document.addEventListener('submit',e=>{const f=e.target;if(!(f instanceof HTMLFormElement))return;const b=e.submitter||f.querySelector('[type="submit"]');if(!b)return;tombolAktif=b;setBusy(b,b.dataset.loadingText||'Memproses...');setTimeout(()=>{if(!opAktif)clearBusy(b)},1200)},true);
 document.addEventListener('sakti:page-leave',()=>{if(modalAktif)tutupModal(false);tombolAktif=null;opAktif=0});
 document.addEventListener('DOMContentLoaded',patchWrites);patchWrites();
 const apiUI={confirm:(pesan,opt={})=>dialog({jenis:'confirm',judul:opt.judul||'Konfirmasi',pesan,ok:opt.ok||'Ya, lanjutkan',batal:opt.batal||'Batal',bahaya:!!(opt.danger||opt.bahaya)}),alert:(pesan,opt={})=>dialog({jenis:opt.jenis||'info',judul:opt.judul||'Informasi',pesan,ok:opt.ok||'Mengerti'}),prompt:(pesan,opt={})=>dialog({jenis:'input',judul:opt.judul||'Masukkan informasi',pesan,ok:opt.ok||'Simpan',batal:opt.batal||'Batal',nilai:opt.value??opt.nilai??'',input:true}),toast,buka,withButton,setBusy,clearBusy,refreshWrites:patchWrites,loading:{show:(pesan='Memproses...')=>{const b=tombolAktif;if(b)setBusy(b,pesan)},hide:()=>{if(tombolAktif)clearBusy(tombolAktif)}}};
 window.SAKTIUI=apiUI;window.UI=apiUI;
 window.SAKTIConfirm=window.SAKTIUI.confirm;window.SAKTIAlert=window.SAKTIUI.alert;
})();