const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors,boot})=>{
// Round 3436: choosing a file the browser cannot decode used to be silent - the file name appeared in the
// card, the frame stayed blank, and nothing told the person the file would never play. The failure is now
// shown in a status region (so it is announced too) and clears on the next file that does load.
await p.setViewportSize({width:390,height:844});
const read=()=>p.evaluate(()=>{
 const el=document.getElementById('lpFileErr');
 const v=document.getElementById('lpVideo');
 if(!el) return {missing:true};
 const b=el.getBoundingClientRect();
 const vis=el.checkVisibility?el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):(b.width>0&&b.height>0);
 return {shown:vis&&!el.hidden, text:(el.textContent||'').trim(), role:el.getAttribute('role'),
  h:Math.round(b.height), mediaErr:v&&v.error?v.error.code:null, src:(v&&v.currentSrc||'').slice(0,10)};});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1800);
const good=await read();
assert.ok(!good.missing,'the local-file message region is in the card');
assert.equal(good.shown,false,'nothing is reported for a file that plays (media error '+good.mediaErr+')');
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2500);
const bad=await read();
assert.ok(bad.mediaErr,'the browser really could not decode the file (media error '+bad.mediaErr+')');
assert.equal(bad.shown,true,'the failure is shown instead of the frame staying blank');
assert.ok(bad.text.length>20,'the message says what happened: '+bad.text);
assert.equal(bad.role,'status','the message is a status region, so a screen reader announces it');
assert.ok(bad.h>10,'the message has a laid-out box ('+bad.h+'px)');
const english=bad.text;
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(2000);
const back=await read();
assert.equal(back.shown,false,'the message clears once a file loads again');
// the same message in another language, to prove it goes through the app's translation table
await p.evaluate(()=>{const k='vp-prefs.v1';const v=JSON.parse(localStorage.getItem(k)||'{}');v.lang='hi';localStorage.setItem(k,JSON.stringify(v));});
await boot();
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2500);
const hi=await read();
assert.equal(hi.shown,true,'the failure is shown in Hindi too');
assert.notEqual(hi.text,english,'the message is translated, not left in English ('+hi.text.slice(0,40)+')');
assert.deepEqual(errors,[]);
console.log('PASS An unplayable file now says so ("'+english.slice(0,44)+'..."), clears when a file loads, and is translated');
});
