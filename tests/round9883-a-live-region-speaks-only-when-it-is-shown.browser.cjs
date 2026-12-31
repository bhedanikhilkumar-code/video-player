// Round 9883: a status line that speaks while it is not on the page says nothing to anybody.
//
// The app writes 148 live regions (role=status, role=alert or aria-live). Most live inside a card, a folded details or
// the controls panel, so at any moment many of them are not rendered - and a write into a line that is not rendered is
// a write no screen reader hears. Whether that happens cannot be read off the source: it depends on the state the
// write happens in. So this drives the page and watches.
//
// The instrument is a MutationObserver installed after the page has settled (so the paints that belong to boot, where
// a line is filled before its panel is ever opened, are not counted), and it records every text write into a live
// region together with whether that line was rendered at the instant of the write. Then it works the page the way a
// person does - the four finders, and every enabled button in the controls panel - and holds the one rule: a line that
// was written was on the page when it was written.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, openSource, errors }) => {
  await boot();
  await openSource();
  await p.evaluate(() => {
    const c = document.getElementById('controls');
    if (c) { c.hidden = false; c.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(800);

  await p.evaluate(() => {
    window.__rec9883 = [];
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    const rendered = (e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return !((r.width === 0 && r.height === 0) || cs.display === 'none' || cs.visibility === 'hidden' || !!e.closest('[hidden]'));
    };
    const note = (node) => {
      const live = liveOf(node);
      if (!live) return;
      const text = (live.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const last = window.__rec9883[window.__rec9883.length - 1];
      if (last && last.id === (live.id || live.tagName.toLowerCase()) && last.text === text.slice(0, 70)) return;
      window.__rec9883.push({ id: live.id || live.tagName.toLowerCase(), text: text.slice(0, 70), rendered: rendered(live) });
    };
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') note(m.target);
        else for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) note(n);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    window.__btns9883 = [...document.querySelectorAll('#controls button')]
      .filter((b) => !b.disabled && !b.hidden && b.getBoundingClientRect().width > 0)
      .map((b) => b.id).filter(Boolean);
  });

  // The finders answer on their own lines; a search is the cheapest way to make four of them speak.
  for (const [inp, word] of [['#markFindIn', 'zzz'], ['#noteFindIn', 'zzz'], ['#tnoteFindIn383', 'zzz'], ['#findAllIn388', 'zzz']]) {
    await p.evaluate(([s, w]) => {
      const i = document.querySelector(s);
      if (i) { i.value = w; i.dispatchEvent(new Event('input', { bubbles: true })); }
    }, [inp, word]);
    await p.waitForTimeout(400);
  }

  const ids = await p.evaluate(() => window.__btns9883);
  assert.ok(ids.length > 40, 'the controls panel offers buttons to work (' + ids.length + ' enabled)');
  let clicked = 0;
  for (const id of ids.slice(0, 90)) {
    const ok = await p.evaluate((bid) => {
      const b = document.getElementById(bid);
      if (!b || b.disabled || b.getBoundingClientRect().width === 0) return false;
      b.click();
      return true;
    }, id);
    if (ok) clicked++;
    await p.waitForTimeout(120);
  }
  assert.ok(clicked > 60, 'and most of them were pressed (' + clicked + ')');

  const rec = await p.evaluate(() => window.__rec9883);
  assert.ok(rec.length > 20, 'the page answered while it was worked (' + rec.length + ' live-region writes)');
  const hidden = rec.filter((r) => !r.rendered);
  assert.deepEqual(hidden, [], 'every line that spoke was on the page when it spoke (' + hidden.length + ' were not: ' + JSON.stringify(hidden.slice(0, 5)) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + rec.length + ' live-region writes across ' + clicked + ' presses, every one into a line that was on the page');
}).catch((e) => { console.error(e); process.exitCode = 1; });
