// A row is gone from the queue and player, so it must take its loaded track with it.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,2));
 const sub=p.locator('#lpSubFile'), note=p.locator('#lpSubMsg');
 await sub.setInputFiles({name:'Opening.srt',mimeType:'text/plain',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:10,000\nCaption\n')});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track') && document.getElementById('lpSubMsg').textContent.includes('Opening.srt'));
 await p.locator('#lpQueue button[data-file-index="0"]').click();
 // Clicking a row reloads it, so attach the track again to the playing instance.
 await p.waitForFunction(()=>!document.getElementById('lpVideo').paused);
 await sub.setInputFiles({name:'Opening.srt',mimeType:'text/plain',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:10,000\nCaption\n')});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track') && document.getElementById('lpSubMsg').textContent.includes('Opening.srt'));
 await p.waitForFunction(()=>Array.from(document.getElementById('lpVideo').textTracks).some(t=>t.mode==='showing'&&Array.from(t.activeCues||[]).some(c=>c.text==='Caption')));
 await p.locator('#lpQueue button[data-file-remove="0"]').click();
 assert.deepEqual(await p.locator('#lpQueue .file-name').allTextContents(),['Middle.mp4']);
 assert.equal(await p.locator('#lpQueue [aria-current=true]').count(),0);
 assert.equal(await p.locator('#lpVideo').getAttribute('src'),null);
 assert.equal(await p.locator('#lpVideo track').count(),0,'the removed file leaves no track on the player');
 assert.equal(await note.textContent(),'','the subtitle line no longer claims the removed file is loaded');
 assert.equal(await sub.evaluate(el=>el.files.length),0,'the subtitle picker no longer holds a file');
 assert.equal(await p.locator('#lpSubOff').isVisible(),false);
 assert.equal(await p.locator('#lpSubRm5958').isVisible(),false);
 assert.equal(await p.locator('#lpSubBtn').isVisible(),false,'the subtitle row is hidden when no file is open');
 assert.equal(await p.locator('#lpVideo').isVisible(),false);
 assert.equal(await p.locator('#lpVideo').evaluate(v=>Array.from(v.textTracks).some(t=>t.mode==='showing'&&t.activeCues?.length)),false,'no native caption remains active');
 assert.equal(await p.locator('#subOv314').isVisible(),false,'no overlay caption bar is visible');
 assert.equal(await p.locator('#lpNext').isEnabled(),true);
 await p.locator('#lpQueue button[data-file-remove="0"]').click();
 assert.equal(await p.locator('#lpQueueWrap').isVisible(),false);
 assert.equal(await p.locator('#lpTotalLine').isVisible(),false);
 assert.equal(await p.locator('#lpPickName').textContent(),'No file chosen');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'lpPickBtn');
 assert.equal(await note.textContent(),'');
 console.log('PASS the playing file takes its track with it; removing the last row leaves the empty picker');
}).catch(e=>{console.error(e);process.exitCode=1;});
