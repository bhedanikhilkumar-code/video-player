// Round 9657 (w2): the greeting card is the one finder row whose whole destination is the card itself, and the
// card is hidden until there is something to come back to. Picking the row scrolled to nothing and answered with
// the generic "This one shows up only when it can be used." - the line rounds 320 and 9459 already replaced for
// the undo-import chip, the mini-player chips and the Watch later fold. The card now says when it appears, in
// three languages, and the row is offered once (the heading-built copy went in round 9656).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const openAndAsk = async (query) => {
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && d.open; }, null, { timeout: 10000 });
    await p.evaluate((q) => { const i = document.getElementById('vpPalIn'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, query);
    await p.waitForTimeout(250);
    const rows = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#vpPalList .vp-pal-item'), (e) => e.getAttribute('data-key') || ''));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
    return { rows, said };
  };

  await boot();
  assert.ok(await p.evaluate(() => { const c = document.getElementById('greetCard296'); return c && c.hidden; }), 'the greeting card is hidden on a device with nothing to come back to');

  const en = await openAndAsk('welcome back');
  assert.match(en.said, /half-watched video/, 'the greeting row says when the card appears (' + en.said + ')');
  assert.ok(!/shows up only when it can be used/.test(en.said), 'and not the generic line (' + en.said + ')');
  const greetRows = en.rows.filter((k) => /greet/i.test(k));
  assert.deepEqual(greetRows, ['feat:#greetCard296'], 'the greeting card is offered by exactly one row (' + greetRows.join(', ') + ')');

  for (const [lang, re, noGeneric] of [
    ['hi', /\u0906\u0927\u093e \u0926\u0947\u0916\u093e/, /shows up only when/],
    ['gu', /\u0a85\u0aa1\u0aa7\u0ac1\u0a82 \u0a9c\u0acb\u0aaf\u0ac7\u0ab2\u0ac1\u0a82/, /shows up only when/]
  ]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const label = await p.evaluate(() => window.T('Welcome back'));
    const said = await openAndAsk(label);
    assert.match(said.said, re, lang + ': the greeting row is written in this language (' + said.said + ')');
    assert.ok(!noGeneric.test(said.said), lang + ': not left as the generic English line (' + said.said + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the greeting finder row says when the card appears, in three languages, and is offered once');
}).catch((e) => { console.error(e); process.exitCode = 1; });
