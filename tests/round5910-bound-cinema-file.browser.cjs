// Cinema mode is a page mode, not a player API, so a key bound to it works with a device file
// in front too. It used to answer "that action needs a YouTube video".
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const on=()=>p.evaluate(()=>{const b=document.getElementById('cinemaBtn');return b?b.getAttribute('aria-pressed'):'none';});
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='cinema';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200);
 const before=await on();
 await p.keyboard.press('!'); await p.waitForTimeout(300);
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 assert.notEqual(await on(),before,'the bound key switches cinema mode on a file');
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 assert.equal(await on(),before,'and switches it back');
 assert.deepEqual(errors,[]);
 console.log('PASS a bound cinema key works with a device file');
});
