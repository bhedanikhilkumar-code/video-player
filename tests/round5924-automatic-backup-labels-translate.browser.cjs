// The Automatic backup row is built in script, so its label and chips only translate if the row
// repaints on a language switch. Pinned in Hindi and Gujarati - the two languages the user reads.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const read=()=>p.evaluate(()=>({
   lab:(document.getElementById('autoBkLab296')||{}).textContent||'',
   chips:Array.prototype.map.call(document.querySelectorAll('#autoBkChips296 .chip'),c=>c.textContent.trim())
 }));
 const lang=async()=>{await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(600);};
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
 await p.waitForTimeout(300);
 const en=await read();
 assert.equal(en.lab,'Automatic backup:','the row label is English to start');
 assert.deepEqual(en.chips,['Off','Every week','Every month'],'and the three chips are English');
 await lang();
 const hi=await read();
 assert.equal(hi.lab,'ऑटोमैटिक बैकअप:','the row label follows into Hindi');
 assert.deepEqual(hi.chips,['बंद','हर हफ़्ते','हर महीने'],'and every chip does too');
 await lang();
 const gu=await read();
 assert.equal(gu.lab,'ઑટોમેટિક બેકઅપ:','the row label follows into Gujarati');
 assert.deepEqual(gu.chips,['બંધ','દર અઠવાડિયે','દર મહિને'],'and every chip does too');
 await lang();
 assert.equal((await read()).lab,'Automatic backup:','and back to English');
 assert.deepEqual(errors,[]);
 console.log('PASS the Automatic backup row translates in Hindi and Gujarati');
});
