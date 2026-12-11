const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8657: a file refused at load, inside a queue that has a good file behind it. 5574 and 5779 built the branches
// that offer "Next file" only when there really is one, and 8652 changed which line a file that PLAYED gets; the
// never-played case with a next file present had only ever been driven one file at a time. Driven: an undecodable
// .mp4 first with a good clip behind it, Next, then back.
// Measured and coherent, so this pins it: the line says "This file is not a video or audio file. Choose a media file or
// Next file." and Next is really enabled; the format line and the card say the same thing in their own words; the row
// is marked and stays marked when the good file plays; the position line says it has not played, which is true; and
// coming back to the refused file restores the same sentences.
// The one difference worth recording rather than fixing: the session line is more precise than the format line ("not a
// video or audio file", because 5779 reads the bytes) while the format line stays generic ("damaged, or in a format
// this browser cannot open"). They do not contradict - the format line cannot know why - so it is left as it is.
// Falsified with: the Next-file offer made unconditionally in the bytes-decided branch (5779), which turns the alone
// case red at "and does not offer a next file that does not exist". A first attempt mutated 5574's own next5574 flag
// and stayed green - that flag decides a different sentence, and the not-media line is the one a garbage .mp4 reaches.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8657-'));
const junk=path.join(dir,'junk.mp4'), good=path.join(dir,'good.mp4');
fs.writeFileSync(junk,Buffer.alloc(40000,3));
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),fileErr:t('lpFileErr'),card:t('recoveryMsg346'),cardPos:t('recoveryPosition346'),
    t:Math.round((v.currentTime||0)*10)/10,dur:v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    err:v.error?v.error.code:null,nextDisabled:document.getElementById('lpNext').disabled,
    rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),name:(li.querySelector('.file-name')||{}).textContent||''}))};
});
await p.setInputFiles('#lpFile',[junk,good]);
await p.waitForTimeout(1600);
const refused=await st();
assert.equal(refused.nextDisabled,false,'there is a next file, and Next is enabled ('+refused.nextDisabled+')');
assert.match(refused.session,/not a video or audio file/,'the line says what the bytes say ('+refused.session+')');
assert.match(refused.session,/Next file/,'and offers the next file, which exists ('+refused.session+')');
assert.match(refused.fileErr,/could not be played/,'the format line is up for it ('+refused.fileErr+')');
assert.match(refused.card,/not a video or audio file/,'the card agrees with the line ('+refused.card+')');
assert.match(refused.cardPos,/has not played yet/,'and nothing claims it played ('+refused.cardPos+')');
assert.deepEqual(refused.rows.map(r=>r.mark),[true,false],'only the refused row is marked ('+JSON.stringify(refused.rows.map(r=>r.mark))+')');
// Next: the good file plays, and the refused row keeps its own mark.
await p.evaluate(()=>document.getElementById('lpNext').click());
await p.waitForTimeout(2000);
const moved=await st();
assert.equal(moved.err,null,'the good file has no error ('+moved.err+')');
assert.ok(moved.dur>4,'and really plays ('+moved.dur+'s)');
assert.equal(moved.fileErr,'','the format line is gone with the file it belonged to');
assert.match(moved.session,/good\.mp4/,'the line names the file that is playing ('+moved.session+')');
assert.deepEqual(moved.rows.map(r=>r.mark),[true,false],'the refused row keeps its mark while the other plays ('+JSON.stringify(moved.rows.map(r=>r.mark))+')');
// Back: the refused file says the same things it said before.
await p.evaluate(()=>document.getElementById('lpPrev').click());
await p.waitForTimeout(1800);
const back=await st();
assert.match(back.session,/not a video or audio file/,'coming back restores the line ('+back.session+')');
assert.match(back.fileErr,/could not be played/,'and the format line ('+back.fileErr+')');
assert.equal(back.nextDisabled,false,'with Next still offered ('+back.nextDisabled+')');
// Alone: the same file with nothing behind it must not be told to choose a next file that does not exist.
await p.setInputFiles('#lpFile',[]);
await p.waitForTimeout(150);
await p.setInputFiles('#lpFile',[junk]);
await p.waitForTimeout(1600);
const alone=await st();
assert.equal(alone.nextDisabled,true,'with one file picked there is no next file ('+alone.nextDisabled+')');
assert.match(alone.session,/not a video or audio file/,'the line still says what the bytes say ('+alone.session+')');
assert.doesNotMatch(alone.session,/Next file/,'and does not offer a next file that does not exist ('+alone.session+')');
console.log('round 8657 ok, console errors:',errors.length);
});
