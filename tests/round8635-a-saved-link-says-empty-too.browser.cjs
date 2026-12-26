const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8635: the saved-links list is the fifth place a person can start a link from, and 8622 only checked the
// typed path and the queue. The question is the same one that made the clipboard the fourth builder: does a link
// started from the saved list say the body came back empty on the line, on the card and in the row, and does the
// row mark clear when that address later serves real bytes.
// Driven: two saved links, one whose address answers 200 with a zero-byte body and one that plays, added to the
// queue from the saved list with the Add saved media links button, then each played in turn.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8635-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','8','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const clip=fs.readFileSync(f);
let emptyServesBytes=false;
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':emptyServesBytes?String(clip.length):'0','cache-control':'no-store'},body:emptyServesBytes?clip:''}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:clip}));
await p.evaluate(()=>{localStorage.setItem('vp-media-shelf346.v1',JSON.stringify([
  {name:'Empty one',url:'https://q.test/empty.mp4'},{name:'Good one',url:'https://q.test/good.mp4'}]));});
await p.reload({waitUntil:'load'});
await p.waitForFunction(()=>!!document.getElementById('mediaQueueSaved347'),null,{timeout:15000});
const read=()=>p.evaluate(()=>({rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({
    mark:!!li.querySelector('.file-fail'),name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''})),
  line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
  card:document.getElementById('recoveryMsg346').textContent.trim(),
  state:window.__vpFailState8625?window.__vpFailState8625():'(none)'}));
await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;});
await p.evaluate(()=>document.getElementById('mediaQueueSaved347').click());
await p.waitForTimeout(600);
const added=await read();
assert.equal(added.rows.length,2,'both saved links are in the queue ('+added.rows.length+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const empty=await read();
assert.equal(empty.state,'empty','the state reader names the empty body ('+empty.state+')');
assert.match(empty.line,/came back empty/,'the player line names it ('+empty.line+')');
assert.match(empty.card,/came back empty/,'and so does the card ('+empty.card+')');
assert.equal(empty.rows[0].mark,true,'the saved link\'s row carries the mark ('+empty.rows[0].name+')');
assert.equal(empty.rows[1].mark,false,'and the good one does not');
emptyServesBytes=true;
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1&&!v.error&&/empty\.mp4/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForTimeout(1200);
const healed=await read();
assert.equal(healed.rows[0].mark,false,'the saved link that now plays loses its mark ('+healed.rows[0].name+')');
assert.doesNotMatch(healed.card,/came back empty/,'and the card stops describing an empty body ('+healed.card+')');
console.log('round 8635 ok, console errors:',errors.length);
});
