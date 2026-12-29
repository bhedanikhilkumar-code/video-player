// Mute and loop act on the video element itself, so a key bound to them works with a device
// file too. It used to answer "that action needs a YouTube video" while the file's own M and
// O keys did exactly this.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 const arm=async(act)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(200);};
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await arm('mute'); await p.keyboard.press('!'); await p.waitForTimeout(300);
 await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>lpVideo.muted),true,'a bound mute key mutes the file');
 assert.equal(await toastText(),'Muted','and says so');
 await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>lpVideo.muted),false,'and unmutes it again');
 assert.equal(await toastText(),'Sound on','with the other note');
 await p.evaluate(()=>document.querySelector('#xkList280 .chip').click()); await p.waitForTimeout(300);
 await arm('loop'); await p.keyboard.press(';'); await p.waitForTimeout(300);
 await p.keyboard.press(';'); await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>lpVideo.loop),true,'a bound loop key loops the file');
 assert.equal(await toastText(),'Repeat file: on','and says so');
 await p.keyboard.press(';'); await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>lpVideo.loop),false,'and turns it off again');
 assert.deepEqual(errors,[]);
 console.log('PASS mute and loop work from a bound key with a file open');
});
