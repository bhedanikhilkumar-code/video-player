const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,boot}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:1});
  await p.setViewportSize({width:390,height:844});
  await boot();
  const toggle = p.locator('#lpSwipeToggle3383'), hint = p.locator('#lpSwipeHint3383');
  const state = () => toggle.getAttribute('aria-pressed', {timeout:2500});
  const fixture = require('./round799-sqrt-fixture.cjs');
  const files = ['first.wav','second.wav'].map(name => ({...fixture(),name}));
  const load = async list => {
    await p.locator('#lpFile').setInputFiles(list);
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.evaluate(() => lpVideo.scrollIntoView({block:'center',behavior:'instant'}));
  };
  const swipe = async () => {
    const {x,y,hit} = await p.evaluate(() => {
      const r = lpVideo.getBoundingClientRect(), x = r.left + r.width/2 + 65, y = r.top + 35;
      return {x,y,hit:document.elementFromPoint(x,y)?.id};
    });
    assert.equal(hit,'lpVideo');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=3;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-43*i,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  assert.equal(await state(),'true','the swipe setting starts on');
  await load([files[0]]);
  assert.equal(await hint.isVisible(),false,'no hint for a single file');
  await load(files);
  await hint.scrollIntoViewIfNeeded();
  assert.equal(await hint.isVisible(),true,'the hint is visible for the first eligible list');
  await p.waitForFunction(() => localStorage.getItem('vp-file-swipe-hint.v1') === '1');
  if (process.env.VP_SWIPE_PIXELS) await p.screenshot({path:process.env.VP_SWIPE_PIXELS});
  await toggle.click();
  assert.equal(await state(),'false');
  await boot();
  assert.equal(await state(),'false','turning off swipe survives reload');
  await load(files);
  await swipe();
  assert.equal(await p.evaluate(() => lpVideo.dataset.fileName276),'first.wav','disabled swipe does nothing');
  await toggle.click();
  assert.equal(await state(),'true');
  assert.equal(await hint.isVisible(),false,'the first-use hint stays dismissed after a reload');
  await p.evaluate(() => lpVideo.scrollIntoView({block:'center',behavior:'instant'}));
  await swipe();
  await p.waitForFunction(() => lpVideo.dataset.fileName276 === 'second.wav');
  assert.match(await p.locator('#lpSessionMsg').textContent(),/File 2 of 2: second\.wav/);
  console.log('PASS the first-use hint and persistent swipe toggle work, and the file line follows a real touch swipe');
});
