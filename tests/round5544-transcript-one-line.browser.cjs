// The transcript reader's status line read "1 lines · page 1 of 1" for a single line.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const one='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nOnly line\n';
 await p.locator('#trFile261').setInputFiles({name:'one.vtt',mimeType:'text/vtt',buffer:Buffer.from(one)});
 await p.waitForFunction(()=>{const s=document.getElementById('edCue262');return s&&s.options.length===1;});
 assert.equal(await p.evaluate(()=>document.getElementById('trStatus261').textContent),'1 line · page 1 of 1','a single line reads "1 line"');
 const two='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nFirst\n\n00:00:04.000 --> 00:00:06.000\nSecond\n';
 await p.locator('#trFile261').setInputFiles({name:'two.vtt',mimeType:'text/vtt',buffer:Buffer.from(two)});
 await p.waitForFunction(()=>{const s=document.getElementById('edCue262');return s&&s.options.length===2;});
 assert.equal(await p.evaluate(()=>document.getElementById('trStatus261').textContent),'2 lines · page 1 of 1','two lines keep the plural');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(400);
 const hi=await p.evaluate(()=>document.getElementById('trStatus261').textContent);
 assert.match(hi,/2 पंक्तियां/,hi);
 assert.deepEqual(errors,[]);
 console.log('PASS the transcript reader says "1 line" for a single line');
});
