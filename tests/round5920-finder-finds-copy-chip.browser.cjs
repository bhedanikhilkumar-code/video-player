// The copy chip for the shortcut list was the one feature missing from the feature finder, so a
// reader who never scrolled the sheet could not reach it by searching. It is listed now.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(600);}};
 const search=async(q)=>{
   await p.keyboard.press('Control+k');
   await p.waitForFunction(()=>{const d=document.getElementById('vpPal');return d&&d.open;}, null,{timeout:5000});
   await p.evaluate(()=>{const i=document.getElementById('vpPalIn');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));});
   await p.keyboard.type(q);
   await p.waitForTimeout(350);
   return p.evaluate(()=>Array.prototype.map.call(document.querySelectorAll('#vpPal .vp-pal-item'),function(d){return d.textContent.replace(/\s+/g,' ').trim();}));
 };
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
 await p.waitForTimeout(200);
 const rows=await search('copy the shortcut list');
 assert.ok(rows.some(r=>/Copy the shortcut list/.test(r)),'the finder lists the copy chip: '+JSON.stringify(rows.slice(0,4)));
 assert.equal(await p.evaluate(()=>document.getElementById('scBox').open),false,'the shortcut sheet starts folded');
 await p.keyboard.press('Enter');
 await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>{const d=document.getElementById('vpPal');return !!(d&&d.open);}),false,'picking a row closes the finder');
 assert.equal(await p.evaluate(()=>document.getElementById('scBox').open),true,'and unfolds the sheet the chip lives in');
 const box=await p.evaluate(()=>{const b=document.getElementById('scCopyBtn');const r=b.getBoundingClientRect();return {h:r.height,w:r.width};});
 assert.ok(box.h>0&&box.w>0,'the chip is on screen after the jump');
 await lang(1);
 const hi=await search('सूची कॉपी');
 await p.keyboard.press('Escape');
 assert.ok(hi.some(r=>/शॉर्टकट सूची कॉपी करें/.test(r)),'and the row reads in Hindi: '+JSON.stringify(hi.slice(0,4)));
 assert.deepEqual(errors,[]);
 console.log('PASS the feature finder finds the copy chip and opens the sheet');
});
