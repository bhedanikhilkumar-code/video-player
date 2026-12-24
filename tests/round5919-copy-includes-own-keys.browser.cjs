// The copy of the shortcut list took only the app's rows, so pasting it into a note dropped the keys
// the reader had bound themselves - the ones hardest to remember. The copy now ends with them.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(600);}};
 const copy=async()=>{
   await p.evaluate(()=>{window.__copied=null;});
   await p.evaluate(()=>document.getElementById('scCopyBtn').click());
   await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
   return p.evaluate(()=>window.__copied);
 };
 const status=()=>p.evaluate(()=>document.getElementById('scCopyMsg').textContent.trim());
 await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__copied=String(t);return Promise.resolve();}},configurable:true});document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 const rows=await p.evaluate(()=>document.querySelectorAll('#scBox ul li').length);
 const plain=await copy();
 assert.ok(!/Your own keys/.test(plain),'with no keys of your own the copy has no own-keys line');
 assert.equal(await status(),'Copied '+rows+' shortcuts.','the count is the app rows');
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='mute';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200); await p.keyboard.press('!'); await p.waitForTimeout(400);
 const withOwn=await copy();
 assert.match(withOwn,/\nYour own keys: ! = Mute$/,'the copy ends with the key the reader bound');
 assert.equal(await status(),'Copied '+(rows+1)+' shortcuts.','and the count includes that line');
 await lang(1);
 const hi=await copy();
 assert.match(hi,/\nअपनी कीज़: ! = म्यूट$/,'the own-keys line reads in Hindi too');
 assert.match(hi,/सब कुछ खोजें/,'with the rows translated as before');
 assert.deepEqual(errors,[]);
 console.log('PASS the copied shortcut list carries the keys the reader bound');
});
