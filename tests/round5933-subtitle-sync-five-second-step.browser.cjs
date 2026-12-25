// The sync row stepped 0.5 s at a time, so a file ten seconds out took twenty taps. A pair of 5-second
// chips either side does the big correction, and the 0.5 s chips finish it off.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const val=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim());
 const click=(id,n)=>p.evaluate(([id,n])=>{const b=document.getElementById(id);for(let i=0;i<n;i++)b.click();},[id,n]);
 const clickText=(txt,n)=>p.evaluate(([txt,n])=>{const b=Array.prototype.filter.call(document.querySelectorAll('#lpSubSync button'),x=>x.textContent.trim()===txt)[0];for(let i=0;i<n;i++)b.click();},[txt,n]);
 // Round 9159: this pin drove the row with no subtitle loaded. Since rounds 8101 and 8120 the row reads
 // the playing video's track, so with no file its chips answer "Load a subtitle file first" and nothing
 // moves. It loads a video and a track first now - the state the chips are for.
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles(require('node:path').join(__dirname,'round6010-hindi.vtt'));
 await p.waitForTimeout(1200);
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
 await p.waitForTimeout(400);
 assert.ok(await p.evaluate(()=>!!document.getElementById('lpSubPlus5')&&!!document.getElementById('lpSubMinus5')),'the row has the 5-second chips');
 await click('lpSubPlus5',1);
 assert.equal(await val(),'+5.0 s','one tap moves five seconds');
 await click('lpSubPlus5',1);
 await clickText('+0.5 s',1);
 assert.equal(await val(),'+10.5 s','the fine chip still steps half a second on top');
 await click('lpSubMinus5',2);
 assert.equal(await val(),'+0.5 s','and five-second chips step back');
 await click('lpSubMinus5',13);
 assert.equal(await val(),'-60.0 s','the ceiling is the same one minute');
 assert.equal(await p.evaluate(()=>document.getElementById('lpSubMinus5').getAttribute('aria-disabled')),'true','and the chip that cannot go further says so');
 await p.evaluate(()=>document.getElementById('lpSubSyncReset').click());
 await p.waitForTimeout(200);
 assert.equal(await val(),'0.0 s','Reset still clears it');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(700);
 assert.match(await p.evaluate(()=>document.getElementById('lpSubPlus5').getAttribute('aria-label')),/उपशीर्षक 5 सेकंड बाद/,'the new chip is labelled in Hindi, worded like the 0.5 s chips');
 assert.deepEqual(errors,[]);
 console.log('PASS the subtitle sync row has a five-second step');
});
