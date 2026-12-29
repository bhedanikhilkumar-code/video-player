// Round 8429 let the engine skip layout and paint for library rows off screen, which is what made a
// keystroke cheap. That kind of speed is easy to get quietly wrong, so this drives the three things that
// would break: a far row must scroll into view and read its real height, a control on a far row must take
// focus and be scrolled into view with it, and a row that grows after its first paint must move the
// scrollbar with it rather than leaving it lying about the position. The browser's own find-in-page cannot
// be driven from this harness; window.find is used as the proxy for "the text is findable", and it behaves
// identically with the rule and without it. Round 8430.
const assert = require('node:assert/strict');
const mk = (k, prefix, title) => Array.from({ length: k }, (_, i) => ({
  id: (prefix + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11),
  title: title ? title(i) : prefix + ' video ' + i + ' with a fairly long title',
  ts: Date.now() - i * 60000
}));
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const favs = mk(200, 'f', (i) => (i === 150 ? 'needlefaraway unique title' : 'f video ' + i + ' with a fairly long title'));
  const lib = { queue: mk(50, 'q'), hist: mk(200, 'h'), favs: favs, later: mk(50, 'l') };
  await p.evaluate((d) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d));
  }, lib);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const out = await p.evaluate(async () => {
    const ul = document.getElementById('favList');
    const open = [...ul.querySelectorAll('button')].find((b) => /Show all/.test(b.textContent || ''));
    if (open) open.click();
    await new Promise((x) => setTimeout(x, 600));
    const rows = [...ul.children];
    const r = { rows: rows.length };

    // The text is findable in the document at all.
    r.findHit = window.find('needlefaraway');

    // A far row scrolls into view and reads its real height, not a placeholder.
    rows[120].scrollIntoView({ block: 'center' });
    await new Promise((x) => setTimeout(x, 300));
    const box = rows[120].getBoundingClientRect();
    r.scrollIntoViewOk = box.top >= 0 && box.bottom <= window.innerHeight;
    r.farHeight = Math.round(box.height);

    // A control on a far row takes focus, and the row comes into view with it.
    const btn = rows[180].querySelector('button');
    if (btn) btn.focus();
    await new Promise((x) => setTimeout(x, 300));
    r.focused = document.activeElement === btn;
    const b180 = rows[180].getBoundingClientRect();
    r.focusInView = b180.top >= 0 && b180.bottom <= window.innerHeight;

    // A row that grows after its first paint moves the scrollbar by the growth.
    const before = ul.scrollHeight;
    const target = rows[190];
    const h0 = target.getBoundingClientRect().height;
    target.style.minHeight = '400px';
    await new Promise((x) => setTimeout(x, 250));
    r.grew = Math.round(target.getBoundingClientRect().height - h0);
    r.scrollGrew = ul.scrollHeight - before;
    return r;
  });

  assert.ok(out.findHit, 'the title on a far row is findable in the document');
  assert.ok(out.scrollIntoViewOk, 'a far row scrolls into view rather than staying hidden');
  assert.ok(out.farHeight > 100, 'and reads its real height, not a placeholder: ' + out.farHeight);
  assert.ok(out.focused, 'a control on a far row takes focus');
  assert.ok(out.focusInView, 'and its row is scrolled into view with it');
  assert.ok(out.grew > 200, 'the row grew after its first paint: ' + out.grew);
  assert.ok(Math.abs(out.scrollGrew - out.grew) <= 8, 'the scroll height followed the growth rather than staying at the placeholder: grew ' + out.grew + ', scroll grew ' + out.scrollGrew);

  assert.deepEqual(errors, []);
  console.log('PASS rows off screen stay findable, scrollable, focusable, and their height changes move the scrollbar');
}).catch((e) => { console.error(e); process.exitCode = 1; });
