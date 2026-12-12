// Round 9163: the row that sizes a local file's captions had no entry in the feature finder.
//
// The finder names the keyboard row ("Subtitle size key"), the app's own overlay size ("Own subtitle
// size") and YouTube's caption size ("Caption size") - three different facts - and not the row in
// front of the reader that sizes the captions of a subtitle file they loaded. Searching "subtitle
// size" gave them everything except the one control they were looking at.
//
// The pin checks the finder names the row and then drives the row it names, so a row pointing at a
// control that does nothing cannot pass by existing.
// Mutation check: drop the entry and the first assertion goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const row = /\[\s*"Subtitle size for a local file"\s*,\s*"[^"]*"\s*,\s*"#lpSubSizes"\s*\]/.exec(src);
assert.ok(row, 'the finder has a row that points at the local caption size row');
assert.ok(/local file/i.test(row[0]), 'and its words say which of the three sizes it is: ' + row[0].slice(0, 120));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(1200);
  const classes = () => p.evaluate(() => Array.from(document.documentElement.classList).filter((c) => /^lp-cc-/.test(c)));
  const chips = await p.evaluate(() => Array.from(document.querySelectorAll('#lpSubSizes .chip')).map((c) => c.textContent.trim()));
  assert.ok(chips.length >= 3, 'the row the finder points at has its size chips: ' + JSON.stringify(chips));
  const seen = [];
  for (let i = 0; i < chips.length; i++) {
    await p.evaluate((idx) => { document.querySelectorAll('#lpSubSizes .chip')[idx].click(); }, i);
    await p.waitForTimeout(300);
    const c = await classes();
    assert.equal(c.length, 1, 'exactly one size class is on the page after ' + chips[i] + ': ' + JSON.stringify(c));
    seen.push(c[0]);
  }
  assert.deepEqual(seen.slice().sort(), ['lp-cc-l', 'lp-cc-m', 'lp-cc-s'], 'every chip sets its own class: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('PASS the local caption size row is in the feature finder, and each of its chips sets the size');
}).catch((e) => { console.error(e); process.exitCode = 1; });
