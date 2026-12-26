// Full screen needs no YouTube player: a device file has its own full-screen path. A key bound
// to full screen used to be refused with "that action needs a YouTube video".
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate(()=>{window.__fsCalls=[];const o=window.vpEnterFs;window.vpEnterFs=function(el){window.__fsCalls.push(el&&el.id||'none');return o.apply(this,arguments);};});
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='fs';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200);
 await p.keyboard.press('!'); await p.waitForTimeout(300);
 await p.keyboard.press('!'); await p.waitForTimeout(500);
 assert.deepEqual(await p.evaluate(()=>window.__fsCalls),['lpVideo'],'the bound key takes the file full screen');
 assert.notEqual(await toastText(),'That action needs a YouTube video.','and it no longer says YouTube is needed');
 assert.deepEqual(errors,[]);
 console.log('PASS a bound full screen key takes a device file full screen');
});
