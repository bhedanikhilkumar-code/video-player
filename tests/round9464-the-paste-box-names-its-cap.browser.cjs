// Round 9464: a paste longer than the paste box is cut at the box's own cap by the browser, silently - the links past
// the cut were simply gone, and the line still reported what it had added. The panel now names the cap and the way out
// (the text file) when the box is full. The row that used to speak for this cut spoke for the .txt import instead,
// which round 9458 made read a whole file in chunks, so that row was a sentence for a loss the app no longer caused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent || '');
  const cap = await p.evaluate(() => document.getElementById('plPasteBox').maxLength);
  assert.ok(cap >= 1000, 'the box states a cap: ' + cap);
  const paste = async text => {
    await p.evaluate(t => { document.getElementById('plPasteBox').value = t; document.getElementById('plPasteAdd').click(); }, text);
    await p.waitForTimeout(400);
    return msg();
  };

  const short = await paste('https://youtu.be/dQw4w9WgXcQ');
  assert.doesNotMatch(short, /characters/, 'a paste that fits the box says nothing about a cap: ' + short);

  const fullText = ('https://youtu.be/dQw4w9WgXcQ\n'.repeat(Math.ceil(cap / 29) + 2)).slice(0, cap);
  assert.equal(fullText.length, cap, 'the fixture fills the box exactly');
  const full = await paste(fullText);
  assert.match(full, new RegExp(cap + ' characters'), 'a paste that fills the box names its cap: ' + full);
  assert.match(full, /text file/, 'and names the way out: ' + full);

  // The .txt import drives this same handler in chunks of exactly the cap, and round 9458 made it read a whole file.
  // A file read whole must not read as a paste that was cut.
  const fileText = 'https://youtu.be/dQw4w9WgXcQ\n'.repeat(300);
  await p.evaluate(text => {
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'queue.txt', { type: 'text/plain' }));
    const inp = document.getElementById('queueTxtFile');
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, fileText);
  await p.waitForTimeout(2500);
  const fromFile = await msg();
  assert.doesNotMatch(fromFile, /characters/, 'a whole file is not a cut paste: ' + fromFile);
  assert.match(fromFile, /Added|Nothing was added|kept in the box/, 'and it still reports what it did: ' + fromFile);

  for (let i = 0; i < 4 && (await p.evaluate(() => document.documentElement.lang)) !== 'hi'; i++) {
    await p.locator('#langBtn').click();
    await p.waitForTimeout(2200);
  }
  const hi = await paste(fullText);
  assert.match(hi, /[\u0900-\u097F]/, 'the Hindi line is Hindi: ' + hi);
  assert.doesNotMatch(hi, /characters/, 'not the English sentence: ' + hi);

  assert.deepEqual(errors, []);
  console.log('PASS the paste box names its cap when a paste fills it, and a whole file is not a cut paste');
}).catch(error => { console.error(error); process.exitCode = 1; });
