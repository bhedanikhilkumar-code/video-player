// A search whose only match is hidden by a list filter used to say "Nothing matches. Try
// another word." with the way out (round 5556) hidden, because that way out only knew the
// four length chips. Hide shorts, Only unwatched and Only rated hide the only match the
// same way. The way out covers them now, names what is in the way, and appears only when
// turning those chips off would actually show something. Round 5626.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs, done) => { const o = { id, title: t, ts: now - secs * 1000, dur: secs }; if (done) o.done = true; return o; };
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('aaaaaaaaaa1', 'Zebra short clip', 10), mk('bbbbbbbbb01', 'Alpha long lesson', 900)],
      favs: [mk('cccccccccc1', 'Zebra favourite short', 15)],
      hist: [mk('eeeeeeeeee1', 'Zebra watched already', 600, true), mk('ffffffffff1', 'Gamma unwatched', 300, false)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, laterHideShorts330: true, favHideShorts: true, histUnwatched: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const chip = () => p.evaluate(() => {
    const b = document.getElementById('libSearchLenOffBtn5556');
    if (!b) return { missing: true };
    return { hidden: b.hidden, text: b.textContent.trim(), aria: b.getAttribute('aria-label') };
  });
  const vis = (sel) => p.evaluate((s) => {
    const ul = document.querySelector(s);
    if (!ul) return null;
    // Round 5628: a day heading can stay on screen over its own matching rows now, so this
    // counts video rows only - a heading is not a saved item.
    return [...ul.children].filter(li => li.style.display !== 'none' && !li.classList.contains('hist-day') && !li.classList.contains('fav-fold-row') && !li.querySelector('.lib-empty')).length;
  }, sel);

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(450);
  assert.match(await msg(), /Nothing matches/, 'the box says nothing matches while the filters hide the matches (' + await msg() + ')');
  const c1 = await chip();
  assert.equal(c1.hidden, false, 'a way out is offered');
  assert.equal(c1.text, 'Turn off the list filters', 'and it names the filters in the way (' + c1.text + ')');
  assert.match(c1.aria, /Hide shorts, Only unwatched and Only rated/, 'the label spells out which chips it turns off (' + c1.aria + ')');

  await p.locator('#libSearchLenOffBtn5556').click();
  await p.waitForTimeout(600);
  assert.equal(await vis('#laterList'), 1, 'the Watch later short the filter hid is on screen (' + await vis('#laterList') + ')');
  assert.equal(await vis('#favList'), 1, 'and the favourite short');
  assert.equal(await vis('#histList'), 1, 'and the watched history row');
  // Round 15325 (lane w27): the sentence is "Showing 3 of 5 . Watch later 1 . Favourites 1 . History 1" since
  // round 14486 - "matching rows" is in no drawn label any more, so the old expectation tested a phrase the page
  // never says. The count and the breakdown are both checked now, which is stricter than the phrase was.
  const summary = await msg();
  assert.match(summary, /Showing 3 of 5\b/, 'the summary counts them (' + summary + ')');
  assert.match(summary, /Watch later 1\b/, 'and breaks the count down by list: Watch later (' + summary + ')');
  assert.match(summary, /Favourites 1\b/, 'and Favourites (' + summary + ')');
  assert.match(summary, /History 1\b/, 'and History (' + summary + ')');
  assert.equal((await chip()).hidden, true, 'the way out goes away once the matches show');

  // A word nothing matches still gets no way out: turning chips off would show nothing.
  await p.fill('#libSearch', 'zzzz');
  await p.waitForTimeout(450);
  assert.equal((await chip()).hidden, true, 'no way out when the word itself matches nothing');

  // The length chips keep their own wording and their own way out.
  await p.evaluate(() => { localStorage.setItem('vp-laterlen.v1', 'o30'); });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(450);
  const c2 = await chip();
  assert.equal(c2.hidden, false, 'the length dead end still offers a way out');
  assert.equal(c2.text, 'Turn off length filters', 'and still names the length filters (' + c2.text + ')');
  await p.locator('#libSearchLenOffBtn5556').click();
  await p.waitForTimeout(600);
  assert.match(await msg(), /Showing 1 of 5\b/, 'turning the length filter off shows the match (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the way out of a filter dead end covers the row filters too');
});
