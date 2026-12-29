const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3471: the skip link is the first control a keyboard reader meets, and it was 42px tall in every
// mode - including Bigger tap targets, which exists to make targets easier to hit. It holds the app's
// 44px line now at every width and in every mode, its label is never clipped, and focusing it still
// brings it fully on screen.
const measure=()=>p.evaluate(()=>{
 const a=document.getElementById('skipLink');
 if(!a)return {missing:true};
 const r=a.getBoundingClientRect(),cs=getComputedStyle(a);
 return {h:Math.round(r.height),w:Math.round(r.width),top:Math.round(r.top),
  clipX:a.scrollWidth-a.clientWidth,clipY:a.scrollHeight-a.clientHeight,
  label:(a.textContent||'').trim(),fs:cs.fontSize,disp:cs.display};
});
for(const [w,h] of [[390,844],[320,568]]){
 await p.setViewportSize({width:w,height:h});
 await p.waitForTimeout(300);
 for(const mode of ['', 'big-tap', 'big-text']){
  await p.evaluate(m=>{document.documentElement.classList.remove('big-tap','big-text');if(m)document.documentElement.classList.add(m);},mode);
  await p.waitForTimeout(250);
  const m=await measure();
  const where=w+'px '+(mode||'normal');
  assert.ok(!m.missing,'the skip link is on the page');
  assert.ok(m.h>=44,'the skip link is '+m.h+'px tall at '+where+', under the app\'s 44px line');
  assert.ok(m.clipX<=1&&m.clipY<=1,'its label is clipped at '+where+' ('+m.clipX+'x'+m.clipY+'px of overflow)');
  assert.ok(m.label.length>3,'it still has its label at '+where);
 }
}
// A fresh page at the narrowest width: the first Tab reaches the skip link and brings it on screen.
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__vpMainOk325);
await p.waitForTimeout(500);
await p.setViewportSize({width:320,height:568});
await p.waitForTimeout(300);
await p.keyboard.press('Tab');
await p.waitForTimeout(350);
const f=await measure();
const vh=await p.evaluate(()=>innerHeight);
assert.equal(await p.evaluate(()=>document.activeElement&&document.activeElement.id),'skipLink','the first Tab does not reach the skip link');
assert.ok(f.top>=0&&f.top+f.h<=vh,'the focused skip link is not fully on screen at 320px: top '+f.top+' height '+f.h+' in '+vh);
assert.deepEqual(errors,[]);
console.log('PASS: the skip link holds 44px or more at 390px and 320px in normal, Bigger tap targets and Larger text, its label is never clipped, and focusing it brings it on screen.');
});
