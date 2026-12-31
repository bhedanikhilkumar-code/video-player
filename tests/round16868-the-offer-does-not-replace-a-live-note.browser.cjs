// Round 16868 (worker 8): a removal in the first seconds after a load keeps its own undo note.
//
// vpUndoOffer13900 is raised 2.6 s after every load to bring back an offer the reload took away, and the chip it raises
// RELOADS the page to undo. Measured 2026-12-31 at 390x844: removing a history row in those first seconds raised the plain
// note and the timer then replaced it with the reload-chip offer - "Removed from history. - Still undoable after the
// reload - press Alt+Z to undo." - so pressing the chip reloaded instead of undoing in place and the row came back as
// "History restored". This pins the plain note, the in-place undo, and the one-shot promise of the key afterwards.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const now=Date.now(); const mid=(()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();})();
 const rows=()=>{const h=[];for(let i=0;i<25;i++)h.push({id:'tdayvid'+String(i).padStart(4,'0'),title:'today video '+i,ts:Math.min(now,mid+60000)-i*1000,t:600,dur:600,done:true});return h;};
 await boot();
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(({rows})=>{localStorage.clear();sessionStorage.clear();
   localStorage.setItem('vp-tour.v1','1');
   localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',histCap395:20}));
   localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[],later:[],hist:rows,qcur:0}));},{rows:rows()});
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.querySelectorAll('#histList li[data-vid]').length>0,null,{timeout:60000});
 await p.evaluate(()=>{const x=document.getElementById('vpToastClose');if(x)x.click();window.vpConfirm=async()=>true;window.__vpRemoveArm14416=0;window.__vpRemoveMoved14416=true;});
 const store=async()=>p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('vp-library.v1'));return (st.hist||[]).length;});
 const note=async()=>p.evaluate(()=>{const t=document.getElementById('vpToast');return {text:t?(t.textContent||'').trim().slice(0,120):'',shown:!!(t&&t.classList.contains('show')),chips:t?t.querySelectorAll('.vp-undo').length:0};});
 await p.evaluate(()=>{const li=document.querySelector('#histList li[data-vid="tdayvid0000"]');const b=li&&li.querySelector('.lib-act-remove');if(b)b.click();});
 await p.waitForTimeout(900);
 const raised=await note();
 assert.deepEqual((await store()),24,'the Remove took the row');
 assert.ok(raised.chips>0,'the removal offers its Undo: '+JSON.stringify(raised));
 assert.doesNotMatch(raised.text,/Still undoable after the reload/i,'the note is the removal\'s own, not the reload offer ('+JSON.stringify(raised)+')');
 // Its chip undoes in place: the row comes back and the page did not reload.
 const marker=await p.evaluate(()=>{window.__noReload=true;return true;});
 await p.evaluate(()=>{const t=document.getElementById('vpToast');const b=t&&Array.from(t.querySelectorAll('button,a')).find(x=>/undo/i.test(x.textContent||''));if(b)b.click();});
 await p.waitForTimeout(1000);
 const still=await p.evaluate(()=>window.__noReload===true);
 assert.equal(still,true,'the chip undoes without reloading the page');
 assert.deepEqual((await store()),25,'and the row is back');
 // A press afterwards does not undo a second time and raises no chip.
 await p.evaluate(()=>{const x=document.getElementById('vpToastClose');if(x)x.click();});
 await p.waitForTimeout(1500);
 await p.keyboard.press('Alt+KeyZ');
 await p.waitForTimeout(900);
 const after=await note();
 assert.equal(after.chips,0,'a press after the used undo raises no chip ('+JSON.stringify(after)+')');
 assert.deepEqual((await store()),25,'and does not undo again ('+JSON.stringify(after)+')');
 assert.deepEqual(errors,[]);
 console.log('PASS round 16868: a removal keeps its own note, its chip undoes in place, and the key does not undo twice');
});
