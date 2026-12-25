// Round 9884: the folded-card hole. A line inside a closed card cannot announce anything, so a write into one is news
// the person misses until they open the card - and if the line was the only place that fact was said, they missed it
// entirely.
//
// The page meets a person with every card folded, so this drives it in that state: keyboard shortcuts, the header
// chips, and a storage event from another tab (the way a second window changes the stores under this page). It
// records every write into a live region together with whether that line was rendered and which fold it sat in, and
// holds the rule that no action taken from outside the cards speaks into one.
//
// A language switch is excluded by name: it repaints every line in the app on purpose, folded or not, and the person
// asked for it. Round 9884 measured that case separately (it is the only thing that writes into folded lines today).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // Deliberately do NOT open the folds: this is the page as a person meets it.
  await p.waitForTimeout(600);

  await p.evaluate(() => {
    window.__rec9884 = [];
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
      const id = live.id || live.tagName.toLowerCase();
      const d = live.closest('details');
      const last = window.__rec9884[window.__rec9884.length - 1];
      if (last && last.id === id && last.text === text.slice(0, 70)) return;
      window.__rec9884.push({ id, text: text.slice(0, 70), rendered: rendered(live), fold: d && !d.open ? (d.id || 'details') : '' });
    };
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') note(m.target);
        else for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) note(n);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  const act = async (fn, wait) => { await p.evaluate(fn); await p.waitForTimeout(wait || 500); };

  await act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'u', bubbles: true })));
  await act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true })));
  await act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true })));
  await act(() => { const b = document.getElementById('themeBtn'); if (b) b.click(); });
  await act(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await act(() => {
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000001: [{ t: 5, name: 'from another tab' }] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-marks.v1' }));
  }, 700);
  await act(() => {
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'a note from another tab' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-notes.v1' }));
  }, 700);
  await act(() => {
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ vid00000001: [{ t: 9, x: 'a timed note from another tab' }] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-tnotes306.v1' }));
  }, 700);

  const rec = await p.evaluate(() => window.__rec9884);
  const folds = await p.evaluate(() => [...document.querySelectorAll('details')].filter((d) => !d.open && d.id).length);
  assert.ok(folds > 50, 'the page really is folded when this runs (' + folds + ' closed cards with an id)');

  const folded = rec.filter((r) => !r.rendered && r.fold);
  assert.deepEqual(folded, [], 'no action taken from outside the cards speaks into a folded line (' + folded.length + ': ' + JSON.stringify(folded.slice(0, 4)) + ')');

  // The instrument has to be shown alive in this state, or a zero proves nothing: a language switch repaints every
  // line in the app on purpose, folded cards included, so it must be seen doing exactly that.
  const before = rec.length;
  await act(() => { const b = document.getElementById('langBtn'); if (b) b.click(); }, 1500);
  const afterLang = await p.evaluate(() => window.__rec9884);
  const foldedByLang = afterLang.slice(before).filter((r) => !r.rendered && r.fold);
  assert.ok(foldedByLang.length > 20, 'a language switch does write into folded cards, so the observer sees them (' + foldedByLang.length + ' of ' + (afterLang.length - before) + ' writes)');

  // And once the page is back in English, the rule still holds: no action from outside the cards speaks into a fold.
  await act(() => { const b = document.getElementById('langBtn'); if (b) b.click(); }, 1500);
  const mark = (await p.evaluate(() => window.__rec9884)).length;
  await act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'u', bubbles: true })));
  await act(() => { const b = document.getElementById('themeBtn'); if (b) b.click(); });
  await act(() => {
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000002: [{ t: 7, name: 'another tab, again' }] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-marks.v1' }));
  }, 700);
  const tail = (await p.evaluate(() => window.__rec9884)).slice(mark);
  const foldedTail = tail.filter((r) => !r.rendered && r.fold);
  assert.deepEqual(foldedTail, [], 'and again after the language came back (' + foldedTail.length + ': ' + JSON.stringify(foldedTail.slice(0, 4)) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + rec.length + ' live-region writes with ' + folds + ' cards folded, none into a folded line; the language repaint wrote ' + foldedByLang.length + ' of them, so the observer is alive');
}).catch((e) => { console.error(e); process.exitCode = 1; });
