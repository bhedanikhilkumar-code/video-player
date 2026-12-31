// Next and previous in the queue are the file player's own buttons, so a key bound to them
// works with device files. It used to answer "that action needs a YouTube video".
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const cur=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');return (v.currentSrc||v.src||'').slice(-40)+'|'+(v.dataset.fileName||document.getElementById('lpFileName')?.textContent||'');});
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 const fx=require('./round799-sqrt-fixture.cjs')();
 await p.locator('#lpFile').setInputFiles([fx,{name:'second.wav',mimeType:'audio/wav',buffer:fx.buffer}]);
 await p.waitForTimeout(1200);
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='next';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200);
 await p.keyboard.press('!'); await p.waitForTimeout(300);
 const before=await cur();
 await p.keyboard.press('!'); await p.waitForTimeout(1200);
 const after=await cur();
 assert.notEqual(await toastText(),'That action needs a YouTube video.','it no longer says YouTube is needed');
 assert.notEqual(after,before,'the bound next key moves to the next file');
 assert.deepEqual(errors,[]);
 console.log('PASS a bound next key moves between device files');
});
