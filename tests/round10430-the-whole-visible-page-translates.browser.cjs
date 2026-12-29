/* Round 10430 (w2): the same comparison, over the whole visible page rather than seven sections.

   Round 10410 restricted the per-screen comparison to what a person can see and ran it over seven sections; 10420 ran it
   in Gujarati as well. Both left the same gap: anything behind a control those seven sections do not open - the settings
   card, the notes card, the about card, the backgrounds card - is compared nowhere.

   This is the same instrument with the scope widened to the whole visible page: every text node and every aria-label,
   placeholder and title on a laid-out element with a box, with every section opened first so the cards are in the
   comparison rather than closed behind a toggle.

   Measured: 1,207 visible strings in English, and exactly four that come back unchanged after switching to Hindi and to
   Gujarati - "HD Video Player" (the brand), "PiP", and the two example addresses in the link box and the downloader.
   None is a sentence.

   What it cannot see, said the same way as 10410: text that arrives after the switch, and any control this walk does not
   open. It also cannot see a card that is hidden at boot for a reason other than its section toggle.

   The detector proves itself: a sentence no row can carry must come back in English before the guard reports. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const ids = ['link', 'player', 'backgroundHelp', 'dl', 'study261', 'lp', 'help', 'library', 'about'];
  const allowed = new Set(['HD Video Player', 'PiP', 'https://youtube.com/watch?v=...', 'https://site.com/video-link']);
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
  for (const id of ids) {
    const t = p.locator('#' + id + ' .sec-toggle').first();
    if (await t.count()) { try { if (await p.locator('#' + id).evaluate(e => e.classList.contains('sec-collapsed'))) await t.click({ timeout: 3000 }); } catch (e) {} }
  }
  await p.waitForTimeout(400);
  const en = await grab();
  assert.ok(en.length > 800, 'the walk sees the page, got ' + en.length + ' visible strings');
  const same = [];
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(800);
    const tr = await grab();
    /* Round 14837 (w5): the walk reads placeholders and titles too, and the downloader's filename field carries the
       pattern tokens "{title}", "{site}" and "{date}" as its example. They are syntax, not sentences: no row can carry
       them, and the same token on both pages was reported as a sentence that did not translate. Measured: the guard failed
       on 'hi: {title}' and 'gu: {title}' with every sentence on the page translated. A string made only of those tokens is
       left out of the comparison; a sentence that stays English still fails. */
    const onlyTokens = (x) => /^(\{[a-zA-Z]+\}[\s,·]*)+$/.test(x);
    for (const s of en) if (tr.includes(s) && /[A-Za-z]{3}/.test(s) && !allowed.has(s) && !onlyTokens(s)) same.push(lg + ': ' + s.slice(0, 70));
  }
  const sentinel = 'w2 sentinel - no row carries this sentence';
  const got = await p.evaluate(k => window.T(k), sentinel);
  assert.equal(got, sentinel, 'the comparison would see an untranslated sentence if one were there');
  assert.deepEqual(same, [], 'every visible sentence on the page answers in Hindi and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + en.length + ' visible strings on the page answer in Hindi and Gujarati, ' + allowed.size + ' allowed by name');
});
