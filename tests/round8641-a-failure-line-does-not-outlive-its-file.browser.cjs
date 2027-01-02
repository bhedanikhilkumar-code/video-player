const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8641: the sentence about a file that will not play does not outlive that file. 8640 cleared the
// file-format line when the next file opens; this is the other sentence a local failure can put on the session
// line - the one that names Retry - and the question is whether it survives a change of file, and whether a
// second failing file gets its own words or the first file's.
// The shape this pins, measured before it was written:
//   a sentence that names a control is only honest while that control is on screen, so pressing Play on a file
//   that cannot play opens the recovery card and says so; following that advice answers with the reload that
//   failed rather than the same advice again; a different file that also fails replaces both the sentence and the
//   card's source line with its own name; and a file that plays replaces them with the file line.
// Falsified with, before trusting the green:
//   - the card no longer opened when the line names Retry: step 1 goes red;
//   - the reload-failed branch returning before it says anything: step 2 goes red.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8641-'));
const badA=path.join(dir,'broken-one.mp4'), badB=path.join(dir,'broken-two.mp4'), good=path.join(dir,'good.mp4');
fs.writeFileSync(badA,Buffer.alloc(40000,3));
fs.writeFileSync(badB,Buffer.alloc(60000,5));
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||''):'';};
  const box=document.getElementById('localRecovery346');
  const rt=document.getElementById('recoveryRetry346');
  return {open:!!(box&&box.open),session:t('lpSessionMsg'),src:t('recoverySource346'),msg:t('recoveryMsg346'),
    fileErr:t('lpFileErr'),retryShown:!!(rt&&!rt.hidden&&rt.textContent),cardPos:t('recoveryPosition346')};
});
const pick=async f=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(150);await p.setInputFiles('#lpFile',[f]);};

// 1. A file that cannot play: pressing Play names Retry, so the card that holds Retry is open.
await p.setInputFiles('#lpFile',[badA]);
await p.waitForTimeout(1200);
await p.evaluate(()=>{document.getElementById('lpPlayPauseBtn').click();});
await p.waitForTimeout(900);
const named=await st();
assert.match(named.session,/Use Retry/,'pressing Play on a file that cannot play says what to do ('+named.session+')');
assert.equal(named.open,true,'and the card that holds Retry is open, not a control named from a closed card');
assert.ok(named.retryShown,'the Retry it names is on screen ('+named.retryShown+')');
assert.equal(named.src,'broken-one.mp4','the card names the file by its name, not by an internal address ('+named.src+')');

// 2. Following that advice answers with the reload that failed, not the same advice again.
await p.evaluate(()=>{document.getElementById('recoveryRetry346').click();});
await p.waitForTimeout(2500);
const reloaded=await st();
assert.match(reloaded.session,/reload failed/i,'after Retry the line says the reload failed ('+reloaded.session+')');
assert.doesNotMatch(reloaded.session,/Use Retry/,'and stops telling the person to press the control they just pressed ('+reloaded.session+')');
assert.equal(reloaded.src,'broken-one.mp4','still naming the same file ('+reloaded.src+')');

// 3. A different file that also fails gets its own words, not the first file's.
await pick(badB);
await p.waitForTimeout(1300);
const second=await st();
assert.equal(second.src,'broken-two.mp4','the card names the file that is failing now ('+second.src+')');
assert.doesNotMatch(second.session,/reload failed/i,'and the first file\'s reload failure is not carried over ('+second.session+')');
assert.match(second.session,/not a video or audio file/,'the line describes the file on screen ('+second.session+')');

// 4. A file that plays replaces both with the file line, and the format line is not up.
await pick(good);
await p.waitForTimeout(1600);
const played=await st();
assert.match(played.session,/good\.mp4/,'the session line names the file that is playing ('+played.session+')');
assert.doesNotMatch(played.session,/cannot play|reload failed/i,'and carries nothing from the files that failed ('+played.session+')');
assert.equal(played.src,'good.mp4','the card names the file that is playing ('+played.src+')');
assert.equal(played.fileErr,'','and the could-not-play line is gone');
console.log('round 8641 ok, console errors:',errors.length);
});
