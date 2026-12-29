/* Round 9712 (w2): three of the five error situations driven, so "the app says something else now" is measured and
   not just read off the source.

   Round 9711 retired five rows by matching each one to the sentence the code calls today. That is a fact about the
   source, not about the screen: a row can be dead because the wording moved, or because the situation itself is gone,
   and a retirement is exactly where an app can quietly lose a behaviour. So three of the five are driven here, each
   proving two things at once - the sentence the app uses now appears, and the retired one does not.

     A-B refusal      "Set A and B first."                        driven from the loop-minutes chip with no A or B set
     circuit file     "This is not a valid circuit file. Nothing was added."   driven with a broken JSON file
     queue reverse    "Queue order reversed"                      driven with three queued videos

   The fourth and fifth are not driven here and the reasons are different. The queue-full sentence needs a list's own
   status line to fire with fifty videos already queued, and my drive of it (Add all on the favourites card with the
   queue at fifty) did not produce it - the instrument, not the app, is what is missing, so the row stays retired on the
   source evidence alone. The YouTube one needs a real lookup, which the harness blocks by design.

   What this cannot see: any error path nobody thought to drive. It proves these three and claims only these three. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  /* Round 15339 (w22): this guard read document.body.textContent, and a whole-page read is a false instrument twice
     over - it carries the page's own inline script source, and it cannot tell a line that is drawn from one that is
     only in the markup. It now reads the surface that owns each sentence, and asks the box whether that surface is
     actually drawn (the new fleet rule: a text read plus a box size, never the whole page, never innerText alone -
     innerText comes back empty on a row that content-visibility or an offscreen box has parked, which is what made
     the broken-circuit case fail on a tree that was fine). The retired sentence is still searched across the page,
     but through a text-node walk that skips script and style, so the page's own source cannot answer for the app. */
  const pageText = () => p.evaluate(() => {
    let out = '';
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const el = n.parentElement;
      if (!el || el.closest('script,style,noscript')) continue;
      out += ' ' + (n.nodeValue || '');
    }
    return out;
  });
  const surface = (kind) => p.evaluate((kind) => {
    const el = kind === 'toast'
      ? [...document.querySelectorAll('[class*="vp-toast-text"]')].pop()
      : document.querySelector(kind);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { text: el.textContent || '', w: b.width, h: b.height };
  }, kind);
  const fired = async (now, gone, what, kind) => {
    const s = await surface(kind);
    assert.ok(s, what + ': the surface that carries the sentence (' + kind + ') is not on the page');
    assert.ok(s.text.includes(now), what + ': the app should say "' + now + '" - that surface says ' + JSON.stringify(s.text.slice(0, 120)));
    assert.ok(s.w > 0 && s.h > 0, what + ': the sentence is in the markup but its surface is not drawn (' + Math.round(s.w) + 'x' + Math.round(s.h) + ')');
    const t = await pageText();
    assert.ok(!t.includes(gone), what + ': the retired sentence "' + gone + '" is on screen too');
  };

  await boot();
  await openSource();

  // 1. The A-B loop-minutes chip refuses without A and B.
  const ab = await p.evaluate(async () => {
    const box = document.getElementById('loopMinChips298');
    const b = box ? [...box.querySelectorAll('.chip')].filter((x) => /^1 min$/.test((x.textContent || '').trim()))[0] : null;
    if (!b) return 'no chip';
    b.click(); await new Promise((r) => setTimeout(r, 400)); return 'clicked';
  });
  assert.equal(ab, 'clicked', 'the A-B loop-minutes chip was not found');
  await fired('Set A and B first.', 'Set B after A - play a little more first.', 'A-B refusal', 'toast');

  // 2. A broken circuit file is refused with the sentence the app carries now.
  await p.evaluate(() => { const d = document.getElementById('circuitExchange422'); if (d) d.open = true; });
  await p.locator('#ceFile422').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{not json') });
  await p.waitForTimeout(900);
  await fired('This is not a valid circuit file. Nothing was added.', 'Could not read that circuit file.', 'broken circuit file', '#ceStatus422');

  // 3. Reversing a queue of three says so.
  await p.evaluate(() => {
    const q = [0, 1, 2].map((i) => ({ id: 'vid' + String(i).padStart(8, '0'), title: 'Video ' + i }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [] }));
  });
  await boot();
  const rev = await p.evaluate(async () => {
    const b = [...document.querySelectorAll('button,.chip')].filter((x) => /Reverse order/.test((x.textContent || '').trim()))[0];
    if (!b) return 'no reverse control';
    b.click(); await new Promise((r) => setTimeout(r, 500)); return 'clicked';
  });
  assert.equal(rev, 'clicked', 'the reverse-order control was not found');
  await fired('Queue order reversed', 'Queue reversed - last is next now.', 'queue reverse', 'toast');

  console.log('PASS three retired error sentences are not on screen and the sentences the app uses now are');
});
