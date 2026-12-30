// The shortcut sheet listed the app's own keys and left out the keys the reader added, so the
// one place to look a shortcut up was the one place their own keys were missing.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const row=()=>p.evaluate(()=>{const e=document.getElementById('scOwnKeys5915');return e?e.textContent.replace(/\s+/g,' ').trim():'';});
 const sheet=()=>p.evaluate(()=>!!document.getElementById('scHelpOverlay'));
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(500);}};
 await p.keyboard.press('?'); await p.waitForTimeout(400);
 assert.ok(await sheet(),'the sheet opens');
 assert.equal(await row(),'','with no keys of your own the sheet has no row for them');
 await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='mute';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200); await p.keyboard.press('!'); await p.waitForTimeout(300);
 await p.keyboard.press('?'); await p.waitForTimeout(400);
 assert.match(await row(),/! = Mute/,'the sheet lists the key the reader added');
 assert.ok(!/×/.test(await row()),'without the remove mark');
 await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 await lang(1);
 await p.keyboard.press('?'); await p.waitForTimeout(400);
 assert.match(await row(),/अपनी शॉर्टकट कीज़|अपनी कीज़|अपनी/, 'the row label reads in Hindi');
 assert.deepEqual(errors,[]);
 console.log('PASS the shortcut sheet lists the reader\'s own keys');
});
