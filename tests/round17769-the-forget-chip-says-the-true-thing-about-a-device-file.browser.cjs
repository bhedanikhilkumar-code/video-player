const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const assert = require('node:assert/strict');
const C='/tmp/w6-clip-c.webm';
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  await p.setInputFiles('#lpFile',C);
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&isFinite(v.duration)&&v.duration>0;},null,{timeout:30000});
  await p.waitForTimeout(1200);
  await p.evaluate(()=>{const b=document.getElementById('noteBox');b.focus();b.value='zqxnote orphan';b.dispatchEvent(new Event('input'));b.blur();});
  await p.waitForTimeout(1200);
  const pre=await p.evaluate(()=>{const b=Array.from(document.querySelectorAll('button')).find(x=>/Forget the playing video/i.test((x.getAttribute('aria-label')||'')+(x.textContent||'')));return {found:!!b,disabled:b?b.disabled:null,key:window.__vpNoteKey10490?window.__vpNoteKey10490():null,notes:localStorage.getItem('vp-notes.v1')};});
  assert.ok(pre.found && pre.disabled === false, 'the chip is there and enabled while a device file plays: ' + JSON.stringify(pre));
  assert.ok(pre.key && pre.key.indexOf('file:') === 0, 'a device file is the video on screen: ' + JSON.stringify(pre));
  await p.evaluate(()=>{const b=Array.from(document.querySelectorAll('button')).find(x=>/Forget the playing video/i.test((x.getAttribute('aria-label')||'')+(x.textContent||'')));if(b)b.click();});
  const seen=[];
  for(let i=0;i<15;i++){ seen.push(await p.evaluate(()=>{const t=document.getElementById('vpToast');return t&&!t.hidden?(t.textContent||'').trim():'';})); await p.waitForTimeout(200); }
  const toasts=[...new Set(seen.filter(Boolean))];
  const post=await p.evaluate(()=>({notes:localStorage.getItem('vp-notes.v1')}));
  assert.ok(!toasts.some(t=>/Load a video first/i.test(t)), 'a playing device file is not called "no video loaded": ' + JSON.stringify({toasts}));
  assert.ok(toasts.some(t=>/from your library/i.test(t)), 'the chip says it forgets a library video, not a device file: ' + JSON.stringify({toasts}));
  assert.equal(post.notes, pre.notes, 'and it does not touch the device file note it cannot forget: ' + JSON.stringify({pre,post}));
  console.log('forget chip on a device file: ' + JSON.stringify({pre,toasts}));
});
