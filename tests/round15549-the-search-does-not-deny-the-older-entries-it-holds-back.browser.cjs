// Round w27 (lane w27, library search): "Nothing matches" over a note that says three older entries do.
//
// Measured on a8bee11cd (172.0.0) with a history of 400 videos - the list draws the last 20 and says so:
//
//   no search     "History holds the last 20 videos - 380 older entries stay on this device and are not shown."
//   search zebra  "Nothing matches. Try another word."      <- three of those 380 are titled "Zebra old A/B/C"
//                 "3 older entries match this word  Show them"   <- on the same screen, right under it
//   Show them     "Showing 3 of 23 videos · History 3", 23 rows drawn, the three Zebra rows among them
//
// So the count the summary uses is the 20 drawn rows, while the note counts the 380 the list is holding back. The
// screen says both "nothing matches" and "three older entries match this word" at once. Once the held rows are drawn
// the two agree, which is what the guard checks: the sentence may not deny what the note beside it says.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const hist = [];
  for (let i = 0; i < 400; i++) hist.push({ id: vid('h', i), title: 'Hist video ' + i, dur: 600 });
  hist[397].title = 'Zebra old A'; hist[398].title = 'Zebra old B'; hist[399].title = 'Zebra old C';
  const lib = { queue: [], favs: [], later: [], hist, playlists: [] };
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, lib);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const m = document.querySelector('#libSearchMsg');
    const notes = Array.from(document.querySelectorAll('#histList li')).filter((li) => !li.classList.contains('lib-item')).map(txt);
    const held = notes.map((t) => /^(\d+) older entries? match this word/.exec(t)).find(Boolean);
    const rows = Array.from(document.querySelectorAll('#histList li.lib-item')).map((li) => txt(li).slice(0, 24));
    return {
      msg: txt(m),
      heldNote: held ? Number(held[1]) : 0,
      heldText: notes.find((t) => /older entries? match this word/.test(t)) || '',
      showThem: !!document.querySelector('button.hist-held-show'),
      rows: rows.length,
      zebraRows: rows.filter((t) => /^Zebra/.test(t)).length
    };
  });
  const type = async (word) => {
    await p.evaluate((w) => { const b = document.querySelector('#libSearch'); b.value = w; b.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(1700);
    return screen();
  };

  // A: the word matches only rows the list is holding back. The note counts them; the summary may not deny them.
  const a = await type('zebra');
  console.log('A the word: ' + JSON.stringify(a));
  assert.equal(a.heldNote, 3, 'the note counts the three older entries the word matches: ' + JSON.stringify(a.heldText));
  assert.equal(a.showThem, true, 'and offers the chip that draws them');
  const denies = /^Nothing matches/.test(a.msg);
  assert.equal(denies, false, 'the summary may not say nothing matches while the note beside it says '
    + a.heldNote + ' older entries do: ' + JSON.stringify({ msg: a.msg, note: a.heldText }));

  // B: the chip draws them, and then the numbers on the screen agree with the rows.
  await p.evaluate(() => {
    const b = document.querySelector('button.hist-held-show');
    if (b) { b.scrollIntoView({ block: 'center' }); b.click(); }
  });
  await p.waitForTimeout(1700);
  const b = await screen();
  console.log('B after Show them: ' + JSON.stringify(b));
  assert.equal(b.zebraRows, 3, 'the three rows the word matched are drawn: ' + JSON.stringify(b.rows));
  const n = /^Showing (\d+) of (\d+) videos?/.exec(b.msg);
  assert.ok(n, 'the summary counts again: ' + JSON.stringify(b.msg));
  assert.equal(Number(n[1]), b.zebraRows, 'and its first number is the rows the word shows: ' + JSON.stringify({ msg: b.msg, zebra: b.zebraRows }));

  // C: waiting does not change any of it.
  await p.waitForTimeout(2500);
  const c = await screen();
  assert.equal(c.zebraRows, 3, 'two and a half seconds later the rows are still there: ' + JSON.stringify(c));
  assert.equal(/^Nothing matches/.test(c.msg), false, 'and the summary still does not deny them: ' + JSON.stringify(c.msg));
});
