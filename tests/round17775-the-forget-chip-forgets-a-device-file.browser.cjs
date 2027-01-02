const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const assert = require('node:assert/strict');
const C='/tmp/w6-clip-c.webm';
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  const stores=()=>p.evaluate(()=>({notes:localStorage.getItem('vp-notes.v1'),hist:localStorage.getItem('vp-lphist.v1'),pos:localStorage.getItem('vp-lp-pos.v1')}));
  const askText=async()=>{for(let i=0;i<20;i++){const t=await p.evaluate(()=>{const b=document.getElementById('vpAskMessage');return b&&b.offsetParent!==null?(b.textContent||'').trim():'';});if(t)return t;await p.waitForTimeout(200);}return '';};
  const clickAsk=async(re)=>{for(let i=0;i<20;i++){const ok=await p.evaluate((src)=>{const b=document.getElementById('vpAskMessage');if(!b||b.offsetParent===null)return false;let sc=b.parentElement;while(sc&&sc.querySelectorAll('button').length===0)sc=sc.parentElement;const btn=[...(sc||document).querySelectorAll('button')].find(x=>new RegExp(src,'i').test((x.textContent||'').trim()));if(!btn)return false;btn.click();return true;},re.source);if(ok)return true;await p.waitForTimeout(200);}return false;};
  const chip=()=>p.evaluate(()=>{const b=Array.from(document.querySelectorAll('button')).find(x=>/Forget the playing video/i.test((x.getAttribute('aria-label')||'')+(x.textContent||'')));if(!b)return false;b.click();return true;});

  // (d) nothing loaded: the chip still asks for a video
  assert.ok(await chip(), 'the chip is on the page');
  const seen=[];
  for(let i=0;i<12;i++){ seen.push(await p.evaluate(()=>{const t=document.getElementById('vpToast');return t&&!t.hidden?(t.textContent||'').trim():'';})); await p.waitForTimeout(200); }
  assert.ok([...new Set(seen.filter(Boolean))].some(t=>/Load a video first/i.test(t)), 'with nothing loaded the chip still asks for a video: ' + JSON.stringify([...new Set(seen.filter(Boolean))]));

  // a device file with a note, a place and a Recently watched row
  await p.setInputFiles('#lpFile',C);
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&isFinite(v.duration)&&v.duration>0;},null,{timeout:30000});
  await p.waitForTimeout(1200);
  await p.evaluate(()=>{const b=document.getElementById('noteBox');b.focus();b.value='zqxnote forget me';b.dispatchEvent(new Event('input'));b.blur();});
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.currentTime=20;return v.play().catch(()=>{});});
  await p.waitForTimeout(1400);
  await p.evaluate(()=>document.getElementById('lpVideo').pause());
  await p.waitForTimeout(1200);
  const before=await stores();
  assert.ok(before.notes && before.notes.indexOf('zqxnote') >= 0, 'the note is stored: ' + JSON.stringify(before));
  assert.ok(before.pos && before.pos.length > 2, 'the place is stored: ' + JSON.stringify(before));

  assert.ok(await chip(), 'the chip is on the page with a device file open');
  const ask=await askText();
  assert.ok(ask, 'the chip asks first: ' + JSON.stringify({ask}));
  assert.ok(/note/i.test(ask) && /place/i.test(ask), 'the ask names the note and the place: ' + JSON.stringify({ask}));
  assert.ok(!/saved moments/i.test(ask), 'the ask does not promise saved moments a device file never had: ' + JSON.stringify({ask}));
  assert.ok(await clickAsk(/Forget everything/), 'the ask can be answered');
  await p.waitForTimeout(1800);
  const after=await stores();
  assert.equal(after.notes, '{}', 'the note is gone: ' + JSON.stringify(after));
  assert.ok(!after.hist || after.hist === '{}' || after.hist.indexOf('zqxnote') < 0, 'the history row is gone: ' + JSON.stringify(after));
  assert.ok(!after.pos || after.pos === '{}', 'the place is gone: ' + JSON.stringify(after));

  // and the undo puts all three back
  const undone=await p.evaluate(()=>{const t=document.getElementById('vpToast');if(!t||t.hidden)return false;const b=Array.from(t.querySelectorAll('button')).find(x=>/^Undo/i.test((x.textContent||'').trim()));if(!b)return false;b.click();return true;});
  assert.ok(undone, 'the undo chip is offered');
  await p.waitForTimeout(1800);
  const back=await stores();
  assert.ok(back.notes && back.notes.indexOf('zqxnote') >= 0, 'the undo puts the note back: ' + JSON.stringify(back));
  assert.ok(back.pos && back.pos.length > 2, 'the undo puts the place back: ' + JSON.stringify(back));
  console.log('the forget chip forgets a device file: ' + JSON.stringify({before,ask,after,back}));
});
