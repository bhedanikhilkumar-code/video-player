/* Round 8136 (w2): a store whose saved value cannot be parsed is data the app cannot show, and nothing
   anywhere said so. A person whose device holds one sees an empty card and has no way to tell whether
   the store is empty or broken - the same "silently loses" shape as the restore rounds, one step
   earlier: the app never noticing.
   The line names the stores, and the conditions are the ones that keep it honest:
   - only a value that is JSON-shaped and fails to parse counts. A missing key is not a failure, an
     empty store is not a failure, and a plain one-word setting that was never JSON is not a failure -
     a line that cries wolf once is dead.
   - it is shown only when the list is non-zero; a permanent "0 unreadable stores" is noise on a card
     whose whole job is to tell people something true.
   - it reports and changes nothing. No repair, no rewrite, no cleanup - the person learns a fact about
     their device, and what to do about it is a separate question.
   - it uses the same JSON.parse the app's own readers use, on the same keys, rather than a second
     parser with its own rules.
   Driven with three stores at once: one broken JSON value that must be named, one plain string that
   must not be, and one empty store that must not be. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const read = () => p.evaluate(async () => {
    (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    await new Promise((r) => setTimeout(r, 900));
    const el = document.getElementById('dataUnread8136');
    return el ? { hidden: el.hidden, text: el.textContent } : null;
  });

  const clean = await read();
  assert.ok(clean, 'the storage card has the line');
  assert.equal(clean.hidden, true, 'with nothing broken the line is not shown at all: ' + JSON.stringify(clean));

  await p.evaluate(() => {
    localStorage.setItem('vp-lp.v1', '{"broken":');      // JSON-shaped, cannot parse - must be named
    localStorage.setItem('vp-flip.v1', 'not json at all'); // never JSON - must not be named
    localStorage.setItem('vp-tags.v1', '');              // empty - must not be named
  });
  const shown = await read();
  assert.equal(shown.hidden, false, 'a broken store brings the line up');
  assert.match(shown.text, /vp-lp\.v1/, 'it names the store it cannot read: ' + shown.text);
  assert.ok(!/vp-flip\.v1/.test(shown.text), 'a value that was never JSON is not called a failure: ' + shown.text);
  assert.ok(!/vp-tags\.v1/.test(shown.text), 'an empty store is not called a failure: ' + shown.text);
  assert.equal((shown.text.match(/vp-/g) || []).length, 1, 'it names exactly the store that is broken: ' + shown.text);

  // Reports, changes nothing: the broken value is still exactly what it was.
  const kept = await p.evaluate(() => localStorage.getItem('vp-lp.v1'));
  assert.equal(kept, '{"broken":', 'the line does not repair or rewrite what it found: ' + kept);

  assert.deepEqual(errors, []);
  console.log('PASS the storage card names the stores it cannot read: "' + shown.text + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });
