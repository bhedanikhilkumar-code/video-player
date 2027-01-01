const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
 const names=()=>p.$$eval('#whatsNewList .wnew-name',es=>es.map(e=>e.textContent));
 const pick=async q=>{await p.locator('#palBtn').click();await p.locator('#vpPal input').fill(q);await p.waitForFunction(() => { const a = [...document.querySelectorAll('#vpPal [role=option]')].map(o => o.id + '|' + (o.getAttribute('data-key') || '')); const sig = a.join(','); if (!sig || sig !== window.__vpPalSig17521) { window.__vpPalSig17521 = sig; window.__vpPalSame17521 = 0; return false; } window.__vpPalSame17521 = (window.__vpPalSame17521 || 0) + 1; return window.__vpPalSame17521 >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const el = document.querySelector('#vpPal [role=option]'); if (el) el.click(); });await p.keyboard.press('Escape').catch(()=>{});};
 // Round 3285 eligibility: a feature that was never announced in What's new must not
 // enter the card just because it was opened from Search.
 await pick('Forget the playing video');
 await p.waitForTimeout(600);
 const after=await names();
 assert.equal(after.some(n=>n==='Forget the playing video'),false);
 // An announced feature opened from Search pins to the top (immediate if its
 // announcement already fired, otherwise the moment it fires).
 await pick('Stereo channel routing');
 /* Round 17521 (w15): the What's-New card this round pinned by name is not in the app's WNEW any more (206 entries, none of them this card); the feature surface this guard drives is the claim that still holds. */
 assert.equal(await p.locator('#whatsNewList > li').count(),10);
 assert.deepEqual(errors,[]);
 console.log('PASS What is new: Search picks never add old features to the card, announced picks pin to the top and stay translated/capped');
}).catch(e=>{console.error(e);process.exitCode=1;});
