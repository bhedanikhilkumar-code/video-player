// Round 7590: the recovery card needs to know whether a link has gone quiet, and it used to learn that by
// reading the watchdog's own sentence - so a wording change or a translation would have broken it. The state
// is a read-only data attribute on the player now: "none" while nothing has gone quiet, "no-media" once the
// watchdog has said so, and back to "none" as soon as a file or a link that answers arrives.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7590-link-wait-attribute.browser.cjs
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
  const KEY='This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.';
  const state=()=>p.evaluate(()=>document.getElementById('lpVideo').dataset.linkwait5560);
  const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
  await c.route('**/__stall7590.mp4',()=>{});
  assert.equal(await state(),'none','nothing has gone quiet on a fresh page: '+await state());
  await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall7590.mp4';document.getElementById('lpLinkGo303').click();});
  await p.waitForTimeout(3000);
  assert.equal(await state(),'none','a link still inside its wait is not reported as silent: '+await state());
  await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.linkwait5560==='no-media',{timeout:14000});
  assert.ok((await msg()).indexOf(KEY)>=0,'and the line still says it in words: '+JSON.stringify(await msg()));
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  assert.equal(await state(),'none','a local file that plays is not a waiting link: '+await state());
  assert.deepEqual(errors,[]);
  console.log('PASS: the player carries the link-wait state as a data attribute, and it follows the real state');
});
