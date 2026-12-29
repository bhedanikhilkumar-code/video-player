/* Round 10460 (w2): the comparison in the state a local file puts the page in.

   The four visible-text guards before this one read the page at boot (10410, 10420, 10430) and with a queue running
   (10450). Opening a local file is a third state and the widest: it brings the player, the excerpt panel, the caption
   list and the notes card into the page, 1,771 visible strings against 1,207 at boot.

   Measured in that state: eight strings come back unchanged after switching to Hindi and to Gujarati, and every one is
   data or a unit rather than a sentence - the brand, the fixture's own file name, two sample-rate labels, a preset name
   from the file, the two example addresses, and the cue text the fixture carries ("0:00 Intro / 1:23 Chorus").

   The notes card is still out of reach even here: its box stays disabled after a file is loaded, so this guard does not
   claim it. That is named rather than implied, and it is the next state to work out.

   What it cannot see: text that arrives after the switch, and any card this walk does not open. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const allowed = new Set(['HD Video Player', 'owned-sqrt-fade-stereo.wav', '12 kHz', '1 kHz', '🌙 Nightcore', 'https://youtube.com/watch?v=...', 'https://site.com/video-link', '0:00 Intro\n1:23 Chorus']);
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
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.locator('#lpVideo').evaluate((v) => v.pause());
  await p.waitForTimeout(600);
  const en = await grab();
  assert.ok(en.length > 1200, 'the file brings the panels up, got ' + en.length + ' visible strings');
  const same = [];
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(700);
    const tr = await grab();
    for (const s of en) if (tr.includes(s) && /[A-Za-z]{3}/.test(s) && !allowed.has(s)) same.push(lg + ': ' + s.slice(0, 70));
  }
  const sentinel = 'w2 sentinel - no row carries this sentence';
  assert.equal(await p.evaluate(k => window.T(k), sentinel), sentinel, 'the comparison would see an untranslated sentence if one were there');
  assert.deepEqual(same, [], 'every visible sentence with a file open answers in Hindi and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + en.length + ' visible strings with a local file open answer in Hindi and Gujarati');
});
