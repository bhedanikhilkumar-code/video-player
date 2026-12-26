// Round 9460 (w2): the shortcut sheet and the settings panel each carried their own copy of the filter.
// Round 9457 taught the panel's copy that a one-letter query asks about a key, and 9458 did the same for
// the reader's own keys - but the sheet, which is how most people open the list (the ? key), kept the old
// filter, so pressing ? and typing "m" still returned 35 of the 64 rows. One matcher now answers for both.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true; v.xkeys280 = { play: 'm', cinema: 'k' };
    localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.keyboard.press('Shift+Slash');
  await p.waitForFunction(() => {
    const o = document.getElementById('scHelpOverlay');
    const r = o ? o.getBoundingClientRect() : null;
    return !!r && r.width > 0 && r.height > 0;
  }, null, { timeout: 10000 });

  const probe = (q) => p.evaluate((v) => {
    const i = document.getElementById('scSheetFind');
    i.value = v; i.dispatchEvent(new Event('input', { bubbles: true }));
    const lis = [...document.querySelectorAll('#scHelpOverlay .sc-help-list li')];
    const shown = lis.filter((l) => !l.hidden);
    return {
      count: (document.getElementById('scSheetFindCount') || {}).textContent || '',
      shown: shown.length,
      total: lis.length,
      texts: shown.map((l) => l.textContent.replace(/\s+/g, ' ').trim()),
    };
  }, q);

  const m = await probe('m');
  assert.ok(m.total > 40, 'the sheet has its rows (' + m.total + ')');
  assert.ok(m.shown < 12, 'one letter no longer returns most of the sheet (' + m.shown + ' of ' + m.total + ')');
  assert.ok(m.texts.some((t) => /^M\b/.test(t)), 'the row for M is among them');
  assert.ok(!m.texts.some((t) => /Page Up/.test(t)), 'and a row with an m inside a word is gone');
  assert.match(m.count, /Showing/, 'the count line still reports what is left (' + m.count + ')');

  // The reader's own keys in the sheet follow the same rule: M stays, the K chip with an m in its action goes.
  assert.ok(m.texts.some((t) => /M = /.test(t)), 'the key bound to M is listed (' + JSON.stringify(m.texts.slice(-3)) + ')');
  assert.ok(!m.texts.some((t) => /K = /.test(t)), 'the K chip whose action name has an m in it is filtered out');

  const volume = await probe('volume');
  assert.ok(volume.shown >= 3, 'a word query still matches the rows that mention it (' + volume.shown + ')');

  // And the panel's own box answers the same way, from the same matcher.
  const panel = await p.evaluate(() => {
    const i = document.getElementById('scFind');
    i.value = 'm'; i.dispatchEvent(new Event('input', { bubbles: true }));
    const lis = [...document.querySelectorAll('#scBox ul li')];
    return lis.filter((l) => !l.hidden).length;
  });
  assert.ok(panel < 12, 'the settings panel agrees with the sheet (' + panel + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the ? sheet filters shortcuts by the key, the same way the settings panel does');
}).catch((e) => { console.error(e); process.exitCode = 1; });
