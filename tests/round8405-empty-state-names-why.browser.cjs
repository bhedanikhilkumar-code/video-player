// The palette had one sentence for two different nothings: "No matches." whether nothing in the app
// carried those words or the command existed and Simple mode was hiding it. A person searching for a
// hidden feature read that as their own typo and retyped a name that was right the first time. The
// empty state now names the command Simple mode is hiding and says what to do about it, and the live
// region says the same words rather than "No matches.".
// Round 8405.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const HIDDEN = 'Saved cues for this file';   // a Features row whose control Simple mode hides
  const MISS = 'zzz nothing here';

  const bootWith = async (simple) => {
    await p.evaluate((s) => localStorage.setItem('vp-prefs.v1', JSON.stringify(s ? { lang: 'en', simpleMode: true } : { lang: 'en' })), simple);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('simple-mode')), simple,
      'the page is in the state this case is about (simple mode ' + simple + ')');
    await p.locator('#palBtn').click();
    await p.locator('#vpPalIn').waitFor({ state: 'visible' });
    await p.waitForTimeout(250);
  };
  const closePal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(150); };
  const ask = async (q) => {
    await p.fill('#vpPalIn', q);
    await p.waitForTimeout(400);
    return p.evaluate(() => ({
      rows: [...document.querySelectorAll('#vpPalList .vp-pal-item')].length,
      empty: (document.querySelector('#vpPalList .vp-pal-empty') || {}).textContent || '',
      live: (document.getElementById('vpPalLive') || {}).textContent || '',
    }));
  };

  // 1. With Simple mode off the command is there, so the sentence below has something true to say.
  await bootWith(false);
  const found = await ask(HIDDEN);
  assert.equal(found.rows, 1, 'with simple mode off the command is in the list (' + JSON.stringify(found) + ')');
  await closePal();

  // 2. A real miss still says "No matches." - the new sentence must not swallow the ordinary case.
  await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
  await p.waitForTimeout(200);
  const missOff = await ask(MISS);
  assert.equal(missOff.rows, 0, 'nothing carries those words (' + JSON.stringify(missOff) + ')');
  assert.equal(missOff.empty, 'No matches.', 'and the line still says so (' + missOff.empty + ')');
  assert.equal(missOff.live, 'No matches.', 'the live region says it too (' + missOff.live + ')');
  await closePal();

  // 3. With Simple mode on, the same query names the command and says why it is not listed.
  await bootWith(true);
  const hidden = await ask(HIDDEN);
  assert.equal(hidden.rows, 0, 'simple mode keeps the row off the list (' + JSON.stringify(hidden) + ')');
  assert.notEqual(hidden.empty, 'No matches.', 'and the line no longer reads like a typo (' + hidden.empty + ')');
  assert.ok(hidden.empty.indexOf(HIDDEN) >= 0, 'it names the command that is hidden (' + hidden.empty + ')');
  assert.match(hidden.empty, /Simple mode hides/, 'and says what is hiding it (' + hidden.empty + ')');
  assert.equal(hidden.live, hidden.empty, 'the live region says the same words, not "No matches." (' + hidden.live + ')');

  // 4. A real miss in the same state still says "No matches.".
  const missOn = await ask(MISS);
  assert.equal(missOn.rows, 0, 'nothing carries those words in simple mode (' + JSON.stringify(missOn) + ')');
  assert.equal(missOn.empty, 'No matches.', 'a genuine miss is not dressed up as a hidden command (' + missOn.empty + ')');
  assert.equal(missOn.live, 'No matches.', 'the live region says so too (' + missOn.live + ')');
  await closePal();

  // 5. The promise in the sentence holds: turning Simple mode off brings the command back.
  await bootWith(false);
  const back = await ask(HIDDEN);
  assert.equal(back.rows, 1, 'turning simple mode off brings the command back (' + JSON.stringify(back) + ')');
  assert.equal(back.empty, '', 'and the empty line is gone (' + back.empty + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the empty state names a command simple mode is hiding, and a real miss still says No matches');
}).catch((e) => { console.error(e); process.exitCode = 1; });
