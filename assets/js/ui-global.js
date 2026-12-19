/* SAGU GLOBAL UI — modal, toast, loading, toggle. Dimuat sekali pada layout persisten. */
(()=>{
 'use strict';
 if(window.SAGUUI)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let modalAktif=null, opAktif=0, tombolAktif=null, tombolAsli=null;
 const pastikanRoot=()=>{
  if(!document.getElementById('sagu-ui-root'))document.body.insertAdjacentHTML('beforeend','<div id="sagu-ui-root"><div id="sagu-modal-host"></div><div id="sagu-toast-host" aria-live="polite" aria-atomic="true"></div></div>');
  return document.getElementById('sagu-modal-host');
 };
 function tutupModal(v){if(!modalAktif)return;const m=modalAktif;modalAktif=null;document.removeEventListener('keydown',m.key,true);m.el.classList.remove('sagu-modal-show');setTimeout(()=>m.el.remove(),150);if(m.asal?.isConnected)m.asal.focus();m.resolve(v)}
 function dialog({jenis='info',judul='Informasi',pesan='',ok='Mengerti',batal='Batal',bahaya=false,input=false,nilai=''}){
  const host=pastikanRoot();if(modalAktif)tutupModal(false);
  return new Promise(resolve=>{
   const el=document.createElement('div');el.className='sagu-modal-layer';el.innerHTML=`<section class="sagu-modal" role="${jenis==='confirm'?'alertdialog':'dialog'}" aria-modal="true" aria-labelledby="sagu-modal-title" aria-describedby="sagu-modal-desc"><div class="sagu-modal-icon ${jenis}">${jenis==='error'?'!':jenis==='success'?'✓':jenis==='confirm'?'?':'i'}</div><h2 id="sagu-modal-title">${esc(judul)}</h2><p id="sagu-modal-desc">${esc(pesan)}</p>${input?`<textarea class="sagu-modal-input" rows="3">${esc(nilai)}</textarea>`:''}<div class="sagu-modal-actions">${jenis==='confirm'||input?`<button type="button" class="sagu-ui-btn secondary" data-result="cancel">${esc(batal)}</button>`:''}<button type="button" class="sagu-ui-btn ${bahaya?'danger':'primary'}" data-result="ok">${esc(ok)}</button></div></section>`;
   host.append(el);const asal=document.activeElement,inp=el.querySelector('textarea');
   const key=e=>{if(e.key==='Escape'){e.preventDefault();tutupModal(input?null:false)}if(e.key==='Enter'&&!e.shiftKey&&e.target.tagName!=='TEXTAREA'){e.preventDefault();el.querySelector('[data-result="ok"]').click()}};
   modalAktif={el,key,asal,resolve};document.addEventListener('keydown',key,true);
   el.addEventListener('click',e=>{if(e.target===el){tutupModal(input?null:false);return}const b=e.target.closest('[data-result]');if(!b)return;if(b.dataset.result==='cancel')tutupModal(input?null:false);else tutupModal(input?(inp?.value??''):true)});
   requestAnimationFrame(()=>{el.classList.add('sagu-modal-show');(bahaya?el.querySelector('[data-result="cancel"]'):inp||el.querySelector('[data-result="ok"]'))?.focus()});
  });
 }
 function setBusy(btn,label){if(!btn||btn.dataset.saguBusy==='1')return;btn.dataset.saguBusy='1';btn.dataset.saguOldText=btn.innerHTML;btn.dataset.saguWasDisabled=btn.disabled?'1':'0';btn.disabled=true;btn.setAttribute('aria-busy','true');btn.classList.add('sagu-btn-loading');btn.innerHTML=`<span class="sagu-spinner" aria-hidden="true"></span><span>${esc(label||btn.dataset.loadingText||'Memproses...')}</span>`}
 function clearBusy(btn){if(!btn||btn.dataset.saguBusy!=='1')return;btn.innerHTML=btn.dataset.saguOldText||btn.innerHTML;btn.disabled=btn.dataset.saguWasDisabled==='1';btn.removeAttribute('aria-busy');btn.classList.remove('sagu-btn-loading');delete btn.dataset.saguBusy;delete btn.dataset.saguOldText;delete btn.dataset.saguWasDisabled}
 function withButton(btn,fn,label){if(!btn)return fn();if(btn.dataset.saguBusy==='1')return;setBusy(btn,label);return Promise.resolve().then(fn).finally(()=>clearBusy(btn))}
 function toast(pesan,ok=true){const host=document.getElementById('sagu-toast-host')||pastikanRoot().parentNode.querySelector('#sagu-toast-host');const el=document.createElement('div');el.className='sagu-toast '+(ok?'success':'error');el.innerHTML=`<span>${ok?'✓':'!'}</span><div>${esc(pesan)}</div><button type="button" aria-label="Tutup">×</button>`;host.append(el);el.querySelector('button').onclick=()=>el.remove();requestAnimationFrame(()=>el.classList.add('show'));setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),220)},4200)}
 function patchWrites(){try{const F=window.firebase?.firestore;if(!F)return;const pairs=[[F.DocumentReference?.prototype,['get','set','update','delete']],[F.CollectionReference?.prototype,['get','add']],[F.Query?.prototype,['get']],[F.WriteBatch?.prototype,['commit']]];for(const [proto,names] of pairs){if(!proto)continue;for(const name of names){const old=proto[name];if(typeof old!=='function'||old.__saguWrapped)continue;const wrap=function(...args){const btn=tombolAktif; if(btn){opAktif++;setBusy(btn,btn.dataset.loadingText||(name==='get'?'Memuat...':'Menyimpan...'))}let out;try{out=old.apply(this,args)}catch(e){if(btn){opAktif=Math.max(0,opAktif-1);if(!opAktif)setTimeout(()=>{if(!opAktif)clearBusy(btn)},700)}throw e}return Promise.resolve(out).finally(()=>{if(btn){opAktif=Math.max(0,opAktif-1);if(!opAktif)setTimeout(()=>{if(!opAktif)clearBusy(btn)},700)}})};wrap.__saguWrapped=true;proto[name]=wrap}}}catch(e){console.warn('SAGU UI: pelacakan operasi Firebase tidak aktif',e)}}
 document.addEventListener('click',e=>{const b=e.target.closest('button, input[type="submit"], input[type="button"]');if(!b||b.disabled||b.closest('.sagu-modal-layer'))return;tombolAktif=b;queueMicrotask(()=>{if(!opAktif)tombolAktif=null})},true);
 document.addEventListener('submit',e=>{const f=e.target;if(!(f instanceof HTMLFormElement))return;const b=e.submitter||f.querySelector('[type="submit"]');if(!b)return;tombolAktif=b;setBusy(b,b.dataset.loadingText||'Memproses...');setTimeout(()=>{if(!opAktif)clearBusy(b)},1200)},true);
 document.addEventListener('sagu:page-leave',()=>{if(modalAktif)tutupModal(false);tombolAktif=null;opAktif=0});
 document.addEventListener('DOMContentLoaded',patchWrites);patchWrites();
 window.SAGUUI={confirm:(pesan,opt={})=>dialog({jenis:'confirm',judul:opt.judul||'Konfirmasi',pesan,ok:opt.ok||'Ya, lanjutkan',batal:opt.batal||'Batal',bahaya:!!opt.bahaya}),alert:(pesan,opt={})=>dialog({jenis:opt.jenis||'info',judul:opt.judul||'Informasi',pesan,ok:opt.ok||'Mengerti'}),prompt:(pesan,opt={})=>dialog({jenis:'input',judul:opt.judul||'Masukkan informasi',pesan,ok:opt.ok||'Simpan',batal:opt.batal||'Batal',nilai:opt.nilai||'',input:true}),toast,withButton,setBusy,clearBusy,refreshWrites:patchWrites};
 window.SAGUConfirm=window.SAGUUI.confirm;window.SAGUAlert=window.SAGUUI.alert;
})();
