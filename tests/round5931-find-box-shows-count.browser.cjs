// A filter that hides most of the sheet left the reader guessing how much was gone; the count line
// says how many rows are showing out of the whole list, and follows the language.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const cnt=()=>p.evaluate(()=>{const c=document.getElementById('scFindCount');return {hidden:c.hidden,t:c.textContent.replace(/\s+/g,' ').trim()};});
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 assert.ok(await p.evaluate(()=>!!document.getElementById('scFindCount')),'the sheet has a count line');
 assert.equal((await cnt()).hidden,true,'no count while the whole list is showing');
 const total=await p.evaluate(()=>document.querySelectorAll('#scBox ul li').length);
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 const n=await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#scBox ul li'),li=>!li.hidden).length);
 const c=await cnt();
 assert.equal(c.hidden,false,'the count shows while a word is in the box');
 assert.equal(c.t,'Showing '+n+' of '+total+' shortcuts.','and names both numbers');
 await p.locator('#scFind').fill(''); await p.waitForTimeout(250);
 assert.equal((await cnt()).hidden,true,'and goes away when the box is cleared');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(800);
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 assert.equal((await cnt()).t,total+' में से '+n+' शॉर्टकट दिख रहे हैं.','the count reads in Hindi too');
 assert.deepEqual(errors,[]);
 console.log('PASS the find box says how many shortcuts are showing');
});
