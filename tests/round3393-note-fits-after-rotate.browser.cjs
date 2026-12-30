const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  await p.setViewportSize({width:568,height:320});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}#vpToast.show{animation:none!important}'});
  const msg='Saved to your library and removed three old entries from the queue';
  const note=()=>p.evaluate(()=>{
    const n=document.getElementById('vpToast'),r=n.getBoundingClientRect(),sp=n.querySelector('.vp-toast-text3391');
    const q=sp.getBoundingClientRect();
    return {cls:n.className,h:Math.round(r.height),w:Math.round(r.width),textW:Math.round(q.width),cut:sp.scrollHeight>sp.clientHeight+1||sp.scrollWidth>sp.clientWidth+1};
  });
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const open=async()=>{await p.evaluate(m=>window.vpToastUndo(m,()=>{}),msg);await p.locator('#vpToast.show').waitFor();await settle();};
  const close=()=>p.evaluate(()=>document.getElementById('vpToast').classList.remove('show'));

  await open();
  const land=await note();
  assert.ok(land.cls.includes('vp-note-stack'),'landscape beside the dock stacks the note');

  // rotate to portrait while the note is still up: it must take the portrait shape again
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(300);
  await settle();
  const rotated=await note();
  assert.equal(rotated.cls.includes('vp-note-stack'),false,`portrait drops the landscape stacking (${rotated.cls})`);
  assert.equal(rotated.cut,false,`portrait shows the whole message, not a clamped one (${JSON.stringify(rotated)})`);
  if(process.env.VP_CAPTURE) await p.screenshot({path:'/downloads/note-after-rotate-portrait.png'});
  await close();await open();
  const fresh=await note();
  assert.ok(Math.abs(rotated.h-fresh.h)<=3,`the rotated note matches a note opened in portrait (${rotated.h} vs ${fresh.h})`);
  assert.ok(Math.abs(rotated.textW-fresh.textW)<=3,`same column as a note opened in portrait (${rotated.textW} vs ${fresh.textW})`);

  // and back to the short landscape: it stacks again and stays inside its card
  await p.setViewportSize({width:568,height:320});
  await p.waitForTimeout(300);
  await settle();
  const back=await note();
  assert.ok(back.cls.includes('vp-note-stack'),`back in landscape it stacks again (${back.cls})`);
  assert.ok(await p.evaluate(()=>{
    const n=document.getElementById('vpToast'),r=n.getBoundingClientRect();
    return [...n.children].every(k=>{const q=k.getBoundingClientRect();return q.left>=r.left-0.5&&q.right<=r.right+0.5&&q.top>=r.top-0.5&&q.bottom<=r.bottom+0.5;});
  }),'every part of the note stays inside its card after rotating back');

  // a note opened in Large's dock returns to the page in portrait
  await close();
  await p.locator('#miniSizeBtn304').click();
  await p.waitForFunction(()=>playerDock.classList.contains('mini-lg304'));
  await open();
  assert.ok(await p.evaluate(()=>document.getElementById('vpToast').parentElement.id==='miniTools'),'Large keeps the note in the dock row');
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(300);
  await settle();
  assert.ok(await p.evaluate(()=>document.getElementById('vpToast').parentElement===document.body),'portrait returns the note to the page');
  assert.equal((await note()).cls.includes('vp-note-stack'),false,'the dock note does not carry stacking into portrait');
  console.log('PASS a note re-fits when the phone rotates: landscape stacking is dropped in portrait and restored on the way back');
});
