const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-circuit-presets421.v1', JSON.stringify([
      {key:'guitar',video:'dQw4w9WgXcQ',name:'Guitar warmup',steps:[{name:'Chorus',a:2,b:4,passes:3}]},
      {key:'dance',video:'9bZkp7q19f0',name:'Dance routine',steps:[{name:'Footwork',a:12,b:20,passes:2}]}
    ]));
    document.dispatchEvent(new Event('vp-circuit-presets421-change'));
    document.getElementById('circuitLibrary422').open = true;
  });
  const list = p.locator('#clResults422'), dance = list.locator('article').filter({hasText:'Dance routine'});
  const preview = dance.locator('details');
  const type = value => p.locator('#clSearch422').evaluate((input,v) => {input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));},value);
  await preview.locator('summary').click();
  await type('foot');
  assert.equal(await preview.evaluate(e=>e.open), true, 'an opened preview stays open while its step name is searched');
  assert.equal(await preview.locator('.lshl5558').isVisible(), true);
  if(process.env.VP_PREVIEW_SHOT) await dance.screenshot({path:process.env.VP_PREVIEW_SHOT});
  await type('guitar');
  assert.equal(await dance.count(), 0);
  assert.equal(await list.locator('details').evaluate(e=>e.open), false, 'a different preview stays closed');
  await type('');
  assert.equal(await preview.evaluate(e=>e.open), true, 'temporarily filtered-out previews are restored');
  await preview.locator('summary').click();
  await type('foot');
  assert.equal(await preview.evaluate(e=>e.open), false, 'a manually closed preview stays closed');
  console.log('PASS circuit search preserves which routine previews were opened');
}).catch(e=>{console.error(e);process.exitCode=1;});
