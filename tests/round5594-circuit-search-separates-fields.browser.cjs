const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-circuit-presets421.v1', JSON.stringify([
      {key:'a',video:'dQw4w9WgXcQ',name:'Split words',steps:[{name:'Final Chorus',a:2,b:4,passes:1},{name:'Bridge solo',a:5,b:7,passes:1}]},
      {key:'b',video:'9bZkp7q19f0',name:'Full phrase',steps:[{name:'Chorus Bridge',a:3,b:8,passes:1}]}
    ]));
    document.dispatchEvent(new Event('vp-circuit-presets421-change'));
    document.getElementById('circuitLibrary422').open = true;
  });
  const names = () => p.locator('#clResults422 article strong').allTextContents();
  const type = val => p.locator('#clSearch422').evaluate((i,v) => {i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));},val);
  await type('chorus bridge');
  assert.deepEqual(await names(), ['Full phrase'], 'words in separate steps are not a phrase match');
  assert.deepEqual(await p.locator('#clResults422 .lshl5558').allTextContents(), ['Chorus Bridge']);
  if(process.env.VP_CIRCUIT_FIELDS_SHOT){
    const card=p.locator("#clResults422 article");
    await card.locator("details > summary").click();
    await card.screenshot({path:process.env.VP_CIRCUIT_FIELDS_SHOT});
  }
  await type('chorus');
  assert.deepEqual(await names(), ['Split words','Full phrase']);
  await type('7q19f0');
  assert.deepEqual(await names(), ['Full phrase'], 'video ID is still searchable');
  await type('bridge solo chorus');
  assert.equal(await p.locator('#clResults422').textContent(), 'No circuits match this search.');
  await type('');
  assert.deepEqual(await names(), ['Split words','Full phrase']);
  console.log('PASS circuit search keeps phrase matching within a single field');
}).catch(e=>{console.error(e);process.exitCode=1;});
