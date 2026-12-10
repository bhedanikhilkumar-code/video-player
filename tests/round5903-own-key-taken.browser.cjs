// A key the reader binds is theirs. It used to be accepted, announced and stored while the
// app's own shortcut on that key ran first ("! for mute" ran the music visualizer), and
// refusing it instead left the row useless with a video open. Now the binding takes over,
// the note names the shortcut it replaces, and removing the binding gives it back.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,pref,errors})=>{
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 const arm=async(act)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(200);};
 const viz=()=>p.evaluate(()=>{const b=document.getElementById('lpVizBtn');return b?b.getAttribute('aria-pressed'):'none';});
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false');await p.waitForTimeout(500);}};
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await arm('mute'); await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal(((await pref()).xkeys280||{}).mute,'!','the key is bound');
 assert.match(await toastText(),/also runs Music visualizer/,'and the note names the shortcut it takes over');
 const vizBefore=await viz();
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 assert.equal(await toastText(),'That action needs a YouTube video.','the reader\'s action answers, not the built-in');
 assert.equal(await viz(),vizBefore,'and the visualizer did not change');
 await p.evaluate(()=>document.querySelector('#xkList280 .chip').click());
 await p.waitForTimeout(300);
 assert.ok(!((await pref()).xkeys280||{}).mute,'the binding can be removed');
 await p.keyboard.press('!'); await p.waitForTimeout(600);
 assert.match(await toastText(),/Visualizer|Flat|Bass|Vocal|Treble/,'removing it gives the built-in back');
 await lang(1);
 await arm('loop'); await p.keyboard.press(';'); await p.waitForTimeout(400);
 assert.match(await toastText(),/पहले से/,'the note reads in Hindi too');
 await lang(1);
 await arm('loop'); await p.keyboard.press(';'); await p.waitForTimeout(400);
 assert.match(await toastText(),/પહેલેથી/,'and in Gujarati');
 assert.deepEqual(errors,[]);
 console.log('PASS a bound key takes over from the built-in and gives it back when removed');
});
