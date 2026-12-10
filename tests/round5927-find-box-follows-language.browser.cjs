// The find box filtered only while typing, so a word typed before a language switch left the list
// filtered by the old language's rows - stale rows on screen and matching rows still hidden.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const vis=()=>p.evaluate(()=>Array.prototype.map.call(document.querySelectorAll('#scBox ul li'),li=>({t:li.textContent.replace(/\s+/g,' ').trim(),h:!!li.hidden})));
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 await p.locator('#scFind').fill('seconds');
 await p.waitForTimeout(250);
 const en=(await vis()).filter(r=>!r.h);
 assert.ok(en.length>0&&en.length<40,'the English word narrows the list: '+en.length);
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false');
 await p.waitForTimeout(900);
 const hi=await vis();
 const left=hi.filter(r=>!r.h);
 assert.equal(left.length,0,'an English word matches nothing once the list is Hindi: '+JSON.stringify(left.slice(0,3).map(r=>r.t.slice(0,40))));
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),false,'so the empty note shows instead of stale rows');
 await p.locator('#scFind').fill('सेकंड');
 await p.waitForTimeout(300);
 assert.ok((await vis()).some(r=>!r.h&&r.t.includes('सेकंड')),'and a Hindi word filters the Hindi list');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false');
 await p.waitForTimeout(900);
 assert.equal((await vis()).filter(r=>!r.h).length,0,'the same holds going back to English');
 assert.deepEqual(errors,[]);
 console.log('PASS the find box re-filters when the language changes');
});
