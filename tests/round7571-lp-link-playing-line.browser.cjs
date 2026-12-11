// Round 7571: a direct link that started playing from the open path kept the local-file hint in the status
// line - "Select one or more local files..." while a link was playing - because the play listener only ever
// rewrote the two reload lines. Any play from an http(s) source says "Playing this link." now.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7571-lp-link-playing-line.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,c,boot,errors,bytes})=>{
  await c.route('**/__ok7571.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',body:bytes}));
  await boot();
  const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
  const T=k=>p.evaluate(k=>T(k),k);
  const hint=await T('Select one or more local files. Notification and lock-screen controls are local-file only, so a link plays in the tab. Free, no account.');
  await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok7571.mp4';document.getElementById('lpLinkGo303').click();});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:20000});
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;return v.play();});
  await p.waitForTimeout(800);
  const playing=await msg();
  assert.equal(playing,await T('Playing this link.'),'a link that is playing says so, not the local-file hint: '+JSON.stringify(playing));
  assert.notEqual(playing,hint,'the local-file hint is gone while a link plays');
  // the playing line must survive a pause and a second play, not just the first
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();});
  await p.waitForTimeout(300);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;return v.play();});
  await p.waitForTimeout(600);
  assert.equal(await msg(),await T('Playing this link.'),'and again on the next play: '+JSON.stringify(await msg()));
  assert.deepEqual(errors,[]);
  console.log('PASS: a direct link that plays says "Playing this link." instead of the local-file hint');
});
