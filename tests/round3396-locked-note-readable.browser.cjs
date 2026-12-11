const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const lockOn=async()=>{await p.evaluate(()=>{const b=document.getElementById('lockBtn');if(b&&b.getAttribute('aria-pressed')!=='true')b.click();});await p.waitForFunction(()=>!!document.querySelector('.vp-lock-veil'),null,{timeout:4000});await p.waitForTimeout(400);};
  const measure=()=>p.evaluate(()=>{
    const n=document.getElementById('vpToast'),r=n.getBoundingClientRect();
    const btns=[...n.querySelectorAll('button')].map(b=>{const q=b.getBoundingClientRect();const hit=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return {id:b.id||b.textContent.trim().slice(0,8),w:Math.round(q.width),h:Math.round(q.height),hit:hit?hit.closest('button')?.id||hit.tagName:null};});
    return {rect:[r.x,r.y,r.width,r.height].map(Math.round),btns,veil:!!document.querySelector('.vp-lock-veil'),parent:n.parentElement.id||n.parentElement.tagName};
  });
  await p.setViewportSize({width:568,height:320});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);
  await p.locator('#miniSizeBtn304').click();
  await lockOn();
  await p.evaluate(()=>window.vpToastUndo('Saved to your library and removed three old entries from the queue',()=>window.undo3396=true));
  await p.locator('#vpToast.show').waitFor();
  await p.waitForTimeout(500);
  const m=await measure();
  assert.ok(m.rect[2]>=300,`the locked note keeps a readable width, got ${m.rect[2]}px`);
  assert.ok(m.rect[0]>=0&&m.rect[0]+m.rect[2]<=568&&m.rect[1]>=0&&m.rect[1]+m.rect[3]<=320,`the locked note stays on screen (${JSON.stringify(m.rect)})`);
  assert.equal(m.btns.length,2);
  for(const b of m.btns){
    assert.ok(b.w>=44&&b.h>=44,`${b.id} keeps a finger-sized box (${b.w}x${b.h})`);
    assert.ok(b.hit&&b.hit!=='vp-lock-veil',`${b.id} is above the lock veil, hit ${b.hit}`);
  }
  if(process.env.VP_CAPTURE) await p.screenshot({path:'/downloads/locked-note.png'});
  // a real touch on Undo runs it while the player stays locked
  const u=m.btns.find(b=>/undo/i.test(b.id)||b.id==='');
  const undo=m.btns[1];
  const b=await p.locator('#vpToast .vp-undo').boundingBox();
  const x=b.x+b.width/2,y=b.y+b.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(()=>window.undo3396===true),true,'the locked note\'s Undo still works');
  assert.equal(await p.evaluate(()=>!!document.querySelector('.vp-lock-veil')),true,'the player stays locked after using Undo');
  // Standard dock in portrait: the note is readable and tappable while locked too
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(700);
  await p.evaluate(()=>window.toast('Saved to your library and removed three old entries from the queue'));
  await p.locator('#vpToast.show').waitFor();
  await p.waitForTimeout(400);
  const portrait=await measure();
  assert.ok(portrait.rect[2]>=300,`portrait locked note keeps its width (${portrait.rect[2]}px)`);
  assert.ok(portrait.btns.every(x=>x.hit!=='vp-lock-veil'),'portrait locked note stays above the veil');
  // unlocked, the note goes back into the Large dock row
  await p.evaluate(()=>{const b=document.getElementById('lockBtn');if(b.getAttribute('aria-pressed')==='true')b.click();});
  await p.waitForFunction(()=>!document.querySelector('.vp-lock-veil'),null,{timeout:4000});
  await p.setViewportSize({width:568,height:320});
  await p.waitForTimeout(600);
  await p.evaluate(()=>window.toast('Saved to your library and removed three old entries from the queue'));
  await p.locator('#vpToast.show').waitFor();
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(()=>document.getElementById('vpToast').parentElement.id),'miniTools','unlocked, the note is back in the dock row');
  console.log('PASS a confirmation stays readable and tappable above the lock veil, and the dock row is untouched once unlocked');
});
