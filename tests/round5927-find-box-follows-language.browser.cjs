// The find box filtered only while typing, so a word typed before a language switch left the list
// filtered by the old language's rows - stale rows on screen and matching rows still hidden.
// Round 5975 moved this on: the finder also matches each row's English words, so an English word
// typed before a switch now finds the translated rows instead of nothing. What must still hold is
// that the switch re-filters: every visible row is in the new language and the set of rows is the
// same one the word matches.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const vis=()=>p.evaluate(()=>Array.prototype.map.call(document.querySelectorAll('#scBox ul li'),li=>({t:li.textContent.replace(/\s+/g,' ').trim(),h:!!li.hidden})));
 const deva=/[\u0900-\u097F]/;
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 await p.locator('#scFind').fill('volume');
 await p.waitForTimeout(250);
 const en=(await vis()).filter(r=>!r.h);
 assert.ok(en.length>0&&en.length<40,'the English word narrows the list: '+en.length);
 assert.ok(en.every(r=>!deva.test(r.t)),'the English rows are in English');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(900);
 const hi=(await vis()).filter(r=>!r.h);
 assert.equal(hi.length,en.length,'the same rows are still showing after the switch: '+JSON.stringify(hi.map(r=>r.t.slice(0,40))));
 assert.ok(hi.every(r=>deva.test(r.t)),'every visible row was re-filtered into Hindi: '+JSON.stringify(hi.map(r=>r.t.slice(0,40))));
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),true,'the rows that match are there, so no empty note');
 await p.locator('#scFind').fill('सेकंड');
 await p.waitForTimeout(300);
 assert.ok((await vis()).some(r=>!r.h&&r.t.includes('सेकंड')),'and a Hindi word filters the Hindi list');
 await p.locator('#scFind').fill('volume');
 await p.waitForTimeout(300);
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(900);
 const back=(await vis()).filter(r=>!r.h);
 assert.equal(back.length,en.length,'the same rows come back in English');
 assert.ok(back.every(r=>!deva.test(r.t)),'and they are English again: '+JSON.stringify(back.map(r=>r.t.slice(0,40))));
 assert.deepEqual(errors,[]);
 console.log('PASS the find box re-filters when the language changes');
});
