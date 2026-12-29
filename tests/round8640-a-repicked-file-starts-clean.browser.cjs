const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8640: a file picked again starts clean. 8627 put the failure mark on the row's own File object and 8638
// stopped a batch from holding the same file twice, so the next question is what the app does when a person
// deliberately re-picks a file that failed. The picker replaces the queue, so the row is a new one whose identity
// key (name|size|lastModified) is the same as the old file's, and two things remember the old file: the failure
// mark and the saved position.
// The shape this pins, measured before it was written:
//   a new row with no inherited mark - a mark on a file the person just chose reads as the app refusing them
//   before they start - while the saved position survives, because that key identifies the content, not the row,
//   and losing it would throw away the time they had already watched.
// The clean-row check reads the queue in the same evaluate that hands the picker the file, so it sees the row as
// it is painted and before the file has had a chance to load. That is deliberate: a mark kept by identity would
// be cleared a moment later by the file loading, so a check made after the load would pass either way.
// Falsified with, before trusting the green:
//   - the mark store keyed by identity instead of by the row's own File object: step 4 goes red;
//   - the resume line in loadedmetadata removed: step 2 goes red.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8640-'));
const clip=path.join(dir,'long.mp4'), twinClip=path.join(dir,'twin-src.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','40','-f','lavfi','-i','sine=frequency=440','-t','40','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',clip]);
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','4','-f','lavfi','-i','sine=frequency=440','-t','4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',twinClip]);
// Two files the app cannot tell apart by its own identity key - same name, same byte size, same last-modified -
// with different content: one plays, one cannot. That is the only way to ask whether a mark follows the identity
// or the row it belongs to.
const bytes=fs.readFileSync(twinClip), L=Math.ceil(bytes.length*1.2);
const good64=Buffer.concat([bytes,Buffer.alloc(L-bytes.length,0)]).toString('base64');
const bad64=Buffer.alloc(L,7).toString('base64');
const twins=await p.evaluate(({good64,bad64})=>{
  const mk=b64=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new File([u],'twin.mp4',{type:'video/mp4',lastModified:1700000000000});};
  window.__tw={good:mk(good64),bad:mk(bad64)};
  return [window.__tw.good.size,window.__tw.bad.size];
},{good64,bad64});
assert.equal(twins[0],twins[1],'the two twin files have the same byte size ('+twins.join(' vs ')+')');
const queue=()=>p.evaluate(()=>[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),name:(li.querySelector('.file-name')||{}).textContent||''})));
// Hands the picker one of the twins and returns the queue as painted by that pick, before any load can land.
const pickTwin=which=>p.evaluate(w=>{
  const dt=new DataTransfer();dt.items.add(window.__tw[w]);
  const inp=document.getElementById('lpFile');inp.files=dt.files;
  inp.dispatchEvent(new Event('change',{bubbles:true}));
  const e=document.getElementById('lpFileErr');
  return {rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),name:(li.querySelector('.file-name')||{}).textContent||''})),
    fileErr:(e&&!e.hidden?e.textContent:'')};
},which);
const st=()=>p.evaluate(()=>{
  const v=document.getElementById('lpVideo'),e=document.getElementById('lpFileErr');
  return {rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),name:(li.querySelector('.file-name')||{}).textContent||''})),
    fileErr:(e&&!e.hidden?e.textContent:''),
    t:v?Math.round((v.currentTime||0)*10)/10:null,
    dur:v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    pos:(()=>{try{return JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');}catch(x){return {};}})(),
    errN:window.__errN||0};
});
// Round 9384: a place is stored with the time of the activity that produced it, so read the number out of
// either shape - a bare number is what every device held before this round.
const numOf=e=>typeof e==='number'?e:(e&&typeof e.t==='number'?e.t:undefined);
const savedFor=(pos,name)=>numOf(Object.keys(pos).filter(k=>k.indexOf(name+'|')===0).map(k=>pos[k])[0]);
// The input is cleared between disk picks because re-assigning the identical file programmatically does not fire
// change; a real pick in the dialog does, and that is the action modelled here.
const repick=async f=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(150);await p.setInputFiles('#lpFile',[f]);};

// 1. Watch a clip partway, then stop: the position is saved for that file's identity.
await p.setInputFiles('#lpFile',[clip]);
await p.waitForTimeout(1500);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.currentTime=15;return v.play().catch(()=>{});});
await p.waitForTimeout(1500);
await p.evaluate(()=>{document.getElementById('lpVideo').pause();});
await p.waitForTimeout(500);
const watched=await st();
const saved=savedFor(watched.pos,'long.mp4');
assert.ok(saved>10,'the position reached is saved for the file ('+saved+')');
assert.equal(watched.rows[0].mark,false,'and nothing is marked for a file that played');

// 2. The same file picked again: a new row, still no mark, and it resumes where it was left.
await repick(clip);
await p.waitForTimeout(1800);
await p.evaluate(()=>{document.getElementById('lpVideo').pause();});
await p.waitForTimeout(300);
const again=await st();
assert.equal(again.rows.length,1,'re-picking one file leaves one row ('+again.rows.length+')');
assert.equal(again.rows[0].mark,false,'the re-picked file is not marked ('+again.rows[0].name+')');
assert.ok(again.t>=saved-1,'the re-picked file resumes where it was left, not from the start (at '+again.t+'s, saved '+saved+'s)');
assert.ok(savedFor(again.pos,'long.mp4')>10,'and the remembered position is still there for it');

// 3. A file that cannot be played is marked, and the line says why.
const broke=await pickTwin('bad');
await p.waitForTimeout(1400);
const brokeNow=await st();
assert.equal(broke.rows.length,1,'the broken file is one row ('+broke.rows.length+')');
assert.equal(brokeNow.rows[0].mark,true,'the file that could not be played is marked ('+brokeNow.rows[0].name+')');
assert.ok(brokeNow.fileErr.length>0,'and the line says it could not be played');

// 4. A file with the SAME identity that does play: the new row must be clean from the moment it is painted.
const healed=await pickTwin('good');
assert.equal(healed.rows.length,1,'one row for the re-picked file ('+healed.rows.length+')');
assert.equal(healed.rows[0].mark,false,'the row of a file just picked is clean, even though the file it replaced had failed ('+healed.rows[0].name+')');
assert.equal(healed.fileErr,'','and the could-not-play line is not up for a file that has not failed');
await p.waitForTimeout(1600);
const playing=await st();
assert.ok(playing.dur>2,'the twin really plays, so the clean row was not a blank frame ('+playing.dur+'s)');
assert.equal(playing.rows[0].mark,false,'and it is still unmarked once it has loaded');

// 5. The broken file picked again is marked again - and that mark is this attempt failing, not the old row's
// mark coming back with it, so the error fires again on this pick.
await pickTwin('bad');
await p.waitForTimeout(1400);
await p.evaluate(()=>{window.__errN=0;document.getElementById('lpVideo').addEventListener('error',()=>{window.__errN++;});});
const rebroke=await pickTwin('bad');
await p.waitForTimeout(1400);
const rebrokeNow=await st();
assert.equal(rebroke.rows.length,1,'the re-picked broken file is one row ('+rebroke.rows.length+')');
assert.equal(rebrokeNow.rows[0].mark,true,'it is marked again ('+rebrokeNow.rows[0].name+')');
assert.ok(rebrokeNow.errN>=1,'because it failed again on this pick, not because the old mark came back ('+rebrokeNow.errN+' error events)');
console.log('round 8640 ok, console errors:',errors.length);
});
