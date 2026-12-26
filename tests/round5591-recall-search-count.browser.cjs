const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  await p.evaluate(() => {
    const key = 'vp-recall.v1';
    localStorage.setItem(key, JSON.stringify([
      {key:'a', q:'What is an orbit?', a:'A path around a body.'},
      {key:'b', q:'Name the speed unit', a:'Metres per second.'}
    ]));
    window.dispatchEvent(new StorageEvent('storage', {key}));
    for(let node = document.getElementById('recallCard261'); node; node = node.parentElement) {
      if(node.tagName === 'DETAILS') node.open = true;
    }
  });
  const list = p.locator('#rcList261'), count = p.locator('#rcCount261'), search = p.locator('#rcSearch261');
  const filter = val => search.evaluate((input, v) => { input.value = v; input.dispatchEvent(new Event('input', {bubbles:true})); }, val);
  assert.equal(await count.textContent(), '2 cards');
  const height = (await list.locator('li').first().boundingBox()).height;
  await filter('ORBIT');
  assert.equal(await list.locator('li').count(), 1);
  assert.equal(await count.textContent(), 'Cards found: 1 of 2');
  assert.deepEqual(await list.locator('.lshl5558').allTextContents(), ['orbit']);
  assert.equal((await list.locator('li').first().boundingBox()).height, height);
  if(process.env.VP_RECALL_SHOT) await p.locator('#rcCount261, #rcList261 strong').first().evaluate(el=>el.scrollIntoView({block:'center'}));
  if(process.env.VP_RECALL_SHOT) await list.locator('strong').screenshot({path:process.env.VP_RECALL_SHOT});
  await filter('body');
  assert.deepEqual(await list.locator('.lshl5558').allTextContents(), ['body']);
  await filter('missing');
  assert.equal(await count.textContent(), 'Cards found: 0 of 2');
  assert.equal(await list.textContent(), 'No cards match.');
  await filter('');
  assert.equal(await count.textContent(), '2 cards');
  assert.equal(await list.locator('li').count(), 2);
  assert.deepEqual(await list.locator('.lshl5558').allTextContents(), []);
  console.log('PASS recall search count follows the result list and marks matching text');
}).catch(e=>{console.error(e);process.exitCode=1;});
