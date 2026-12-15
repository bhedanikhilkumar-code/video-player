// Round 9224: a card heading picked from the finder is remembered.
//
// The finder keeps the last five picks under "Recently used", stored as stable keys so a language switch cannot
// orphan them. A card row's key is not one of the section/action/feature keys, so the read path treated the stored
// value as an old translated label, matched no row and dropped it - and rewrote the store without it. Every card
// pick was remembered for exactly as long as the palette stayed open.
//
// Round 9124: this test named one card ("Chapters") and one key prefix ("head:"), and both had moved on - the cards
// are drawn under their own headings now and half the card rows carry "cardtitle:". So it reported a missing row
// that was there, and it could not have caught the prefix that was actually being dropped. It now asks the page
// which card rows exist, follows each row's own key, and checks the row is named by the card it goes to, so neither
// the label nor the prefix is a copy of the app kept in a test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const open = async () => {
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForFunction(() => !!document.getElementById('vpPalIn'), null, { timeout: 5000 });
    await p.waitForTimeout(300);
  };
  const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); };

  // One pick of a card row, for each card key prefix the finder draws. A card row is named by the card it goes to:
  // the target's own text starts with the row's label.
  const pickPrefix = async (prefix) => {
    await open();
    const got = await p.evaluate((prefix) => {
      const rows = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
      const r = rows.find((x) => (x.getAttribute('data-key') || '').indexOf(prefix + ':') === 0);
      if (!r) return { why: 'no ' + prefix + ' row' };
      const key = r.getAttribute('data-key');
      const label = (r.firstElementChild ? r.firstElementChild.textContent : '').trim();
      const id = key.slice(key.indexOf(':') + 1);
      const target = document.getElementById(id);
      const targetText = target ? (target.textContent || '').replace(/\s+/g, ' ').trim() : '';
      r.click();
      return { key: key, label: label, targetText: targetText, store: localStorage.getItem('vp-pal-recent.v1') };
    }, prefix);
    assert.ok(got.key, 'the finder draws a ' + prefix + ' card row (' + JSON.stringify(got) + ')');
    assert.ok(got.targetText.indexOf(got.label) === 0, 'the ' + prefix + ' row is named by the card it goes to (' + JSON.stringify(got) + ')');
    assert.ok((got.store || '').indexOf(got.key) >= 0, 'the ' + prefix + ' pick is stored under the row\'s own key (' + JSON.stringify(got.store) + ')');
    await p.waitForTimeout(400);
    return got;
  };

  const cardtitle = await pickPrefix('cardtitle');
  await close();
  const head = await pickPrefix('head');
  await close();

  await open();
  const seen = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    return {
      first: rows.slice(0, 4).map((x) => (x.firstElementChild ? x.firstElementChild.textContent : '').trim()),
      store: localStorage.getItem('vp-pal-recent.v1')
    };
  });
  for (const pick of [head, cardtitle]) {
    assert.ok(seen.first.indexOf(pick.label) >= 0, 'the ' + pick.key.split(':')[0] + ' pick is under Recently used when the finder reopens (' + JSON.stringify(seen) + ')');
    assert.ok((seen.store || '').indexOf(pick.key) >= 0, 'and the ' + pick.key.split(':')[0] + ' pick is still in the store (' + JSON.stringify(seen.store) + ')');
  }
  console.log('PASS a card heading pick survives closing the finder: ' + JSON.stringify({ first: seen.first, store: seen.store }));
}).catch((e) => { console.error(e); process.exitCode = 1; });
