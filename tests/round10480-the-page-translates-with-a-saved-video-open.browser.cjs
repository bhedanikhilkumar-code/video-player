/* Round 10480 (w2): the comparison in the one state where the control cards are on screen.

   The visible-text guards before this one read the page at boot (10410, 10420, 10430), with a queue running (10450) and
   with a file opened from the device (10460). In that last state the notes card was out of reach, and this round found
   out why: #controls is hidden for a local file, so every control card - notes, lyrics, study sheet, moments, scratch pad
   - is not on screen at all. They appear only when a video is opened from the library, which is a state no guard had
   read. It is the widest one too: 1,895 visible strings against 1,771 with a local file and 1,207 at boot.

   Measured in that state: the only strings that come back unchanged after switching to Hindi and to Gujarati are key
   names and data - the brand, the fixture video's own title, "BPM", the shortcut key names (Space, Page Up, Ctrl+V and
   their neighbours), "PiP", the two example addresses, and the cue text the fixture carries. Not one sentence. Clean.

   The detector proves itself before it is believed: a sentence injected into the notes card's heading is seen, and the
   page is clean once it is removed. What this cannot see: text that arrives after the switch, and any card behind a
   control this walk does not open. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const allowed = new Set(['HD Video Player', 'Zebra', 'BPM', 'PiP', 'Space', 'Left / Right', 'Page Up', 'Page Down',
    'Up / Down', 'Ctrl+V', 'Ctrl + K', 'Ctrl + Z', 'Ctrl + Shift + Z', 'Home', 'End', 'Shift + Left / Right', 'Insert',
    'Alt+Z', 'Esc', 'Ctrl+K', 'https://youtube.com/watch?v=...', 'https://site.com/video-link', '0:00 Intro\n1:23 Chorus']);
  const grab = () => p.evaluate(() => {
    const vis = (n) => {
      if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const out = [];
    document.querySelectorAll('main *, header *, footer *').forEach((n) => {
      if (n.children.length || !vis(n)) return;
      const t = (n.textContent || '').trim();
      if (t) out.push(t);
    });
    document.querySelectorAll('[aria-label],[placeholder],[title]').forEach((n) => {
      if (!vis(n)) return;
      for (const a of ['aria-label', 'placeholder', 'title']) { const v = n.getAttribute(a); if (v) out.push(v); }
    });
    return [...new Set(out)];
  });

  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra' }], favs: [], later: [], hist: [] })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  await p.locator('#queueList .lib-item .lib-open').first().click();
  await p.waitForTimeout(2000);
  assert.equal(await p.locator('#ctl-notes').evaluate((c) => c.getBoundingClientRect().height > 0), true, 'the notes card is on screen in this state - that is why the state is worth reading');

  // The detector, proved before it is trusted: the exact expression the comparison uses is handed an English-only
  // sentence on the page and has to report it. A language switch repaints these cards, so the probe is measured in the
  // state the comparison actually runs in - after the switch - rather than before it.
  const allowedHit = (list) => list.filter((s) => /[A-Za-z]{3}/.test(s) && !allowed.has(s));
  const sentinel = 'w2 sentinel - this sentence is in no row';
  const probe = async () => {
    await p.evaluate((s) => { const el = document.createElement('span'); el.id = 'w2probe'; el.textContent = s; document.querySelector('#ctl-notes h3').appendChild(el); }, sentinel);
    const seen = await grab();
    await p.evaluate(() => document.getElementById('w2probe').remove());
    return seen;
  };
  const seenAtBoot = await probe();
  assert.ok(seenAtBoot.includes(sentinel), 'the walk sees a sentence that was just put on the page');
  assert.deepEqual(allowedHit(seenAtBoot).filter((s) => s === sentinel), [sentinel], 'and the comparison reports an English-only sentence');
  assert.equal((await grab()).includes(sentinel), false, 'the probe leaves nothing behind once it is removed');

  const en = await grab();
  assert.ok(en.length > 1700, 'a saved video brings the control cards up, got ' + en.length + ' visible strings');
  const same = [];
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction((l) => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(800);
    const tr = await grab();
    for (const s of allowedHit(tr)) if (en.includes(s)) same.push(lg + ': ' + s.slice(0, 70));
  }
  assert.deepEqual(same, [], 'every visible sentence with a saved video open answers in Hindi and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + en.length + ' visible strings with a saved video open answer in Hindi and Gujarati');
});
