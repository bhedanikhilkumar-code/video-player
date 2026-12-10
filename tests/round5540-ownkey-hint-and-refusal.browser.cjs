// The own-keys hint offered "V for mute" as its example, but every letter and digit is
// reserved, so following the hint was refused. A key the picker cannot bind at all (F5)
// was refused with "already used by the app", which is not true.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const hint=await p.evaluate(()=>document.getElementById('xkHint280').textContent);
 assert.doesNotMatch(hint,/V for mute/,hint);
 assert.match(hint,/! for mute/,hint);
 const toastText=async()=>{await p.waitForSelector('#vpToast',{timeout:4000}).catch(()=>{});return p.evaluate(()=>{const t=document.getElementById('vpToast');return t?t.textContent:''});};
 const arm=async()=>{await p.evaluate(()=>{document.getElementById('scBox').open=true;document.getElementById('xkSet280').click();});await p.waitForTimeout(250);};
 // F5 cannot be bound, and must not be called a key the app already uses.
 await arm();await p.keyboard.press('F5');await p.waitForTimeout(400);
 assert.match(await toastText(),/single key/,await toastText());
 // V is reserved, and the honest message says so.
 await arm();await p.keyboard.press('v');await p.waitForTimeout(400);
 assert.match(await toastText(),/already used/,await toastText());
 // The example from the hint really binds.
 await arm();await p.keyboard.press('!');await p.waitForTimeout(400);
 const chips=await p.evaluate(()=>document.getElementById('xkList280').textContent);
 assert.match(chips,/!/,chips);
 assert.deepEqual(errors,[]);
 console.log('PASS own-keys hint names a key that binds and refusals tell the truth');
});
