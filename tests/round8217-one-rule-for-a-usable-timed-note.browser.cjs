// Round 8217: three readers of vp-tnotes306.v1 each carried their own idea of a usable timed note. The
// player's list demanded a finite numeric time and deleted anything else from the store; the find card
// accepted any row with text, whatever its time; the search card turned a missing time into 0:00 and
// offered it as a jump to the start of the video. One rule decides now, and it reads a time stated as a
// digits-only string the way the download store does (round 8214), so a note written by another build is
// not thrown away over its JSON type.
// Four readers, not three: the load-time cleaner that rewrites the stored copy (index.html:50184) also
// carried the same inline rule, and it is the one that decides what survives a reload - a string-time note
// was deleted from the store at boot before any card could show it. All four are covered here: the rule at
// its boundaries, the find card and the search card by what they list for one store, and the player's own
// list and the load cleaner by source shape - the player's list cannot be driven without a loaded video, so
// the test asserts both call the one rule instead of carrying their own check.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const id = 'dQw4w9WgXcQ';
  await p.evaluate(([id]) => localStorage.setItem('vp-tnotes306.v1', JSON.stringify({
    [id]: [{ t: 30, x: 'alpha good' }, { t: '120', x: 'alpha stringtime' }, { x: 'alpha notime' }, null]
  })), [id]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);

  // 1. the one rule, at its boundaries
  const ok = (n) => p.evaluate((n) => !!window.__vpNoteUsable8217(n), n);
  assert.equal(await ok({ t: 30, x: 'note' }), true, 'a numeric time is usable');
  assert.equal(await ok({ t: '120', x: 'note' }), true, 'a digits-only string time is usable, like a download row');
  assert.equal(await ok({ x: 'note' }), false, 'a note with no time is not usable');
  assert.equal(await ok({ t: 'yesterday', x: 'note' }), false, 'a word is not a time');
  assert.equal(await ok({ t: NaN, x: 'note' }), false, 'NaN is not a time');
  assert.equal(await ok({ t: 5 }), false, 'a note with no text is not usable');
  assert.equal(await ok(null), false, 'a null row is not usable');
  const floored = await p.evaluate(() => { const n = { t: '120.9', x: 'n' }; const r = window.__vpNoteUsable8217({ t: 120.9, x: 'n' }); return r && r.t; });
  assert.equal(floored, 120, 'the time is stored as a whole second: ' + floored);

  // 2. the find card lists the two usable notes, and shows the string time as 2:00 rather than 0:00
  // The two cards live inside the player's controls panel, which this fixture does not open (it needs a
  // loaded video). The round is about what the cards list, not whether the panel is open, so the panel and
  // the cards are shown directly and every assertion below starts at the list.
  await p.evaluate(() => {
    const c = document.getElementById('controls'); if (c) { c.hidden = false; c.style.display = 'block'; }
    const n = document.getElementById('ctl-notes'); if (n) { n.hidden = false; n.style.display = 'block'; }
    const d = document.getElementById('tnoteFindCard383'); if (d) d.open = true;
  });
  await p.fill('#tnoteFindIn383', 'alpha');
  await p.waitForTimeout(500);
  const findHits = await p.evaluate(() => Array.from(document.querySelectorAll('#tnoteFindOut383 button')).map(b => b.textContent));
  assert.equal(findHits.length, 2, 'the find card lists the two usable notes: ' + JSON.stringify(findHits));
  assert.ok(findHits.some(t => /2:00/.test(t)), 'the string time reads as 2:00: ' + JSON.stringify(findHits));
  assert.ok(!findHits.some(t => /0:00/.test(t)), 'no note without a time is offered at 0:00: ' + JSON.stringify(findHits));

  // 3. the search card counts the same two, in its Timed notes group
  await p.evaluate(() => { const d = document.getElementById('findAllCard388'); if (d) d.open = true; });
  await p.fill('#findAllIn388', 'alpha');
  await p.waitForTimeout(600);
  const allHits = await p.evaluate(() => Array.from(document.querySelectorAll('#findAllOut388 button')).map(b => b.textContent));
  assert.equal(allHits.length, 2, 'the search card lists the two usable notes: ' + JSON.stringify(allHits));
  assert.ok(allHits.some(t => /2:00/.test(t)), 'and the string time reads as 2:00 there too: ' + JSON.stringify(allHits));
  assert.ok(!allHits.some(t => /0:00/.test(t)), 'and no 0:00 jump: ' + JSON.stringify(allHits));

  // 4. the player's own list asks the one rule instead of carrying its own check
  // Round 9881: the app's script left index.html in the extraction (round 9353), so a source-shape assertion that
  // read the page's HTML was reading a file the code is not in - it reported 0 mentions of a rule that is right
  // there in the bundle. Read the scripts the page actually names, and take the one that carries the symbol.
  const appSource = (sym) => p.evaluate(async (s) => {
    const names = [...document.querySelectorAll('script[src]')].map((el) => el.getAttribute('src'));
    for (const n of names) { const t = await (await fetch(n)).text(); if (t.includes(s)) return t; }
    return '';
  }, sym);
  const src = await appSource('__vpNoteUsable8217');
  assert.ok(src.length > 0, 'the timed-note rule is in one of the scripts the page loads');
  const filters = (src.match(/a\.filter\(window\.__vpNoteUsable8217\)/g) || []).length;
  assert.equal(filters, 2, 'the player list and the load-time cleaner both filter with the one rule, got ' + filters);
  assert.ok(!/typeof n\.t === "number" && isFinite\(n\.t\) && typeof n\.x === "string"/.test(src), 'and no longer carries its own idea of a note');
  assert.ok(!/Math\.max\(0, Math\.floor\(Number\(n\.t\) \|\| 0\)\)/.test(src), 'no reader turns a missing time into 0:00 any more');
  assert.deepEqual(errors, []);
  console.log('PASS one rule decides a usable timed note, and the player list, the find card and the search card all use it');
}).catch(e => { console.error(e); process.exitCode = 1; });
