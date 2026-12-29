// Round 6101 fix (w2): "Announce choices to a screen reader" in the single-switch card was read live
// and never saved, so a screen-reader user who turned it on found it off on the next visit. It is a
// saved preference now: it goes back into the box when the card is built.
//
// Round 9069: two sentences here had outlived the decisions they were written for, and the pin was red on
// main because of them. The box now starts ticked (round 9183, so a person who never touched it keeps the
// announcements they had), so "off by default" asserted the opposite of what ships. And round 9017 moved
// the per-move announcement onto the focused Choose button's own name, leaving the live region for the one
// thing the name cannot say - that a press landed - so "scanning still writes the highlighted action into
// the live region" is no longer how it works. The saved-preference half, which is what 6101 was about, is
// unchanged.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const pref=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').switchSpeak431);
const box=()=>p.evaluate(()=>{const b=document.getElementById('switchSpeak431');return b?b.checked:null;});
assert.equal(await box(),true,'ticked by default, so a person who never touched it keeps the announcements');
await p.evaluate(()=>document.getElementById('switchSpeak431').click());
await p.waitForTimeout(250);
assert.equal(await box(),false);
assert.equal(await pref(),false,'turning it off is saved, not just held in the box');
await p.reload({waitUntil:'load'}); await p.waitForTimeout(1400);
assert.equal(await pref(),false);
assert.equal(await box(),false,'it is still off after a reload');
await p.evaluate(()=>document.getElementById('switchSpeak431').click());
await p.waitForTimeout(250);
assert.equal(await pref(),true,'and turning it back on is saved too');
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
// Round 9017: the move is named by the focused Choose button, not repeated in the live region.
const live=await p.evaluate(()=>document.getElementById('switchLive431').textContent.trim());
const says=await p.evaluate(()=>document.getElementById('switchChoose431').textContent.trim());
assert.match(says,/^Choose: /,'scanning names the highlighted action on the focused button: '+says);
assert.equal(live,'','the live region does not repeat the action the button already names');
await p.keyboard.press('Space'); await p.waitForTimeout(300);
const after=await p.evaluate(()=>document.getElementById('switchLive431').textContent.trim());
assert.match(after,/Action chosen/,'and a press is still announced, which is what the box controls: '+after);
await p.evaluate(()=>document.getElementById('switchStop431').click());
assert.deepEqual(errors,[]);
console.log('PASS the switch announcement setting is remembered, and a press is what the box announces: '+after);});
