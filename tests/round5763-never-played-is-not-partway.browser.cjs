const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5763: a picked file whose tail is missing, opened by seeking straight into the missing
// part, has never played. The card called it "This source stopped partway ... damaged or
// incomplete" while the line right above it said "This source has not played yet" - it cannot
// have stopped partway if it never started. The player exposes whether the source has played
// (round 7596, data-hasplayed), so the card can tell the two apart without guessing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-never5763-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const cutPath=path.join(dir,'cut.mp4'); fs.writeFileSync(cutPath,part);
const PANELPART='This source stopped partway. The file looks damaged or incomplete, so try another copy.';
const PANELDECODE='This source could not be decoded. Try another format or another copy of the file.';
const dump=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');const g=id=>{const e=document.getElementById(id);return e?e.textContent.trim():null;};
 return {t:+v.currentTime.toFixed(2),err:v.error&&v.error.code,hp:v.dataset.hasplayed,pos:g('recoveryPosition346'),card:g('recoveryMsg346')};});
await p.setInputFiles('#lpFile',cutPath);
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=1,null,{timeout:15000});
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=6.5;});
await p.waitForTimeout(2500);
const s=await dump();
console.log('A after-seek',JSON.stringify(s));
assert.equal(s.hp,'no','the source never played, so the player should say so');
assert.ok(s.err,'seeking into the missing part should raise a media error');
assert.equal(s.pos,'This source has not played yet','position line should say the source has not played');
assert.equal(s.card,PANELDECODE,'a source that never played cannot have stopped partway: '+s.card);
assert.ok(!/stopped partway/i.test(s.card),'card must not say it stopped partway: '+s.card);
assert.equal(errors.length,0,'page errors: '+JSON.stringify(errors));
console.log('round5763 ok');
});
