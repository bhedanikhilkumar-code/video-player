// Round 5949 fix (w2): the "Nothing to save - the filters hide every video in ..." answers for the
// Watch later, Favourites and history text-file buttons had no hi/gu row. The history one is checked
// on screen: a watched entry under "Only unwatched" leaves the view empty, which is the exact case.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
await p.evaluate(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({hist:[{id:'hist5949a01',title:'one',ts:Date.now()-60000,done:true}],favs:[],queue:[],later:[]}));});
await boot();
await p.evaluate(()=>{var s=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');s.histUnwatched=true;localStorage.setItem('vp-prefs.v1',JSON.stringify(s));});
await boot();
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const KEYS=['Nothing to save - the filters hide every video in Watch later.','Nothing to save - the filters hide every video in Favourites.','Nothing to save - the filters hide every video in history.'];
const got=await p.evaluate((ks)=>ks.map(k=>window.T(k)),KEYS);
KEYS.forEach((k,i)=>{ assert.notEqual(got[i],k,'this key still falls back to English: '+k); assert.match(got[i],/[\u0900-\u097F\u0A80-\u0AFF]/,'translated text expected for: '+k+' got: '+got[i]); });
await p.waitForFunction(()=>document.getElementById('histTxtBtn')!==null);
await p.click('#histTxtBtn');
// Round 9266: this waited for any note to be showing, which was the language chip's own "भाषा: हिंदी" - since
// round 9263 a note waits its turn behind the one on screen, so the answer arrives after that note has had its
// time. It waits for its own answer now, which is also what the assertion below is about.
await p.waitForFunction(()=>{var t=document.getElementById('vpToast');return t&&/सेव करने के लिए कुछ नहीं|સાચવવા માટે કંઈ નથી/.test(t.textContent||'');},null,{timeout:20000});
const msg=(await p.evaluate(()=>document.getElementById('vpToast').textContent)).trim();
assert.match(msg,/सेव करने के लिए कुछ नहीं|સાચવવા માટે કંઈ નથી/,'the on-screen answer is translated, got: '+msg);
assert.deepEqual(errors,[]);console.log('PASS the nothing-to-save answers are translated');});
