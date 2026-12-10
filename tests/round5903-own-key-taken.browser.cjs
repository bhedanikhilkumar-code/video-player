// The "Your own keys" picker took any punctuation key, including "!", the key its own hint
// recommended, while the app's ! shortcut (music visualizer) already ran on it: it said the
// key worked, stored it, and the key ran the visualizer instead. With a video open it now
// refuses the key and says so; with nothing open it still takes it.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,pref,errors})=>{
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 const arm=async(act)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(200);};
 await arm('mute'); await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal(((await pref()).xkeys280||{}).mute,'!','with no video open a free punctuation key is still accepted');
 await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');delete o.xkeys280;localStorage.setItem('vp-prefs.v1',JSON.stringify(o));});
 await boot();
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await arm('mute'); await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal(await toastText(),'That key is already used by the app.','the app\'s own key is refused, not promised');
 assert.ok(!(((await pref()).xkeys280)||{}).mute,'and nothing is saved for it');
 assert.equal(await p.evaluate(()=>document.getElementById('xkList280').textContent.trim()),'','and no chip is drawn');
 await p.keyboard.press('!'); await p.waitForTimeout(600);
 assert.match(await toastText(),/Visualizer|Flat|Bass|Vocal|Treble/,'the built-in shortcut still owns the key');
 assert.deepEqual(errors,[]);
 console.log('PASS the picker refuses a key the app already uses while a file is open');
});
