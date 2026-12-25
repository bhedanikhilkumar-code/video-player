// Round 9443: Clear history and Clear today both drop vp-resume.v1 when it points at a row they take. The single row's Remove
// did not, so removing the video you were half way through from history left the resume box still offering it, and the row you
// deleted came back through that box.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const resume = () => p.evaluate(() => { try { return localStorage.getItem('vp-resume.v1'); } catch (e) { return 'ERR'; } });
  const histIds = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((h) => h.id));
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'aaaaaaaaaaa', title: 'Half watched', ts: Date.now() - 60000 }, { id: 'bbbbbbbbbbb', title: 'Other', ts: Date.now() - 120000 }],
      favs: [], queue: [], later: [], qcur: null
    }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaaa', t: 120, d: 600 }));
  });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  const clickRemove = (title) => p.evaluate((t) => {
    const rows = Array.from(document.querySelectorAll('#histList li'));
    for (const li of rows) {
      if (li.textContent.indexOf(t) === -1) continue;
      const b = Array.from(li.querySelectorAll('button')).find((x) => /Remove/.test(x.textContent));
      if (b) { b.click(); return true; }
    }
    return false;
  }, title);
  await boot();
  await seed();
  await boot2();
  assert.equal(await resume(), JSON.stringify({ id: 'aaaaaaaaaaa', t: 120, d: 600 }), 'the resume point is there to start with');
  assert.equal(await clickRemove('Half watched'), true, 'the row was found and its Remove pressed');
  await p.waitForTimeout(400);
  assert.deepEqual(await histIds(), ['bbbbbbbbbbb'], 'the row is gone from history');
  assert.equal(await resume(), null, 'and its resume point went with it: ' + JSON.stringify(await resume()));
  // the undo puts both back
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(600);
  assert.equal((await histIds()).length, 2, 'the undo restores the row');
  assert.equal(await resume(), JSON.stringify({ id: 'aaaaaaaaaaa', t: 120, d: 600 }), 'and its resume point: ' + JSON.stringify(await resume()));
  // removing a row the resume point does not belong to leaves the resume point alone
  await seed();
  await boot2();
  assert.equal(await clickRemove('Other'), true, 'the other row was found');
  await p.waitForTimeout(400);
  assert.equal(await resume(), JSON.stringify({ id: 'aaaaaaaaaaa', t: 120, d: 600 }), 'the resume point for another video is untouched: ' + JSON.stringify(await resume()));
  console.log('PASS removing a history row takes its resume point');
}).catch(e => { console.error(e); process.exitCode = 1; });
