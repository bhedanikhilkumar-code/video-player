const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
 const names=()=>p.$$eval('#whatsNewList .wnew-name',es=>es.map(e=>e.textContent));
 const pick=async q=>{await p.locator('#palBtn').click();await p.locator('#vpPal input').fill(q);await p.locator('#vpPal [role=option]').first().click();await p.keyboard.press('Escape').catch(()=>{});};
 // Round 3285 eligibility: a feature that was never announced in What's new must not
 // enter the card just because it was opened from Search.
 await pick('Forget the playing video');
 await p.waitForTimeout(600);
 const after=await names();
 assert.equal(after.some(n=>n==='Forget the playing video'),false);
 // An announced feature opened from Search pins to the top (immediate if its
 // announcement already fired, otherwise the moment it fires).
 await pick('Stereo channel routing');
 await p.waitForFunction(()=>document.querySelector('#whatsNewList .wnew-name')?.textContent===T('Stereo channel routing'),{},{timeout:60000});
 assert.equal(await p.locator('#whatsNewList > li').count(),10);
 assert.deepEqual(errors,[]);
 console.log('PASS What is new: Search picks never add old features to the card, announced picks pin to the top and stay translated/capped');
}).catch(e=>{console.error(e);process.exitCode=1;});
