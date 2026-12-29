// Favourite, watch later, the moments, the at-this-time link and open on YouTube only work on
// a YouTube video, so their chip now carries a "YouTube only" tag: the reader sees it before
// binding and before forgetting, not by pressing a key that does nothing with a file open.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const chip=()=>p.evaluate(()=>{const c=document.querySelector('#xkList280 .chip');return c?{text:c.textContent.trim(),tag:(c.querySelector('.xk-yt-tag')||{}).textContent||''}:'none';});
 const arm=async(act,key)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(200);await p.keyboard.press(key);await p.waitForTimeout(300);};
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(500);}};
 await arm('fav','!');
 const en=await chip();
 assert.equal(en.tag,'YouTube only','a YouTube-only action is tagged on its chip');
 await lang(1);
 const hi=await chip();
 assert.equal(hi.tag,'सिर्फ़ YouTube पर','the tag reads in Hindi');
 await lang(1);
 const gu=await chip();
 assert.equal(gu.tag,'ફક્ત YouTube પર','and in Gujarati');
 // a file-aware action is not tagged
 await p.evaluate(()=>document.querySelector('#xkList280 .chip').click()); await p.waitForTimeout(200);
 await arm('mute','!');
 assert.equal((await chip()).tag,'','a file-aware action carries no tag');
 // the tag fits a 320px screen in all three languages
 await p.setViewportSize({width:320,height:640}); await p.waitForTimeout(300);
 for(const n of [0,1,2]){
   const fit=await p.evaluate(()=>{const l=document.getElementById('xkList280');const c=l.querySelector('.chip');return {chip:Math.round(c.getBoundingClientRect().width),list:l.scrollWidth,box:Math.round(l.getBoundingClientRect().width)};});
   assert.ok(fit.chip<=fit.box+1,'the tagged chip fits a 320px list ('+JSON.stringify(fit)+')');
   await lang(1);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS YouTube-only actions are tagged on their chip, in all three languages');
});
