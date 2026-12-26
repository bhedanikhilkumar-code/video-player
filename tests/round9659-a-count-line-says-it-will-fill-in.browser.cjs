// Round 9659 (w2): twenty of the finder's rows point at a count line - "Average watch per play", "Watch later
// done-by clock", the queue's total time, the finished count in history. Each is empty until the list it counts
// has something in it, and each pick answered with the generic "This one shows up only when it can be used."
// They are one group, so they get one sentence between them rather than twenty hand-written ones: a hidden
// empty paragraph or span is a line the page fills from a list. The pick still lands on the card (round 9658).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 760 });

  const ask = async (query) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && d.open; }, null, { timeout: 10000 });
    await p.evaluate((q) => { const i = document.getElementById('vpPalIn'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, query);
    await p.waitForTimeout(250);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    return await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  };

  const en = await ask('average watch per play');
  assert.match(en, /fills in once there is something to count/, 'a count line says it will fill in (' + en + ')');
  assert.ok(!/shows up only when it can be used/.test(en), 'and not the generic line (' + en + ')');

  // A control that is not a count line keeps the generic sentence: the rule is the empty paragraph, not "hidden".
  const generic = await ask('waveform seek bar');
  assert.match(generic, /shows up only when it can be used/, 'a hidden control that is not a count line keeps the generic line (' + generic + ')');

  for (const [lang, query, re] of [
    ['hi', '\u0914\u0938\u0924 \u0926\u0947\u0916\u0928\u0947', /\u0917\u093f\u0928\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u0915\u0941\u091b/],
    ['gu', '\u0ab8\u0ab0\u0ac7\u0ab0\u0acb\u0a9c', /\u0a97\u0aa3\u0ab5\u0abe \u0a9c\u0ac7\u0ab5\u0ac1\u0a82/]
  ]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const label = await p.evaluate(() => window.T('Average watch per play'));
    const said = await ask(label);
    assert.match(said, re, lang + ': the count-line sentence is written in this language (' + said + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS a count line says it fills in, in three languages, and a plain hidden control keeps the generic line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
