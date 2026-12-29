// The watch-time note under Watch stats stayed English in Hindi and Gujarati: its translation row
// pointed at "#statsList + p.hint", which stopped being that note when the stats list got its own
// status line in between, so the Hindi text landed on an empty hidden element.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const note=()=>p.evaluate(()=>{const e=document.getElementById('statsTimeNote');if(!e)return null;const r=e.getBoundingClientRect();return {t:e.textContent.trim(),shown:r.width>2&&r.height>2};});
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(500);}};
 await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
 await p.waitForTimeout(300);
 const en=await note();
 assert.ok(en,'the watch-time note exists and can be translated');
 assert.equal(en.t,'Counts watch time while a video plays. On this device only.','it reads in English first');
 assert.ok(en.shown,'and it is on screen');
 await lang(1);
 const hi=await note();
 assert.equal(hi.t,'वीडियो चलते समय देखने का समय गिनता है. सिर्फ इसी डिवाइस पर.','the note reads in Hindi');
 assert.ok(hi.shown,'and is still on screen');
 await lang(1);
 const gu=await note();
 assert.equal(gu.t,'વીડિયો ચાલે ત્યારે જોવાનો સમય ગણે છે. ફક્ત આ ડિવાઇસ પર.','the note reads in Gujarati');
 await lang(1);
 assert.equal((await note()).t,'Counts watch time while a video plays. On this device only.','and back in English');
 assert.deepEqual(errors,[]);
 console.log('PASS the watch-time note under Watch stats reads in Hindi and Gujarati');
});
