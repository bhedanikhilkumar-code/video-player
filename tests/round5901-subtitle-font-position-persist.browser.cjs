// The Subtitle font and Subtitle position chips saved their choice into vp-lp.v1, but the
// loader only read ccSize and ccBg back, so both reset to Default on every reload.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const rows=()=>p.evaluate(()=>({
  font:[...document.querySelectorAll('#lpSubFont356 .chip')].map(c=>c.getAttribute('aria-pressed')).join(','),
  pos:[...document.querySelectorAll('#lpSubPos356 .chip')].map(c=>c.getAttribute('aria-pressed')).join(',')
 }));
 await p.evaluate(()=>{document.querySelectorAll('#lpSubFont356 .chip')[3].click();document.querySelectorAll('#lpSubPos356 .chip')[2].click();});
 await p.waitForTimeout(400);
 assert.deepEqual(await rows(),{font:'false,false,false,true',pos:'false,false,true'},'Monospace and High are chosen');
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.waitForTimeout(600);
 assert.deepEqual(await rows(),{font:'false,false,false,true',pos:'false,false,true'},'both choices survive the reload');
 // And the saved position reaches the cues of a file loaded after the reload.
 const v='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nRaised line\n';
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles({name:'p.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForTimeout(1200);
 const line=await p.evaluate(()=>{const t=document.querySelector('#lpVideo track');if(!t||!t.track||!t.track.cues||!t.track.cues.length)return null;return t.track.cues[0].line});
 assert.equal(line,-8,'the High position is applied to the cues, got '+line);
 assert.deepEqual(errors,[]);
 console.log('PASS subtitle font and position survive a reload and reach the cues');
});
