// The find box on the shortcut sheet is the one way to look up a key without reading the whole list, so it
// belongs in the feature finder like every other control - otherwise searching for it finds nothing.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(700);}};
 const search=async(q)=>{
   await p.keyboard.press('Control+k');
   await p.waitForFunction(()=>{const d=document.getElementById('vpPal');return d&&d.open;}, null,{timeout:5000});
   await p.evaluate(()=>{const i=document.getElementById('vpPalIn');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));});
   await p.keyboard.type(q);
   await p.waitForTimeout(350);
   return p.evaluate(()=>Array.prototype.map.call(document.querySelectorAll('#vpPal .vp-pal-item'),d=>d.textContent.replace(/\s+/g,' ').trim()));
 };
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=false;});
 await p.waitForTimeout(200);
 const rows=await search('find a shortcut');
 assert.ok(rows.some(r=>/Find a shortcut/.test(r)),'the finder lists the box: '+JSON.stringify(rows.slice(0,4)));
 await p.keyboard.press('Enter');
 await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>document.getElementById('scBox').open),true,'picking it opens the sheet it sits in');
 assert.equal(await p.evaluate(()=>{const b=document.getElementById('scFind');const r=b.getBoundingClientRect();return r.width>0&&r.height>0;}),true,'and the box is on screen');
 await lang(1);
 const hi=await search('शॉर्टकट खोजें');
 await p.keyboard.press('Escape');
 assert.ok(hi.some(r=>/शॉर्टकट खोजें/.test(r)),'the row reads in Hindi: '+JSON.stringify(hi.slice(0,4)));
 assert.deepEqual(errors,[]);
 console.log('PASS the feature finder finds the shortcut find box');
});
