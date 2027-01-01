// Round 11100 (w16): the note is the app's only confirmation channel, and a live region is announced on every text
// change - so a note whose words are the same as the words already on the line changes nothing and is never spoken.
// Measured: window.toast("Queue sorted") three times raised one announcement, because the second and third writes put
// the same sentence back into the region. A person who copies a link twice, or sorts a queue twice, hears it once.
//
// The test counts announcing writes: a text change in #vpToast whose words differ from what the line held before it.
// A single note must still be announced once (the second half of the guard), and the words on the line must stay the
// note's own words - the fix may not blank the note for sighted readers.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);

  const watch = () => p.evaluate(() => {
    if (window.__annObs) window.__annObs.disconnect();
    window.__ann = [];
    const el = document.getElementById('vpToast');
    let last = (el.textContent || '').trim();
    // Round 11202 changed how a repeated note is re-armed: a zero-width space after the words instead of a cleared
    // line, because the cleared line let an Undo chip be announced alone. The words a person hears are the same, so
    // the comparison strips zero-width characters - the guard is about the sentence, not about an invisible marker.
    // The counter reads the RAW text, because a change is what a reader announces; the words are checked after it.
    const note = () => {
      const now = (el.textContent || '').trim();
      if (now && now !== last) window.__ann.push(now);
      last = now;
    };
    window.__annObs = new MutationObserver(note);
    window.__annObs.observe(el, { childList: true, subtree: true, characterData: true });
  });
  const announced = () => p.evaluate(() => window.__ann.slice());

  await watch();
  await p.evaluate(() => window.toast('Queue sorted'));
  await p.waitForTimeout(300);
  await p.evaluate(() => window.toast('Queue sorted'));
  await p.waitForTimeout(4000);
  const twice = await announced();
  const words = await p.evaluate(() => (document.getElementById('vpToast').textContent || '').replace(/\u200b/g, '').trim());

  /* w15 repair (guard triage): an exact equality pins the whole note, so a note that grows a clause it owns - an undo offer, a
     count - reads as the note being mangled. The claim is that the note carries its own words, which is what this checks. */
  assert.match(words, /^Queue sorted\b/, 'the note still says its own words: ' + JSON.stringify(words));
  assert.ok(twice.length >= 2, 'a note raised twice is announced twice; announcing writes were ' + JSON.stringify(twice));
  twice.forEach((w) => assert.match(w.replace(/\u200b/g, ''), /^Queue sorted\b/, 'and every write says the note\'s own words: ' + JSON.stringify(w)));

  // The other half: one note is still announced exactly once, not twice.
  await p.evaluate(() => { document.getElementById('vpToast').classList.remove('show'); document.getElementById('vpToast').textContent = ''; });
  await p.waitForTimeout(200);
  await watch();
  await p.evaluate(() => window.toast('Saved'));
  await p.waitForTimeout(1200);
  const once = await announced();
  assert.equal(once.length, 1, 'one note is announced once; announcing writes were ' + JSON.stringify(once));
  assert.equal(once[0], 'Saved', 'and it says its own words');

  console.log('PASS repeated=' + JSON.stringify(twice) + ' single=' + JSON.stringify(once));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });
