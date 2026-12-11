// Round 6101 fix (w2): "Announce choices to a screen reader" in the single-switch card was read live
// and never saved, so a screen-reader user who turned it on found it off on the next visit. It is a
// saved preference now: it goes back into the box when the card is built, and scanning still writes the
// highlighted action into the live region the screen reader reads.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const pref=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').switchSpeak431);
const box=()=>p.evaluate(()=>{const b=document.getElementById('switchSpeak431');return b?b.checked:null;});
assert.equal(await box(),false,'off by default');
await p.evaluate(()=>document.getElementById('switchSpeak431').click());
await p.waitForTimeout(250);
assert.equal(await box(),true);
assert.equal(await pref(),true,'the choice is saved, not just held in the box');
await p.reload({waitUntil:'load'}); await p.waitForTimeout(1400);
assert.equal(await pref(),true);
assert.equal(await box(),true,'it is still on after a reload');
// Round 8516: the clip came from another lane's /tmp, so this could not run anywhere else. It makes
// its own, the way 5737 and 6103 do.
const cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const clip6101=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'r6101-')),'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=6','-c:v','libx264','-preset','ultrafast','-crf','40','-movflags','+faststart','-y',clip6101]);
await p.setInputFiles('#lpFile',clip6101); await p.waitForTimeout(1700);
await p.evaluate(()=>{const c=document.getElementById('switchCard431');if(c&&!c.open)c.open=true;});
await p.waitForTimeout(400);
await p.evaluate(()=>document.getElementById('switchStart431').click());
await p.waitForTimeout(2600);
const live=await p.evaluate(()=>document.getElementById('switchLive431').textContent.trim());
assert.ok(live.length>2,'scanning still announces the highlighted action to the live region: '+live);
await p.evaluate(()=>document.getElementById('switchStop431').click());
assert.deepEqual(errors,[]);
console.log('PASS the switch announcement setting is remembered and still announces: '+live);});
