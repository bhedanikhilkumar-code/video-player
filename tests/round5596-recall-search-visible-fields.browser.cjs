const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  await p.evaluate(() => {
    const key='vp-recall.v1';
    localStorage.setItem(key,JSON.stringify([
      {key:'a',q:'Find the chord',a:'Progression is the answer',title:'Orphaned metadata'},
      {key:'b',q:'Name a chord progression',a:'Try this one'},
      {key:'c',q:'What is this?',a:'A sample',video:'dQw4w9WgXcQ',title:'Source lesson'}
    ]));
    window.dispatchEvent(new StorageEvent('storage',{key}));
  });
  const search=p.locator('#rcSearch261'), rows=p.locator('#rcList261 strong');
  const filter=v=>search.evaluate((i,s)=>{i.value=s;i.dispatchEvent(new Event('input',{bubbles:true}));},v);
  await filter('chord progression');
  assert.deepEqual(await rows.allTextContents(),['Name a chord progression']);
  assert.deepEqual(await p.locator('#rcList261 .lshl5558').allTextContents(),['chord progression']);
  await filter('orphaned metadata');
  assert.equal(await p.locator('#rcList261').textContent(),'No cards match.');
  await filter('source lesson');
  assert.deepEqual(await rows.allTextContents(),['What is this?']);
  assert.deepEqual(await p.locator('#rcList261 .lshl5558').allTextContents(),['Source lesson']);
  await filter('progression');
  assert.equal(await rows.count(),2);
  await filter('');
  assert.equal(await rows.count(),3);
  console.log('PASS recall search only matches a phrase in one visible field');
});
