const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  const text = 'Start ' + 'a long stretch of words '.repeat(6) + 'needle, then NEEDLE.';
  const vtt = `WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n${text}\n\n00:00:03.000 --> 00:00:04.000\nSecond line\n`;
  await p.locator('#trFile261').setInputFiles({name:'two.vtt',mimeType:'text/vtt',buffer:Buffer.from(vtt)});
  await p.waitForFunction(() => document.querySelectorAll('#trLines261 button').length === 2);
  await p.evaluate(() => {
    for(let node=document.getElementById('transcriptCard261');node;node=node.parentElement) {
      if(node.tagName==='DETAILS')node.open=true;
    }
  });
  const search = p.locator('#trSearch261'), rows = p.locator('#trLines261 button'), marks = p.locator('#trLines261 .lshl5558');
  const filter = val => search.evaluate((input,v) => {input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));},val);
  const height = (await rows.first().boundingBox()).height;
  await filter('needle');
  assert.equal(await rows.count(),1);
  assert.deepEqual(await marks.allTextContents(),['needle','NEEDLE']);
  assert.ok((await rows.first().textContent()).endsWith(text));
  assert.equal((await rows.first().boundingBox()).height,height);
  if(process.env.VP_TRANSCRIPT_SHOT) await rows.first().screenshot({path:process.env.VP_TRANSCRIPT_SHOT});
  await filter('0:01');
  assert.equal(await rows.count(),0,'timestamps remain outside the search');
  assert.equal(await p.locator('#trLines261').textContent(),'No matching lines.');
  await filter('');
  assert.equal(await rows.count(),2);
  assert.deepEqual(await marks.allTextContents(),[]);
  console.log('PASS transcript search marks the matched text without changing the row');
}).catch(e=>{console.error(e);process.exitCode=1;});
