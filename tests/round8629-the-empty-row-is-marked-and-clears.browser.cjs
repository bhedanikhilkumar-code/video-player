const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8629: a queued link that came back empty carries the row mark, and loses it when that link plays.
// Pinned, because 8627 already sets the link row mark from 8625's state reader and "empty" is one of its states.
// Driven, an empty link first in the queue with a good link behind it:
//   1. the empty link is marked and the good link is not, while the card and the line say the body came back
//      empty - the row is the generic "Could not play" glyph and the sentence one line away carries the specific
//      fact, so the two do not contradict;
//   2. the good link plays and the empty row keeps its mark;
//   3. the same address then serves real bytes, the link plays, and its mark clears - the half 8627 added, which
//      a mark that only ever got added would fail.
// The one thing this deliberately does not ask for: a different word for empty in the row. The row is a glyph a
// person scans; the sentence that names the cause lives on the card and the line, and 8622 and 8628 put it there.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8629-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','8','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const clip=fs.readFileSync(f);
let emptyServesBytes=false;
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':emptyServesBytes?String(clip.length):'0','cache-control':'no-store'},body:emptyServesBytes?clip:''}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:clip}));
const read=()=>p.evaluate(()=>({rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({mark:!!li.querySelector('.file-fail'),
    name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''})),
  line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
  card:document.getElementById('recoveryMsg346').textContent.trim(),
  state:window.__vpFailState8625?window.__vpFailState8625():'(none)'}));
for(const u of ['https://q.test/empty.mp4','https://q.test/good.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const empty=await read();
assert.equal(empty.state,'empty','the state reader names the empty body ('+empty.state+')');
assert.equal(empty.rows[0].mark,true,'the empty link\'s row carries the mark ('+empty.rows[0].name+')');
assert.equal(empty.rows[1].mark,false,'the good link\'s row does not');
assert.match(empty.card,/came back empty/,'and the card names the specific fact the glyph cannot ('+empty.card+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[1].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1&&!v.error;},null,{timeout:20000});
await p.waitForTimeout(900);
const played=await read();
assert.equal(played.rows[0].mark,true,'the empty row keeps its mark after another link plays');
assert.equal(played.rows[1].mark,false,'and the link that played carries none');
emptyServesBytes=true;
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1&&!v.error&&/empty\.mp4/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForTimeout(1200);
const healed=await read();
assert.equal(healed.rows[0].mark,false,'the link that now plays loses its mark ('+healed.rows[0].name+')');
assert.equal(healed.rows[1].mark,false,'and nothing else gained one');
console.log('round 8629 ok, console errors:',errors.length);
});
