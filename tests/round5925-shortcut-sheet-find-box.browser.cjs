// The shortcut list is long enough that finding one key meant reading the whole sheet. A box above
// the list narrows it as you type, in the page's language, and the copy chip copies what is left.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const vis=()=>p.evaluate(()=>Array.prototype.map.call(document.querySelectorAll('#scBox ul li'),li=>({t:li.textContent.replace(/\s+/g,' ').trim(),h:!!li.hidden})));
 const type=async(q)=>{await p.locator('#scFind').fill(q);await p.waitForTimeout(250);};
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__copied=String(t);return Promise.resolve();}},configurable:true});});
 await p.waitForTimeout(300);
 assert.ok(await p.evaluate(()=>!!document.getElementById('scFind')),'the sheet has a find box');
 assert.equal(await p.evaluate(()=>document.getElementById('scFind').getAttribute('placeholder')),'Find a shortcut','and it says what it is for');
 const all=(await vis()).length;
 await type('30');
 const rows=await vis();
 const want=rows.filter(r=>r.t.toLowerCase().includes('30'));
 assert.ok(want.length>0&&want.length<all,'typing narrows the list ('+want.length+' of '+all+')');
 assert.deepEqual(rows.filter(r=>!r.h).map(r=>r.t),want.map(r=>r.t),'and only the matching rows are left');
 // The copy chip copies what the box left, so pasting into a note gives just those keys.
 await p.evaluate(()=>{window.__copied=null;document.getElementById('scCopyBtn').click();});
 await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
 const copied=await p.evaluate(()=>window.__copied);
 assert.equal(copied.split('\n\n')[1].split('\n').length,want.length,'the copy holds only the rows the box left');
 const told=want.length===1?'Copied 1 matching shortcut.':'Copied '+want.length+' matching shortcuts.';
 assert.equal(await p.evaluate(()=>document.getElementById('scCopyMsg').textContent.trim()),told,'and says how many, and that they are the matching rows');
 await type('zzzznothing');
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),false,'an empty result says so instead of a blank list');
 assert.equal((await vis()).filter(r=>!r.h).length,0,'with no rows left');
 await type('');
 assert.equal((await vis()).filter(r=>!r.h).length,all,'clearing the box brings the whole list back');
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),true,'and the empty note goes away');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(800);
 assert.equal(await p.evaluate(()=>document.getElementById('scFind').getAttribute('placeholder')),'शॉर्टकट खोजें','the find box asks in Hindi');
 await p.locator('#scFind').fill('सेकंड');
 await p.waitForTimeout(300);
 assert.ok((await vis()).some(r=>!r.h&&r.t.includes('सेकंड')),'and searching Hindi words finds the Hindi rows');
 assert.deepEqual(errors,[]);
 console.log('PASS the shortcut sheet has a working find box');
});
