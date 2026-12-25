// Picking a subtitle file before any video was open dropped it silently: no message, no
// track, and the pick was gone. It now says what to do, in the reader's language.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const msg=()=>p.evaluate(()=>document.getElementById('lpSubMsg').textContent);
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(400);}};
 const vtt={name:'a.vtt',mimeType:'text/vtt',buffer:Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi\n')};
 await p.locator('#lpSubFile').setInputFiles(vtt);
 await p.waitForTimeout(700);
 assert.equal(await msg(),'Load a video first, then add its subtitles.','it says a video is needed first');
 assert.equal(await p.evaluate(()=>document.querySelectorAll('#lpVideo track').length),0,'and adds no track');
 await lang(1);
 await p.locator('#lpSubFile').setInputFiles(vtt);
 await p.waitForTimeout(700);
 assert.equal(await msg(),'पहले वीडियो खोलें, फिर उसके सबटाइटल जोड़ें.','the same note in Hindi');
 // With a video open the normal path still loads the file.
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles(vtt);
 await p.waitForTimeout(700);
 assert.equal(await msg(),'सबटाइटल जुड़ गए: a.vtt','a file still loads once a video is open');
 assert.equal(await p.evaluate(()=>document.querySelectorAll('#lpVideo track').length),1,'and one track is added');
 assert.deepEqual(errors,[]);
 console.log('PASS a subtitle picked with no video says so instead of vanishing');
});
