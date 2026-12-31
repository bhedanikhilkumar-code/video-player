// The caption clip builder's count line read "1 matching of 1 usable lines" when a video
// had one usable caption line. The counts were right; the wording was not.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const v='WEBVTT\n\n00:00:00.500 --> 00:00:01.200\nInside one\n\n00:00:20.000 --> 00:00:22.000\nOutside long\n';
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles({name:'c.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForTimeout(900);
 await p.evaluate(()=>document.getElementById('ccRead501').click());
 await p.waitForTimeout(900);
 const one=await p.evaluate(()=>document.getElementById('ccCount501').textContent);
 assert.match(one,/^1 matching of 1 usable line · /,one);
 assert.doesNotMatch(one,/usable lines/,one);
 assert.match(one,/1 outside this video skipped/,one);
 // Two usable lines keep the plural.
 const two='WEBVTT\n\n00:00:00.400 --> 00:00:01.000\nFirst\n\n00:00:01.200 --> 00:00:01.900\nSecond\n\n00:00:20.000 --> 00:00:22.000\nOutside long\n';
 await p.locator('#lpSubFile').setInputFiles({name:'d.vtt',mimeType:'text/vtt',buffer:Buffer.from(two)});
 await p.waitForTimeout(900);
 await p.evaluate(()=>document.getElementById('ccRead501').click());
 await p.waitForTimeout(900);
 const many=await p.evaluate(()=>document.getElementById('ccCount501').textContent);
 assert.match(many,/usable lines/,many);
 assert.deepEqual(errors,[]);
 console.log('PASS the caption clip count says "1 usable line" for a single line');
});
