// Round 17615 (lane w27, test-only): every recent bundle round still carries its marker.
//
// On 2 Jan a bundle round rebuilt the bundle from a stale base and silently dropped round 17550's fix; the marker
// `dwellQueueStep9321` went 1 -> 0 across every later bundle and nothing failed. This guard reads the served bundles
// and checks that the rounds listed in round17615-bundle-markers.json still left their comment behind, so the same
// silent rebuild fails here instead of in a person's hands.
//
// Adding a newly landed bundle round is one line in that JSON file - not an edit here.
//
// Fleet rule 33: a missing comment is a HINT, not a verdict. A rebuild can rename a round's comment while its logic
// stays (round 17556 kept w13's sweep and lost its name), and it can keep a name while the logic goes. So this guard
// says which round's comment is gone and from which bundle, and the round's own guard on the same tree decides:
// red there means the logic went with it, green means only the name changed.
const assert = require('node:assert/strict');
const markersFile = require('./round17615-bundle-markers.json');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const MARKERS = (markersFile && markersFile.markers) || [];
  assert.ok(MARKERS.length >= 1, 'the marker list is not empty: ' + JSON.stringify(MARKERS));

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const bundles = await p.evaluate(async () => {
    const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src')).filter(Boolean);
    const out = [];
    for (const src of srcs) {
      const r = await fetch(src, { cache: 'no-store' });
      out.push({ src, text: await r.text() });
    }
    return out;
  });
  assert.ok(bundles.length >= 1, 'the page loads at least one script: ' + bundles.length);
  /* w9-notes: a round can land its marker inside index.html's own inline script (Round 17621 did), so the page's
     source is searched too - a comment is a comment wherever the page carries it. */
  const pageSource = await p.content();
  const all = bundles.map((b) => b.text).join('\n') + '\n' + pageSource;
  assert.ok(all.length > 10000, 'the bundle text was read: ' + all.length + ' bytes');

  const missing = MARKERS.filter((m) => all.indexOf(m) < 0);
  console.log('bundle(s) read: ' + JSON.stringify(bundles.map((b) => b.src)) +
    ' | markers checked: ' + JSON.stringify(MARKERS) + ' | missing: ' + JSON.stringify(missing));
  assert.deepEqual(missing, [],
    'HINT, not a verdict - these landed rounds\' comments are gone from ' +
    JSON.stringify(bundles.map((b) => b.src)) + ': ' + JSON.stringify(missing) +
    '. Run each of those rounds\' own guards on this tree: red there means the logic went with the comment; green means ' +
    'only the comment changed and this list needs the new name. A bundle written from a base that predates a round ' +
    'loses it the same way.');
});
