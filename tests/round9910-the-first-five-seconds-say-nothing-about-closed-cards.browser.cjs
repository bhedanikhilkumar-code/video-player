// Round 9910: the first five seconds after the page loads said three sentences about cards nobody had opened.
//
// Every lane measures after a video is playing. A person starts before that: the page settles, cards build themselves,
// and each closed card writes its empty state into a role=status line - "No companion captions loaded.", "Read primary
// captions first.", "No clips yet. Mark a start and end, then add a clip." A polite live region is announced on every
// text change, so a person who had just arrived, with nothing playing, was read three sentences about cards they had
// not asked for.
//
// Two of the three are the closed-card defect 9888 fixed for the analysis cards, on a different set: the line keeps
// role=status and carries aria-live="off", so the sentence is read when the card is opened and not before. The third,
// ciStatus500, shares its line with "Itinerary stopped." - an answer to something the person started, which is spoken
// on purpose - so it is named here as expected and left for its own round, where the empty state and the answer can be
// separated by which write they belong to.
const assert = require('node:assert/strict');

const EXPECTED = new Set(['ciStatus500']);

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__f59910 = [];
    const t0 = performance.now();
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
    const start = () => {
      const seen = {};
      new MutationObserver((ms) => {
        for (const m of ms) {
          const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
          if (!node) continue;
          const live = liveOf(node);
          if (!live) continue;
          if ((live.getAttribute('aria-live') || '') === 'off') continue;
          const text = (live.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
          const key = live.id || live.tagName;
          if (!text || seen[key] === text) continue;
          seen[key] = text;
          if (!rendered(live)) window.__f59910.push({ ms: Math.round(performance.now() - t0), id: key, text });
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  });

  await boot();
  await p.waitForTimeout(5200);

  const heard = await p.evaluate(() => window.__f59910);
  const unexpected = heard.filter((h) => !EXPECTED.has(h.id));
  assert.deepEqual(unexpected, [], 'in the first five seconds, with nothing playing, nothing is announced about a card nobody opened (' + JSON.stringify(unexpected) + ')');

  const marked = await p.evaluate(() => ['dualStatus499', 'ccStatus501'].map((id) => {
    const e = document.getElementById(id);
    return e ? { id, role: e.getAttribute('role'), live: e.getAttribute('aria-live'), text: (e.textContent || '').trim().slice(0, 40) } : { id, missing: true };
  }));
  for (const m of marked) {
    assert.equal(m.missing, undefined, m.id + ' is on the page');
    assert.equal(m.role, 'status', m.id + ' keeps the marker the card-toast rule reads (' + m.role + ')');
    assert.equal(m.live, 'off', m.id + ' is marked a readout (' + m.live + ')');
    assert.ok(m.text && m.text.length > 0, m.id + ' still carries its sentence for reading (' + JSON.stringify(m.text) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS first five seconds: ' + heard.length + ' announcing write(s) into off-page lines, all expected (' + JSON.stringify(heard.map((h) => h.id)) + '); 2 readouts marked');
}).catch((e) => { console.error(e); process.exitCode = 1; });
