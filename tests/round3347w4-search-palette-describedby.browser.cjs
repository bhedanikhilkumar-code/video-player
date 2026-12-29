const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.keyboard.press('Control+k');
await p.waitForSelector('#vpPal[open]');
await p.waitForTimeout(600);
const r=await p.evaluate(()=>{
 const i=document.getElementById('vpPalIn');
 const id=i.getAttribute('aria-describedby');
 const el=id?id.split(/\s+/).map(x=>document.getElementById(x)).filter(Boolean):[];
 return {describedby:id,els:el.map(e=>({id:e.id,text:(e.textContent||'').trim(),visible:e.getBoundingClientRect().height>1})),
  placeholder:i.getAttribute('placeholder')};
});
assert.ok(r.describedby,'the filter box points at a description ('+r.describedby+')');
assert.ok(r.els.length,'the description element exists');
assert.ok(/Enter opens/.test(r.els[0].text),'it carries the keyboard instructions ('+r.els[0].text+')');
assert.equal(r.els[0].visible,false,'and it is not painted on screen ('+r.els[0].visible+')');
assert.ok(/Shift\+Enter pins/.test(r.els[0].text),'and it also names the pin shortcut ('+r.els[0].text+')');
const chain=await p.evaluate(()=>{const i=document.getElementById('vpPalIn');
 const ids=(i.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
 return ids.map(id=>{const e=document.getElementById(id);return e?{id,clipped:getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height<=1,text:e.textContent}:null;});});
assert.ok(chain.every(x=>x&&x.clipped),'every described element is present and clipped, not display:none ('+JSON.stringify(chain)+')');
// and the sentence is translated, not left in English for the other two languages
const en=r.els[0].text;
for(const lang of ['hi','gu']){
 await p.evaluate(l=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.lang=l;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));},lang);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(400);
 await p.keyboard.press('Control+k');await p.waitForSelector('#vpPal[open]');await p.waitForTimeout(400);
 const txt=await p.evaluate(()=>{const id=document.getElementById('vpPalIn').getAttribute('aria-describedby');
  return id?document.getElementById(id).textContent.trim():'';});
 assert.ok(txt&&txt!==en,'the description is translated for '+lang+' ('+txt+')');
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
}
assert.deepEqual(errors,[]);
console.log('PASS the palette filter box carries its keyboard instructions as a description ('+r.els[0].text+')');
});
