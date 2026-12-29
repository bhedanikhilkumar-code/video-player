// Parallel transcripts used the same "{n} lines" line as the reader, so one source line
// read "1 lines · page 1 of 1" there too.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const A='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nAlpha\n';
 const B='WEBVTT\n\n00:00:01.500 --> 00:00:02.500\nUno\n\n00:00:05.200 --> 00:00:06.000\nDos\n';
 await p.locator('#trFile261').setInputFiles({name:'a1.vtt',mimeType:'text/vtt',buffer:Buffer.from(A)});
 await p.waitForTimeout(500);
 await p.locator('#paFile262').setInputFiles({name:'b.vtt',mimeType:'text/vtt',buffer:Buffer.from(B)});
 await p.waitForTimeout(900);
 assert.equal(await p.evaluate(()=>document.getElementById('paMsg262').textContent),'1 line · page 1 of 1','one source line reads "1 line"');
 const A2='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nAlpha\n\n00:00:05.000 --> 00:00:07.000\nBeta\n';
 await p.locator('#trFile261').setInputFiles({name:'a2.vtt',mimeType:'text/vtt',buffer:Buffer.from(A2)});
 await p.waitForTimeout(800);
 assert.equal(await p.evaluate(()=>document.getElementById('paMsg262').textContent),'2 lines · page 1 of 1','two source lines keep the plural');
 assert.deepEqual(errors,[]);
 console.log('PASS parallel transcripts say "1 line" for a single source line');
});
