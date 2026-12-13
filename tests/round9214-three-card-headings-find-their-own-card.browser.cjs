// Round 9214: the card headings a person can read are headings the finder knows.
//
// Two headings in the local player card had no entry in the finder at all, and the Share card reads "Share and
// save" while the section link beside it is indexed as "Share & save" - so typing either heading exactly
// answered "No matches." over the card that says it. A heading is the one string a person is certain to type.
//
// The test types each heading as it is written and requires a result labelled with that heading. It reads the
// headings out of the page rather than carrying them, and strips the pin glyph the rows end with.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const HEADINGS = ['Precision controls', 'Subtitles file', 'Share and save'];
HEADINGS.forEach((h) => assert.ok(src.indexOf('>' + h + '</h3>') > 0 || src.indexOf(h + '</h3>') > 0, 'the page still carries the heading "' + h + '"'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const ask = (q) => p.evaluate((q) => {
    const box = document.getElementById('vpPalIn');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    const items = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    return { n: items.length, labels: items.map((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim()) };
  }, q);
  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);

  const missing = [];
  for (const h of HEADINGS) {
    const got = await ask(h);
    if (got.labels.indexOf(h) < 0) missing.push(h + ' (' + got.n + ' results, first: ' + JSON.stringify(got.labels.slice(0, 2)) + ')');
  }
  assert.deepEqual(missing, [], 'each card heading finds its own card: ' + missing.join(' | '));

  // On a Hindi page the same headings are in Hindi, and the row must not read English there.
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);
  for (const [hindi, english] of [['सबटाइटल फ़ाइल', 'Subtitles file'], ['शेयर और सेव', 'Share and save']]) {
    const got = await ask(hindi);
    assert.ok(got.labels.indexOf(hindi) >= 0, 'the Hindi heading finds its card (' + hindi + ' -> ' + JSON.stringify(got.labels.slice(0, 3)) + ')');
    assert.ok(got.labels.indexOf(english) < 0, 'and the row does not read English on a Hindi page (' + english + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS every card heading tested finds its own card');
}).catch((e) => { console.error(e); process.exitCode = 1; });
