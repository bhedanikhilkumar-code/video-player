// GUARD-BUDGET: 150 s - it boots once with three rows in the queue, reads one button's name and then one control it makes.
// Run: node tests/round17473-the-name-is-not-built-from-words-nobody-sees.browser.cjs
// Round 17473 (w16): index.html builds a button's accessible name from its visible words when the name does not already
// carry them. That pass skipped aria-hidden subtrees but not the app's own .sr-only ones, and .sr-only is 1px by 1px with
// clip-path inset(50%) - words for a reader, never on the screen. Measured on the tip with three rows in the queue: #qProg
// holds "0 / 3" in #qProgTxt and "0 / 3" again in the sr-only #qProgSr, so the pass took "0 / 3 0 / 3" for the visible
// words and put them in front of the app's own name: a reader heard the count three times. The screen shows it once.
//
// Two halves, because a fix that just stops doing anything would pass the first and break the pass's own job: a control
// whose face really does say something still gets those words in its name, even when it also carries an sr-only tail.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');

// This guard reads attribute values and never touches the pointer, so the fine pass is the whole property.
process.env.VP_TEST_POINTER = 'fine';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    const ids = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'];
    const q = ids.map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
  });
  await boot();

  const readProg = () => p.evaluate(() => {
    const el = document.getElementById('qProg');
    if (!el) return { missing: true };
    const label = el.getAttribute('aria-label') || '';
    const counts = label.match(/\d+\s*\/\s*\d+/g) || [];
    return { label, counts: counts.length, visible: (el.textContent || '').replace(/\s+/g, ' ').trim(), hidden: el.hidden };
  });

  let prog = await readProg();
  for (let i = 0; i < 16 && (prog.missing || prog.hidden || !prog.label); i++) {
    await p.waitForTimeout(500);
    prog = await readProg();
  }
  assert.ok(!prog.missing && prog.label, 'the progress bar carries a name at all: ' + JSON.stringify(prog));
  console.log('ok: the bar\'s name is ' + JSON.stringify(prog.label));
  assert.equal(prog.counts, 1, 'the count is in the name once, not once per span that holds it: ' + JSON.stringify(prog));
  assert.ok(!/^\s*\d+\s*\/\s*\d+/.test(prog.label), 'and the name does not start with a copy of the count: ' + JSON.stringify(prog));

  // the pass's own job: a control whose face says something still gets those words, and an sr-only tail adds nothing
  const made = await p.evaluate(async () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'srnameProbe17473';
    b.setAttribute('aria-label', 'Starts it now');
    b.appendChild(document.createTextNode('Play'));
    const tail = document.createElement('span');
    tail.className = 'sr-only';
    tail.textContent = 'opens the player below';
    b.appendChild(tail);
    document.body.appendChild(b);
    await new Promise((r) => setTimeout(r, 900));
    return { label: b.getAttribute('aria-label') || '', text: (b.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  console.log('ok: the control it was shown is ' + JSON.stringify(made));
  assert.match(made.label, /^Play\b/, 'the words on the control\'s face are still in its name: ' + JSON.stringify(made));
  assert.match(made.label, /Starts it now/, 'and the name the app gave it is still there: ' + JSON.stringify(made));
  assert.ok(made.label.indexOf('opens the player below') < 0, 'and the words nobody can see are not: ' + JSON.stringify(made));

  console.log('PASS round17473: the name is built from the words on the screen, once');
});
