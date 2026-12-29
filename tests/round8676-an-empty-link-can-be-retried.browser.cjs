const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8676: a link whose body came back empty had its Retry disabled (8622) on the reasoning that reloading asks the
// same host the same question the app has just watched answer with nothing. For a file that reasoning is now measured
// true (8673: a picked File is a snapshot, the bytes cannot change). For a link it is false in the other direction -
// the bytes behind an address can change, which is the whole reason a link keeps a Retry - so this was the one state
// where retrying was most plausible and the one state where the button was dead.
// The test makes the host answer empty once and a real mp4 the second time, then presses the Retry the card offers. If
// the button were disabled, nothing would happen and the video would stay at error 4; the assertion is that it plays.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8676-'));
const mp4=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',mp4]);
const bytes=fs.readFileSync(mp4);
// The host answers with nothing until the test says otherwise, so the empty state is reached the same way a person
// reaches it. A single-load element can ask more than once for one load (a range probe then the body), so the switch is
// the test's, not a count of requests: what the retry proves is that the ask after it gets a different answer.
let serveBytes=false,requests=0;
await c.route('**/__empty8676.mp4',r=>{requests++;return serveBytes?r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}):r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:''});});
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const h=id=>{const e=document.getElementById(id);return e?!!e.hidden:'(no el)'};
  const d=id=>{const e=document.getElementById(id);return e?!!e.disabled:'(no el)'};
  const v=document.getElementById('lpVideo');
  return {card:t('recoveryMsg346'),line:t('lpSessionMsg'),retryHidden:h('recoveryRetry346'),retryDisabled:d('recoveryRetry346'),
    err:v.error?v.error.code:null,dur:Math.round((v.duration||0)*10)/10,ready:v.readyState,empty:v.dataset.empty8608||'-'};});
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__empty8676.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>/came back empty/i.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
let s=await st();
assert.ok(requests>=1,'the host answered, with nothing ('+requests+')');
assert.equal(s.card,'This link came back empty (0 bytes). Check the address, then retry this source.','the card names what came back and the retry beside it ('+s.card+')');
assert.equal(s.line,'This link came back empty (0 bytes). Check the address, then retry this source.','the player line names it too ('+s.line+')');
assert.doesNotMatch(s.card,/try another link/,'and neither sends the person past a button that now works ('+s.card+')');
assert.equal(s.retryHidden,false,'the card offers the Retry ('+s.retryHidden+')');
assert.equal(s.retryDisabled,false,'and the press is live, because a host can answer differently ('+s.retryDisabled+')');
const asked=requests;
serveBytes=true;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !v.error&&v.readyState>=1&&Number.isFinite(v.duration)&&v.duration>0;},null,{timeout:15000});
await p.waitForTimeout(500);
s=await st();
assert.ok(requests>asked,'the retry asked the host again ('+asked+' -> '+requests+')');
assert.ok(s.dur>4,'and the second answer plays ('+s.dur+'s)');
assert.equal(s.err,null,'with no error left on the element ('+s.err+')');
assert.doesNotMatch(s.line,/came back empty/,'and the empty line steps aside ('+s.line+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8676 ok, console errors:',errors.length);
});
