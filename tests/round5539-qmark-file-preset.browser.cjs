// With a device file open, ? is the file player's sound preset key (row sc45). The
// Keyboard shortcuts sheet opened on the same press, so one ? changed the sound and
// covered the screen with the list, which then held the focus.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const pressed=()=>p.evaluate(()=>[...document.querySelectorAll('#lpEqPresets .chip')].map(c=>c.getAttribute('aria-pressed')).join(','));
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 assert.equal(await pressed(),'true,false,false,false','the file player starts on Flat');
 await p.keyboard.press('?');
 await p.waitForTimeout(500);
 assert.equal(await pressed(),'false,true,false,false','? moves to the next sound preset');
 assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),false,'? with a file open leaves the shortcuts sheet closed');
 await p.keyboard.press('?');
 await p.waitForTimeout(500);
 assert.equal(await pressed(),'false,false,true,false','a second ? reaches the file again');
 assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),false,'and still leaves the sheet closed');
 // With no file in front the sheet still opens and closes on ?.
 await p.locator('#lpClear').click().catch(async()=>{await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.removeAttribute('src');v.load();v.hidden=true;});});
 await p.waitForFunction(()=>document.getElementById('lpVideo').hidden===true,null,{timeout:8000});
 await p.keyboard.press('?');
 await p.waitForFunction(()=>!!document.getElementById('scHelpOverlay'),null,{timeout:5000});
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!document.getElementById('scHelpOverlay'),null,{timeout:5000});
 assert.deepEqual(errors,[]);
 console.log('PASS ? keeps the file player sound preset and the shortcuts sheet apart');
});
