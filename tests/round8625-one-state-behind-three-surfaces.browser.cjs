const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8625: the surfaces may use different words, but they must be describing one state.
// Four places in this file build a sentence about a failure - the player line's own chain, the recovery card's
// own chain, the queue module's status strings, and literal toast() calls - and only two sentences are shared
// helpers. Tonight's rounds 8621, 8622 and 8623 were each a case where two of those builders disagreed, so this
// adds one reader, __vpFailState8625(), built only from marks the app already keeps, and holds every surface to
// it. It changes no wording: the line still says "This link stopped partway...", the card still says "This
// source stopped partway...", and the queue keeps its own advice.
// The table driven here, each a real failure: 404, a page served as a video, a zero-byte body, a transfer cut
// at 55% after playing, a host that never answers, and a retry in flight. Each row asserts the resolver's state
// and that both surfaces map to that same state - not to the same sentence.
// Not in the table, by ruling rather than by omission: a reload that fails again. The fact "this failure is the
// reload's" lives only in the card's status sentence, and it stays the card's business. The resolver answers what
// is true about the source, from marks on the element; whether this failure came from a reload is a fact about
// what the app just did - same element, same error code, different history - and putting it on the element would
// make the resolver's answer depend on the app's own past actions. That is the state that starts as one
// assignment and ends with two surfaces disagreeing about whether a retry happened. The condition that would
// change it: if a second surface ever has to say it - the player line or the queue, not only the card - then it
// stops being the card's private knowledge and needs a mark. Today only the card shows retry state, so there is
// nothing that could disagree.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8625-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/hang.mp4',async()=>{await new Promise(()=>{});});
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''}));
await c.route('**/404.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/plain','cache-control':'no-store'},body:'no'}));
await c.route('**/page.mp4',r=>r.fulfill({status:200,headers:{'content-type':'text/html','cache-control':'no-store'},body:'<html>x</html>'}));
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {state:window.__vpFailState8625?window.__vpFailState8625():'(no resolver)',
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    card:document.getElementById('recoveryMsg346').textContent.trim(),
    pos:document.getElementById('recoveryPosition346').textContent.trim(),
    retry:document.getElementById('recoveryRetry346').disabled?'off':'on'};});
// Each surface's known wording, mapped to the state it claims. A sentence the table does not know fails loudly
// rather than being skipped, so new wording has to be added here deliberately.
const claims=s=>{
  if(/came back empty/.test(s)) return 'empty';
  if(/has not sent any media yet/.test(s)) return 'waiting';
  if(/stopped partway|transfer ended before the file did/.test(s)) return 'stopped';
  if(/not a video or audio file/.test(s)) return 'notmedia';
  if(/connection failed/.test(s)) return 'connection';
  if(/Reloading this source/.test(s)) return 'reloading';
  if(/could not be played|could not play|is not supported/.test(s)) return 'unsupported';
  return '(unknown: '+s.slice(0,60)+')';
};
const check=async(label,state)=>{
  const r=await read();
  assert.equal(r.state,state,'the resolver names the state ('+label+': '+r.state+')');
  assert.equal(claims(r.line),state,'the player line describes that same state ('+label+': '+r.line+')');
  assert.equal(claims(r.card),state,'and so does the recovery card ('+label+': '+r.card+')');
  return r;
};
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
const go=async u=>{await p.evaluate(x=>window.vpPlayUrl(x),u);await p.waitForTimeout(700);};
await go('https://q.test/404.mp4'); await p.waitForTimeout(1400); await check('404','unsupported');
await go('https://q.test/page.mp4'); await p.waitForTimeout(1400); await check('page as video','unsupported');
const emptyRow=await (async()=>{await go('https://q.test/empty.mp4'); await p.waitForTimeout(1400); return check('zero bytes','empty');})();
assert.equal(emptyRow.retry,'off','an empty body keeps its Retry off (8622)');
await go('https://q.test/cut.mp4'); await p.waitForTimeout(700);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const cutRow=await check('cut at 55%','stopped');
assert.match(cutRow.pos,/Last good position/,'the cut link still reports the position it reached');
// The reload of a cached link finishes in well under half a second, so the in-flight state is read in the same
// tick the click creates it rather than by sleeping and hoping to catch it.
const reloading=await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();
  return {state:window.__vpFailState8625(),card:document.getElementById('recoveryMsg346').textContent.trim(),
    line:(document.getElementById('lpSessionMsg')||{}).textContent||''};});
assert.equal(reloading.state,'reloading','the resolver knows a reload is in flight ('+reloading.state+')');
assert.equal(claims(reloading.card),'reloading','and the card says so too ('+reloading.card+')');
await p.waitForTimeout(3000);
await go('https://q.test/hang.mp4'); await p.waitForTimeout(11000); await check('never answers','waiting');
console.log('round 8625 ok, console errors:',errors.length);
});
