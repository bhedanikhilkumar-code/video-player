// Round 9888: loading a video said fifteen sentences about cards nobody had opened.
//
// Fifteen analysis cards write their per-video reset into a role=status line when a new video loads - "Cues are
// disarmed.", "Region frame cleared.", "Pixel probe cleared.", "Scanline profile cleared." and their neighbours. Those
// lines sit inside cards the person has not opened, and a polite live region is announced on every text change, so
// loading one video read out fifteen resets over whatever the person was listening to.
//
// They are states, not answers: the sentence is still there to read when the card is opened, and the chips that arm
// each tool carry their own pressed state. They keep role=status - the app's card-toast rule reads that marker to know
// a card owns a line - and carry aria-live="off", the same shape round 9887 gave the ticking readouts.
//
// Two announcing writes into off-page lines are expected and named here, because a guard that says "three or fewer"
// would hide a fourth: the clip itinerary's "Itinerary stopped." is also an answer and its line is built on demand, and
// #backgroundVideo is an off-screen announcer by design (it says what is now playing, and says it twice - once with the
// id, once with the title - which is its own small round).
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const EXPECTED = new Set(['ciStatus500', 'backgroundVideo']);
const READOUTS = ['pcStatus509', 'rsStatus568', 'ppStatus560', 'pcStatus565', 'lbStatus577', 'lbStatus578', 'lbStatus575',
  'slStatus566', 'emStatus564', 'csStatus563', 'rpStatus569', 'fwStatus558', 'fhStatus556', 'wsStatus555', 'ciStatus500'];

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    window.__off9888 = [];
    const liveOf = (n) => { let e = n.nodeType === 1 ? n : n.parentElement; while (e) { if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e; e = e.parentElement; } return null; };
    const rendered = (e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return !((r.width === 0 && r.height === 0) || cs.display === 'none' || cs.visibility === 'hidden' || !!e.closest('[hidden]'));
    };
    const seen = {};
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const live = liveOf(node);
        if (!live) continue;
        if ((live.getAttribute('aria-live') || '') === 'off') continue;
        const id = live.id || live.tagName.toLowerCase();
        const text = (live.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!text || seen[id] === text) continue;
        seen[id] = text;
        if (!rendered(live)) window.__off9888.push({ id, text });
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(4000);

  const off = await p.evaluate(() => window.__off9888);
  const unexpected = off.filter((o) => !EXPECTED.has(o.id));
  assert.deepEqual(unexpected, [], 'loading a video announces nothing about a card nobody opened (' + unexpected.length + ': ' + JSON.stringify(unexpected.slice(0, 6)) + ')');

  // The fourteen that were silenced keep the marker the app reads and are marked as readouts.
  const marked = await p.evaluate((ids) => ids.map((id) => {
    const e = document.getElementById(id);
    return e ? { id, role: e.getAttribute('role'), live: e.getAttribute('aria-live') } : { id, missing: true };
  }), READOUTS);
  const present = marked.filter((m) => !m.missing);
  assert.ok(present.length >= 14, 'the analysis cards are on the page (' + present.length + ' of ' + READOUTS.length + ')');
  for (const m of present) {
    assert.equal(m.role, 'status', m.id + ' keeps the marker (' + m.role + ')');
    if (m.id === 'ciStatus500') continue;
    assert.equal(m.live, 'off', m.id + ' is marked a readout (' + m.live + ')');
  }

  // And the sentence a person opens the card to read is still there.
  const said = await p.evaluate(() => (document.getElementById('pcStatus509') || {}).textContent);
  assert.ok(/disarmed|No cues|armed/i.test(said || ''), 'the card still says its state when it is opened (' + JSON.stringify(said) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a loaded video: ' + off.length + ' announcing writes into off-page lines, all expected (' + JSON.stringify(off.map((o) => o.id)) + '); ' + present.length + ' readouts marked');
}).catch((e) => { console.error(e); process.exitCode = 1; });
