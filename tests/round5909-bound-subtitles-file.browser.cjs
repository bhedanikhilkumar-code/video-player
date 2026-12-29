// Subtitles on / off needs no YouTube player: with a device file the loaded track is switched
// between showing and hidden. A key bound to it used to say YouTube was needed.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const mode=()=>p.evaluate(()=>{const t=lpVideo.textTracks;return t.length?t[0].mode:'none';});
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles({name:'a.vtt',mimeType:'text/vtt',buffer:Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi\n')});
 await p.waitForTimeout(700);
 assert.equal(await p.evaluate(()=>lpVideo.textTracks.length),1,'a subtitle is loaded');
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='cc';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200);
 await p.keyboard.press('!'); await p.waitForTimeout(300);
 const first=await mode();
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 const second=await mode();
 assert.notEqual(second,first,'the bound key switches the captions');
 assert.equal(second,first==='showing'?'disabled':'showing','and switches them back the other way');
 assert.notEqual(await toastText(),'That action needs a YouTube video.','it no longer says YouTube is needed');
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 assert.equal(await mode(),first,'and a third press restores the first state');
 assert.deepEqual(errors,[]);
 console.log('PASS a bound subtitles key toggles captions on a device file');
});
