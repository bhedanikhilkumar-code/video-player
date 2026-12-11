// The subtitle shift stops at one minute either way, but pressing +0.5 s at the ceiling said
// nothing about the limit - it re-ran the same status line, so the ceiling looked like a stuck
// button. The row now says the timing is at its limit and the chip marks itself aria-disabled.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const val=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim());
 const msg=()=>p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent.trim());
 const plus=()=>p.evaluate(()=>{Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()==='+0.5 s')[0].click();});
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
 await p.waitForTimeout(400);
 assert.equal(await val(),'0.0 s','the shift starts at zero, written the way the row writes zero');
 await p.evaluate(()=>{const b=Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()==='+0.5 s')[0];for(let i=0;i<120;i++)b.click();});
 await p.waitForTimeout(300);
 assert.equal(await val(),'+60.0 s','the shift reaches its one-minute ceiling');
 await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()==='+0.5 s')[0].click());
 await p.waitForTimeout(200);
 assert.match(await msg(),/^The subtitle timing is already at its limit\. \(\+60\.0 s\)$/,'pressing past the ceiling explains it instead of repeating the same shift');
 assert.equal(await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()==='+0.5 s')[0].getAttribute('aria-disabled')),'true','the chip that cannot go further says so');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false');
 await p.waitForTimeout(700);
 assert.match(await msg(),/^सबटाइटल का समय अपनी सीमा पर है\. \(\+60\.0 s\)$/,'and the limit line reads in Hindi too');
 await p.evaluate(()=>document.getElementById('lpSubSyncReset').click());
 await p.waitForTimeout(300);
 assert.equal(await val(),'0.0 s','Reset still clears the shift');
 assert.equal(await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()==='+0.5 s')[0].getAttribute('aria-disabled')),'false','and unmarks the chip');
 assert.match(await msg(),/^पहले सबटाइटल फ़ाइल लोड करें/,'with no subtitle loaded the line goes back to the load-first hint, in Hindi');
 assert.deepEqual(errors,[]);
 console.log('PASS the subtitle shift says when it is at its limit');
});
