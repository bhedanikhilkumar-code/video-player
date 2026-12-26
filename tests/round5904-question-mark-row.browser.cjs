// The shortcut list gave ? two different jobs without saying which one wins: the sheet, and
// with a file open the next sound preset. With a file open the preset wins and the sheet stays
// shut, so the row now says so, and this test holds the row to what the key really does.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const row=()=>p.evaluate(()=>document.getElementById('sc8').textContent.replace(/\s+/g,' ').trim());
 const toastText=()=>p.evaluate(()=>{const t=document.querySelector('.vp-toast,#vpToast,.toast');return t?t.textContent.trim():'';});
 const sheet=()=>p.evaluate(()=>!!document.getElementById('scHelpOverlay'));
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(500);}};
 assert.match(await row(),/no video open/,'the row says when the sheet opens');
 await p.keyboard.press('?'); await p.waitForTimeout(400);
 assert.ok(await sheet(),'with nothing open ? opens the sheet, as the row says');
 await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 assert.equal(await sheet(),false,'and Escape closes it');
 await lang(1); assert.match(await row(),/कोई वीडियो खुला न हो/,'the caveat is in Hindi too');
 await lang(1); assert.match(await row(),/વીડિયો ખુલ્લો ન હોય/,'and in Gujarati');
 await lang(1);
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.waitForTimeout(300);
 await p.keyboard.press('?'); await p.waitForTimeout(500);
 assert.equal(await sheet(),false,'with a file open ? does not open the sheet');
 assert.match(await toastText(),/Flat|Bass|Vocal|Treble/,'it moves to the next sound preset instead');
 assert.deepEqual(errors,[]);
 console.log('PASS the ? row tells the truth about which job the key does');
});
