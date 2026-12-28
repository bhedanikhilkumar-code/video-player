// Round 5960 fix (w2): the Y key became a real toggle in round 5957, so the sheet's "subtitles off"
// for Y was half the truth - pressing it again brings the captions back.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
await p.waitForTimeout(300);
const row=()=>p.evaluate(()=>document.getElementById('sc33').textContent.trim());
assert.match(await row(),/subtitles on \/ off/,'the row should name both directions, got: '+await row());
assert.match(await row(),/mono sound/,'and keep the rest of the row');
for(const lang of ['hi','gu']){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
  await p.waitForTimeout(900);
  const t=await row();
  assert.match(t,lang==='hi'?/सबटाइटल चालू \/ बंद/:/સબટાઇટલ ચાલુ \/ બંધ/,'the '+lang+' row should name both directions, got: '+t);
}
assert.deepEqual(errors,[]);console.log('PASS the sheet says subtitles on / off for Y');});
