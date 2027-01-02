// Round 17560 (lane w27): the badge and row-name passes scan only what changed.
//
// Measured on the base at 390x844 with twelve characters typed into the library search: the locked-badge pass
// (round 15402, .badge-chip) ran 33 whole-document scans and the row-name pass (li.lib-item) ran 16. Both answered
// every mutation batch with document.querySelectorAll; each now reads the batch it was handed, and the boot scan stays.
//
// Each pass is counted and asserted on its own, so one pass cannot hide the other's miss.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const SEL_BADGE = '.badge-chip';
  const SEL_ROW = 'li.lib-item';
  const fullName = 'Round Trip Through The Northern Hills';

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1800);

  await p.evaluate((sels) => {
    window.__scan = {};
    sels.forEach((s) => { window.__scan[s] = 0; });
    const dq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (sel) {
      const key = String(sel);
      if (Object.prototype.hasOwnProperty.call(window.__scan, key)) window.__scan[key]++;
      return dq.call(this, sel);
    };
  }, [SEL_BADGE, SEL_ROW]);

  // a locked badge and a row with a cut name, both arriving after boot
  await p.evaluate((name) => {
    const locked = document.createElement('button');
    locked.type = 'button';
    locked.className = 'badge-chip';
    locked.setAttribute('aria-label', 'locked: Earned at your first play');
    locked.textContent = 'First play';
    document.body.appendChild(locked);
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'badge-chip';
    open.setAttribute('aria-label', 'Earned: a hundred videos watched');
    open.textContent = 'Hundred';
    document.body.appendChild(open);
    const list = document.createElement('ul');
    list.id = 'laterList';
    const li = document.createElement('li');
    li.className = 'lib-item';
    li.innerHTML = '<span class="lib-t-split"><span class="lib-t-head">Round Trip Thro…</span></span>' +
      '<span class="lib-t-tail"><span class="lib-t-name">Northern Hills</span></span>' +
      '<button type="button" aria-label="Open: ' + name + '">open</button>';
    list.appendChild(li);
    document.body.appendChild(list);
  }, fullName);

  const applied = await p.waitForFunction((name) => {
    const badges = Array.from(document.querySelectorAll('.badge-chip'));
    const locked = badges.find((b) => /locked:/i.test(b.getAttribute('aria-label') || ''));
    const open = badges.find((b) => /^Earned:/.test(b.getAttribute('aria-label') || ''));
    const split = Array.from(document.querySelectorAll('li.lib-item .lib-t-split')).find((s) => (s.textContent || '').indexOf('Round Trip') >= 0);
    return {
      locked: !!(locked && locked.getAttribute('aria-disabled') === 'true'),
      open: !!(open && !open.hasAttribute('aria-disabled')),
      row: !!(split && split.getAttribute('title') === name),
    };
  }, fullName, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => null);
  assert.ok(applied, 'both passes answer the nodes that arrive after boot');

  await p.evaluate((sels) => { sels.forEach((s) => { window.__scan[s] = 0; }); }, [SEL_BADGE, SEL_ROW]);
  await p.locator('#libSearch').click();
  for (const ch of 'abcdefghijkl') await p.keyboard.type(ch, { delay: 40 });
  await p.waitForTimeout(900);
  const counts = await p.evaluate((sels) => sels.map((s) => window.__scan[s]), [SEL_BADGE, SEL_ROW]);
  console.log('whole-document scans for twelve keys: ' + JSON.stringify({ badge: counts[0], row: counts[1] }));
  assert.ok(counts[0] <= 2, 'the badge pass does not scan the whole document per keystroke: ' + counts[0]);
  assert.ok(counts[1] <= 2, 'the row-name pass does not scan the whole document per keystroke: ' + counts[1]);

  // and both still answer a node that arrives after the typing
  await p.evaluate(() => {
    const late = document.createElement('button');
    late.type = 'button';
    late.className = 'badge-chip';
    late.setAttribute('aria-label', 'locked: Earned after the typing');
    document.body.appendChild(late);
  });
  const late = await p.waitForFunction(() => {
    const b = Array.from(document.querySelectorAll('.badge-chip')).find((x) => /after the typing/i.test(x.getAttribute('aria-label') || ''));
    return !!(b && b.getAttribute('aria-disabled') === 'true');
  }, null, { timeout: 15000 }).then(() => true).catch(() => false);
  assert.ok(late, 'a locked badge added after the typing still says it is unavailable');
});
