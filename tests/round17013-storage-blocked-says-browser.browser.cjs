const assert=require('node:assert/strict');
// A browser that will not give the app a store - site storage blocked, or a private window - is not a device with no
// room. Round 16444 gave a failed write its own sentence; this guard holds the save path to the other half: when the
// store itself is missing, say that, and do not send the person off to delete things on a device that has room.
require('./round445-harness.cjs')(async({p,files})=>{
 await p.addInitScript(()=>{ Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true}); });
 await p.reload();
 await p.waitForFunction(()=>document.querySelector('#offlineFiles432'));
 await p.locator('#offlineFiles432').setInputFiles(files[0]);
 await p.waitForFunction(()=>{const s=document.getElementById('offlineStatus432');return s&&s.textContent.trim().length>0;},null, {timeout:20000});
 await p.waitForTimeout(500);
 const st=(await p.locator('#offlineStatus432').textContent()).replace(/\s+/g,' ').trim();
 assert.ok(/not letting the app store files/i.test(st),'the sentence names the browser, not the device: '+st.slice(0,220));
 assert.ok(!/Free some room/i.test(st),'storage blocked is not a full device: '+st.slice(0,220));
 assert.equal(await p.locator('#offlineShelf432 li').count(),0,'nothing partial reaches the shelf');
 const count=(await p.locator('#offlineCount432').textContent()).replace(/\s+/g,' ').trim();
 assert.ok(!/[1-9]/.test(count),'the count line claims nothing was saved: '+count.slice(0,120));
 console.log('PASS a browser with storage blocked says so instead of blaming a full device');
}).catch(e=>{console.error(e);process.exitCode=1});
