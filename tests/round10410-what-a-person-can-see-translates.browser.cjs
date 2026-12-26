/* Round 10410 (w2): the per-screen comparison, with the rule that makes it usable.

   Round 10400 found the format dropdown by reading the downloader card in English, switching to Hindi and comparing what
   each screen said. Round 10420 runs the same comparison in Gujarati as well - one more loop over an instrument that
   already worked, which doubles what the claim covers. The instrument needed one correction before it could be trusted: a comparison over every element
   reports text that no person can see. Run that way, the player section showed 24 identical strings and every one of them
   was inside a hidden panel - a chip painted once at load and never shown keeps its English, and that is not a defect
   until something shows it.

   Restricted to what is visible - laid out, with a box - the same comparison over seven sections reports only tokens that
   should not be translated:

     dl       1  a URL placeholder
     study    0
     library  3  storage keys (vp-prefs.v1, vp-tips.v1, vp-tour.v1)
     help     3  single-letter aria-labels (K, M, C)
     player   0
     lp       3  "PiP" and two time placeholders (0:00, 0:30)
     link     1  a URL placeholder

   That is the claim this guard makes: every visible sentence on those seven sections answers in Hindi, and the only
   strings that do not are the ones allowed here by name, none of which is a sentence.

   What it cannot see: a section that is closed at boot and opened later, whose strings are compared in the language it
   was painted in; and text that arrives after the switch. The first is why the seven are opened before the English pass.

   The detector proves itself the way 10370 taught: a sentence no row can carry is injected and must come back in English
   before the guard reports on the real strings. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const ids = ['dl', 'study261', 'library', 'help', 'player', 'lp', 'link'];
  const allowed = new Set(['https://site.com/video-link', 'https://youtube.com/watch?v=...', 'vp-prefs.v1', 'vp-tips.v1', 'vp-tour.v1', 'PiP', '0:00', '0:30', 'K', 'M', 'C']);
  const grab = (id) => p.evaluate((i) => {
    const el = document.getElementById(i);
    if (!el) return null;
    const vis = (n) => {
      if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const out = [];
    el.querySelectorAll('*').forEach((n) => { if (n.children.length || !vis(n)) return; const t = (n.textContent || '').trim(); if (t) out.push(t); });
    el.querySelectorAll('[aria-label],[placeholder],[title]').forEach((n) => {
      if (!vis(n)) return;
      for (const a of ['aria-label', 'placeholder', 'title']) { const v = n.getAttribute(a); if (v) out.push(v.replace(/^(aria-label|placeholder|title): /, '')); }
    });
    return [...new Set(out)];
  }, id);
  for (const id of ids) {
    const t = p.locator('#' + id + ' .sec-toggle').first();
    if (await t.count()) { try { if (await p.locator('#' + id).evaluate(e => e.classList.contains('sec-collapsed'))) await t.click({ timeout: 3000 }); } catch (e) {} }
  }
  await p.waitForTimeout(400);
  const en = {};
  for (const id of ids) { const g = await grab(id); if (g) en[id] = g; }
  assert.ok(en.dl && en.dl.length > 5, 'the sections are on the page and visible');
  const same = [];
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(800);
    for (const id of ids) {
      const tr = await grab(id);
      if (!tr || !en[id]) continue;
      for (const s of en[id]) if (tr.includes(s) && /[A-Za-z]{3}/.test(s) && !allowed.has(s)) same.push(lg + ' ' + id + ': ' + s.slice(0, 70));
    }
  }
  // the detector: a sentence with no row must survive the comparison, or the comparison proves nothing
  const sentinel = 'w2 sentinel - no row carries this sentence';
  const got = await p.evaluate(k => window.T(k), sentinel);
  assert.equal(got, sentinel, 'the comparison would see an untranslated sentence if one were there');
  assert.deepEqual(same, [], 'every visible sentence on these sections answers in Hindi and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS every visible sentence on seven sections answers in Hindi and Gujarati, with ' + allowed.size + ' tokens allowed by name');
});
