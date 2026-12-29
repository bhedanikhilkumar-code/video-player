// A letter can be bound like any other key: the binding takes over from the built-in and
// survives a reload. The guard that keeps shortcuts out of text fields is what makes that
// safe, so the test types the bound letter into a field and checks nothing fired.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,open,pref,errors})=>{
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='mute';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200);
 await p.keyboard.press('k'); await p.waitForTimeout(400);
 assert.equal(((await pref()).xkeys280||{}).mute,'k','a letter can be bound');
 assert.match(await toastText(),/also runs Play or pause/,'and the note names the shortcut it takes over');
 const paused0=await p.evaluate(()=>lpVideo.paused);
 await p.keyboard.press('k'); await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>lpVideo.muted),true,'the bound key mutes the file');
 assert.equal(await p.evaluate(()=>lpVideo.paused),paused0,'and does not play or pause it');
 // the guard: typing the bound letter into a text field must not run the action
 // A plain text field on the page, the same shape as the app's own search and time boxes.
 await p.evaluate(()=>{const i=document.createElement('input');i.type='text';i.id='guardField5914';i.style.cssText='position:fixed;left:0;top:0;z-index:99999';document.body.appendChild(i);i.focus();});
 await p.waitForTimeout(200);
 await p.keyboard.type('k'); await p.waitForTimeout(400);
 assert.equal(await p.locator('#guardField5914').inputValue(),'k','the letter reaches the field');
 assert.equal(await p.evaluate(()=>lpVideo.muted),true,'and the bound action did not run while typing');
 await boot();
 assert.equal(((await pref()).xkeys280||{}).mute,'k','the letter binding survives a reload');
 assert.deepEqual(errors,[]);
 console.log('PASS a letter can be bound, it stays out of text fields, and it survives a reload');
});
