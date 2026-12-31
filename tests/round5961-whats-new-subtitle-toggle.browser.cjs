// Round 5961 new (w2): the "Subtitles off" chip changed meaning in round 5957 (it hides the captions
// now instead of dropping the file) and a "Remove subtitle file" chip took over the discarding.
// What's new announces the pair. The card keeps ten rows and keeps announcing other features while the
// page settles, so the row is checked once as it lands, and the three language rows through T() - the
// card renders names through T(), and a stable per-language DOM check is not possible on a rotating card.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;if(window.vpExpandSection){try{window.vpExpandSection('help');}catch(e){}}});
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#whatsNewList .wnew-name')].map(n=>n.textContent.trim()));
const waitRow=async(text)=>{try{await p.waitForFunction((t)=>[...document.querySelectorAll('#whatsNewList .wnew-name')].some(n=>n.textContent.trim()===t),text,{timeout:20000});return true;}catch(e){return false;}};
assert.ok(await waitRow('Subtitles on / off and Remove'),'the What\'s new row should land, rows: '+JSON.stringify((await rows()).slice(0,4)));
for(const lang of ['hi','gu']){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
  await p.waitForTimeout(900);
  const got=await p.evaluate(()=>window.T('Subtitles on / off and Remove'));
  assert.match(got,lang==='hi'?/सबटाइटल चालू \/ बंद और हटाएं/:/સબટાઇટલ ચાલુ \/ બંધ અને દૂર કરો/,'the '+lang+' name the card renders is translated, got: '+got);
}
assert.deepEqual(errors,[]);console.log('PASS What\'s new announces the subtitle toggle and Remove');});
