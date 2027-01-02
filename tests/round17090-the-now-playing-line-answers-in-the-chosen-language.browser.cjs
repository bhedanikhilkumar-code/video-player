// Round 17090 (w29): the local player's Now playing line answers in the language the page is in.
const assert = require('node:assert/strict');
// w15 (round 17684): the clip this guard hands the player is written by the shared helper, not assumed in /tmp.
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  const chooser = p.waitForEvent('filechooser');
  await p.locator('#lpPickBtn').click();
  (await chooser).setFiles('/tmp/clip20.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.hidden && v.duration > 0; }, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  const read = () => p.evaluate(() => { const e = document.getElementById('lpNowName5512'); return e ? e.textContent.trim() : null; });
  const en = await read();
  assert.ok(en && /^Now playing: clip20\.webm$/.test(en), 'the line names the file in English: ' + JSON.stringify(en));
  const want = { hi: 'अब चल रहा है: clip20.webm', gu: 'હવે ચાલે છે: clip20.webm' };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForFunction((w) => { const e = document.getElementById('lpNowName5512'); return e && e.textContent.trim() === w; }, want[lg], { timeout: 8000 }).catch(() => {});
    const got = await read();
    assert.equal(got, want[lg], 'the line answers in ' + lg);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the Now playing line follows the chosen language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
