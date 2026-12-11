// Round 7623: a lookup that has to wake the free server retries in the background, and the line it writes says
// "Still waking the free server - trying again automatically..." without saying which link it is waking for. The
// link box can be cleared while that is running, and then the card is doing something the person cannot identify.
// While the box still shows the link the line is unchanged (naming it would repeat what is on screen); once the
// box no longer shows it, the line names its host.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7623-waking-line-names-its-host.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors})=>{
  await boot();
  const status=()=>p.evaluate(()=>((document.getElementById('dlStatus')||{}).textContent||'').trim());
  const disabled=()=>p.evaluate(()=>document.getElementById('dlInfoBtn').disabled);
  const paste=async(u)=>p.evaluate((v)=>{const i=document.getElementById('dlUrl'); i.value=v; i.dispatchEvent(new Event('input',{bubbles:true}));},u);

  // A host that never answers: the card goes into its wake-and-retry line.
  await paste('https://example.com/clip.mp4');
  assert.equal(await disabled(),false,'the button is ready before the lookup starts');
  await p.evaluate(()=>document.getElementById('dlInfoBtn').click());
  await p.waitForFunction(()=>/Still waking the free server/.test((document.getElementById('dlStatus')||{}).textContent||''),null,{timeout:20000});

  // The box still shows the link: the line says nothing it can already read above it.
  let s=await status();
  assert.ok(!/example\.com/.test(s),'while the box shows the link the line does not repeat its host: "'+s+'"');

  // Clear the box: the same line now says which link it is waiting on.
  await paste('');
  await p.waitForFunction(()=>/example\.com/.test((document.getElementById('dlStatus')||{}).textContent||''),null,{timeout:20000});
  s=await status();
  assert.match(s,/Still waking the free server for example\.com/,'with the box cleared the line names the host: "'+s+'"');

  // Put the link back: the line stops naming it again.
  await paste('https://example.com/clip.mp4');
  await p.waitForFunction(()=>{const t=(document.getElementById('dlStatus')||{}).textContent||'';return /Still waking the free server/.test(t)&&!/example\.com/.test(t);},null,{timeout:20000});
  s=await status();
  assert.ok(!/example\.com/.test(s),'with the link back in the box the host goes away again: "'+s+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS the waking line names its host only while the box no longer shows the link');
});
