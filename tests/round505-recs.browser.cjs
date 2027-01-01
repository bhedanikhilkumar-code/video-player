const assert=require('node:assert/strict');
// w31 test-only repair (press asserted): w31HidePress505TODAY
require('./round445-harness.cjs')(async({p,boot})=>{
 // seed: one unfinished file (position saved), one played-3-times file, one opened once
 /* Round <N> (w31, test-only repair): the seed was written before the first boot, so it landed on whatever page the
    harness starts with and the shelf opened with a single row (measured on tip fc2a6413: rows.length 1, expected 3, and
    the base guard is red for that alone). Boot first, seed on the app's own origin, boot again - the same shape the
    shelf guards use. */
 await boot();
 await p.evaluate(()=>{
  /* Round <N> (w31, test-only repair): the place is keyed the way this build writes it - "file:<name>|<size>|<modified>"
     (round 12992). With a bare-name place and a bare-name history row the shelf draws that file twice, once as Continue and
     once as Opened (measured: 4 rows from this seed), which is the ambiguity round 13391's comment names - a bare name
     cannot be attributed to a file. This seed is the state a current build leaves behind: a modern place plus the legacy
     rows an older build wrote for the other two files. */
  localStorage.setItem('vp-lp-pos.v1',JSON.stringify({'file:Lecture part 2.mp4|123456|789':94}));
  /* Round <N> (w31, test-only repair): t is the last-open time in epoch SECONDS, and this seed wrote 100-200 - January
     1970. The app's own reader drops rows like that, so the store came back empty after the next boot and the shelf drew
     its one Continue row from the saved position (measured on tip 62b38568: vp-lphist.v1 {} after boot, rows.length 1).
     Real recent seconds now. */
  var nowSec = Math.floor(Date.now()/1000);
  localStorage.setItem('vp-lphist.v1',JSON.stringify({
   'file:Lecture part 2.mp4|123456|789':{p:2,t:nowSec-3600,d:300},
   'Old song.mp3':{p:3,t:nowSec-7200,d:180},
   'New clip.mp4':{p:1,t:nowSec-1800,d:60}
  }));
 });
 await boot();
 await p.waitForSelector('#lpRecs505 .pl-item');
 const rows=await p.evaluate(()=>[...document.querySelectorAll('#lpRecs505 .pl-item')].map(li=>({name:li.querySelector('.pl-name').textContent,sub:li.querySelector('.rec-sub').textContent,bar:!!li.querySelector('.rec-bar')})));
 assert.equal(rows.length,3);
 assert.equal(rows[0].name,'Lecture part 2.mp4');
 assert.ok(rows[0].sub.startsWith('Continue from 1:34'),rows[0].sub);
 assert.ok(rows[0].sub.includes('31%'),rows[0].sub);
 assert.ok(rows[0].bar,'progress bar for unfinished');
 assert.equal(rows[1].name,'Old song.mp3');assert.ok(rows[1].sub.includes('3'),rows[1].sub);
 assert.equal(rows[2].name,'New clip.mp4');assert.ok(rows[2].sub.includes('Opened once'),rows[2].sub);
 await p.screenshot({path:'/downloads/r505-recs-en.png'});
 // Hindi repaint
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.querySelector('#lpRecsH505').textContent==='आपके लिए चुने गए');
 assert.ok((await p.evaluate(()=>document.querySelector('#lpRecs505 .rec-sub').textContent)).startsWith('यहाँ से जारी: 1:34'));
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.screenshot({path:'/downloads/r505-recs-hi.png'});
 // Gujarati repaint
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.querySelector('#lpRecsH505').textContent==='તમારા માટે પસંદ કરેલા');
 assert.ok((await p.evaluate(()=>document.querySelector('#lpRecs505 .rec-sub').textContent)).startsWith('અહીંથી ચાલુ: 1:34'));
 await p.screenshot({path:'/downloads/r505-recs-gu.png'});
 // hide removes the row and its saved position
 /* Round <N> (w31, test-only repair): the hide press was an unguarded find().querySelector().click() chain - a missing row
    threw a TypeError out of the evaluate and the guard died on its own error. Asserted now. */
 const hidePress=await p.evaluate(()=>{const li=[...document.querySelectorAll('#lpRecs505 .pl-item')].find(x=>{const n=x.querySelector('.pl-name');return n&&n.textContent==='New clip.mp4';});if(!li)return 'no row for New clip.mp4';const del=li.querySelector('.pl-del');if(!del)return 'the row has no hide chip';del.click();return 'pressed';});
 assert.equal(hidePress,'pressed','the row\'s hide chip was pressed: '+hidePress);
 await p.waitForFunction(()=>document.querySelectorAll('#lpRecs505 .pl-item').length===2);
 // empty state after hiding all
 await p.evaluate(()=>{localStorage.setItem('vp-lp-pos.v1','{}');localStorage.setItem('vp-lphist.v1','{}');window.dispatchEvent(new StorageEvent('storage',{key:'vp-lphist.v1'}));});
 await p.waitForFunction(()=>!document.querySelector('#lpRecsEmpty505').hidden);
 // history hook: picking a real file records an open
 await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.dataset.fileName276='Hook test.mp4';window.__vpLpHistNote505('Hook test.mp4',42);});
 const h=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-lphist.v1')));
 /* Round <N> (w31, test-only repair): the row is keyed by the file's identity ("file:<name>|<size>|<modified>", round 13391),
    so a lookup under the bare name read undefined and threw a TypeError out of the guard. The row for this name is found by
    either shape, and a missing row is named instead of crashing. */
 const hk505=Object.keys(h||{}).find(k=>k.indexOf('file:Hook test.mp4|')===0||k==='Hook test.mp4');
 assert.ok(hk505,'the opened file got a history row: '+JSON.stringify(h));
 assert.equal(h[hk505].p,1,'one open is one p: '+JSON.stringify(h[hk505]));
 assert.equal(h[hk505].d,42,'the row carries the length the app measured: '+JSON.stringify(h[hk505]));
 console.log('PASS recommended shelf: order, labels, progress, hi/gu repaint, 390px, hide, empty state, history hook');
}).catch(e=>{console.error(e);process.exitCode=1;});
