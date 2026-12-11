/* Round 6125 (w2): every key the shortcut sheet prints has to reach the handler that runs. A row
   that names a key nothing binds any more reads perfectly in review and does nothing when the
   reader presses it - the same class as a row whose words drifted, and only the person pressing it
   finds out. The app already answers a bound key by lighting the cap of every row that names it
   (vpKeyEcho183 with the round 6056 list form), so the check is end to end: press the key a row
   prints and require that row to answer.

   Three kinds of row are exempt, each asserted below so a new one cannot slip in unnoticed:
   - modifier rows (Ctrl+V, Shift + Left / Right, Alt+Z) need the modifier held, and the plain-key
     path is what this guards;
   - sc7616 says in its own words that it "has no key of its own" - it is a button, not a key;
   - a row may print a shifted variant of the same key (sc55 prints "= / _" beside "+ / -"), and
     the app answers those by lighting the row's first cap, which counts as the row answering. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=6125');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 1; });

  const rows = await p.evaluate(() => [...document.querySelectorAll('#scBox li')].map((li) => ({
    id: li.id, text: li.textContent, caps: [...li.querySelectorAll('b')].map((b) => b.textContent.trim()),
  })));
  assert.ok(rows.length > 40, 'the sheet should list the shortcuts');
  const MOD = /^(Ctrl|Alt|Shift)\s*\+/i;
  const modRows = rows.filter((r) => r.id && r.caps.some((t) => MOD.test(t))).map((r) => r.id);
  assert.deepEqual(modRows.sort(), ['sc13', 'sc28', 'sc57'], 'modifier rows changed - extend this test to press them');
  const NOKEY = rows.filter((r) => r.id && /has no key of its own/i.test(r.text)).map((r) => r.id);
  assert.deepEqual(NOKEY, ['sc7616'], 'a row that claims to have no key changed');

  const NAMED = { Space: 'Space', Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown', 'Page Up': 'PageUp', 'Page Down': 'PageDown', Home: 'Home', End: 'End', Insert: 'Insert' };
  const failures = [];
  let pressed = 0;
  for (const row of rows) {
    if (!row.id || modRows.includes(row.id) || NOKEY.includes(row.id)) continue;
    const keys = row.caps.flatMap((c) => c.split('/').map((x) => x.trim())).filter(Boolean); // a cap can print two keys: "Left / Right"
    for (const tok of keys) {
      const key = tok === '0 - 9' ? '5' : (NAMED[tok] || tok);
      await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
      try { await p.keyboard.press(key); } catch (e) { failures.push([row.id, tok, 'unpressable']); continue; }
      pressed++;
      const lit = await p.waitForFunction((rid) => !!document.querySelector('#scBox #' + rid + ' b.key-echo'), row.id, { timeout: 1200 }).then(() => true).catch(() => false);
      if (!lit) failures.push([row.id, tok, 'the row never answered']);
      await p.waitForTimeout(760); // the echo clears itself after 700ms; start the next key clean
    }
  }
  if (failures.length) {
    console.error('FAIL: ' + failures.length + ' printed keys never reached the handler:');
    failures.forEach((f) => console.error(' - row ' + f[0] + ' key ' + JSON.stringify(f[1]) + ': ' + f[2]));
    throw new Error('printed keys that do not reach the handler');
  }
  console.log('Round 6125 sheet keys: ' + pressed + ' printed keys pressed, every row answered its own');
});
