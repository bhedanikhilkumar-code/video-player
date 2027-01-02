// Round 17042 (w29): the lyrics hint answers in the language the page is in.
const assert = require('node:assert/strict');
// w15 (round 17684): the clip this guard hands the player is written by the shared helper, not assumed in /tmp.
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  const chooser = p.waitForEvent('filechooser');
  await p.locator('#lpPickBtn').click();
  (await chooser).setFiles('/tmp/clip20.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.hidden && v.duration > 0; }, null, { timeout: 20000 });
  await p.waitForTimeout(600);
  const read = () => p.evaluate(() => {
    const h = document.getElementById('lyricsHint');
    return h ? h.textContent.trim() : null;
  });
  const en = await read();
  assert.ok(en && /^Paste a song's words once/.test(en), 'the hint is on the card in English: ' + JSON.stringify(en && en.slice(0, 60)));
  const want = { hi: 'गाने के बोल', gu: 'ગીતના બોલ' };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    const want0 = want[lg];
    await p.waitForFunction((w) => { const h = document.getElementById('lyricsHint'); return h && h.textContent.trim().indexOf(w) === 0; }, want0, { timeout: 8000 }).catch(() => {});
    const got = await read();
    assert.ok(got && got.indexOf(want[lg]) === 0, 'the lyrics hint answers in ' + lg + ': ' + JSON.stringify(got && got.slice(0, 60)));
    assert.ok(got && !/^Paste a song's words/.test(got), 'and it is not the English sentence in ' + lg + ': ' + JSON.stringify(got && got.slice(0, 60)));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the lyrics hint follows the chosen language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
