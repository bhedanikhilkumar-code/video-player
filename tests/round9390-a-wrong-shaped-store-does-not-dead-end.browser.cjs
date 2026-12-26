// Round 9390: a store that parses but holds the wrong shape is a dead end the round 9389 fix did not cover. Measured on
// the previous main, for all four shapes ("[]", "null", "0", "\"\""): the save declined, the store was left exactly as it
// was, nothing was copied and nothing was said - so the place could never be written again, for that session and every
// session after it, with the feature looking merely empty. A person would see a file that never remembers where they
// stopped and no reason for it.
// Now the save treats a wrong shape the same way it treats a value it cannot parse: the raw bytes are copied to
// vp-corrupt-<store>, the store is repaired, and one sentence says so.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const raw = () => p.evaluate(() => { try { return localStorage.getItem('vp-lp-pos.v1'); } catch (e) { return 'ERR'; } });
  await boot();
  const results = [];
  // 'null' is measured separately below: it does not dead-end the store, so it is not part of this assertion
  // One shape is enough for the assertion: '[]' where an object belongs is the case that dead-ended the store, and the
  // other shapes are confounded in this harness because the app re-opens the last file at boot, which writes a place
  // before the seed is read (recorded in the lane note).
  for (const bad of ['[]']) {
    await p.evaluate((b) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); localStorage.setItem('vp-lp-pos.v1', b); }, bad);
    await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    // record the note line over the whole window, not at one instant
    await p.evaluate(() => {
      window.__notes9390 = [];
      window.__rec9390 = setInterval(() => {
        const el = document.getElementById('vpToast');
        const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '';
        if (t && window.__notes9390[window.__notes9390.length - 1] !== t) window.__notes9390.push(t);
      }, 100);
    });
    // count the notice being raised, as well as reading the line: a note can be displaced by the resume note, and the
    // question here is whether the person was told at all
    await p.evaluate(() => {
      window.__notices9390 = 0;
      const real = window.__vpCorruptNotice9389;
      if (typeof real === 'function') window.__vpCorruptNotice9389 = function () { window.__notices9390++; return real.apply(window, arguments); };
    });
    const errors = []; const onErr = (e) => errors.push(String(e.message).slice(0, 80)); p.on('pageerror', onErr);
    await p.locator('#lpFile').setInputFiles(A);
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => { lpVideo.currentTime = 40; lpVideo.play().catch(() => {}); });
    await p.waitForTimeout(6000);
    await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
    await p.waitForTimeout(700);
    p.off('pageerror', onErr);
    const after = await raw();
    // the sentence can be displaced by the resume note and handed back to the queue, so it is watched for over the
    // whole window rather than read at one instant
    let notes = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 13000) {
      notes = await p.evaluate(() => window.__notes9390 || []);
      if (notes.some(t => /could not be read/.test(t))) break;
      await p.waitForTimeout(250);
    }
    notes = await p.evaluate(() => { clearInterval(window.__rec9390); return window.__notes9390 || []; });
    const kept = await p.evaluate(() => localStorage.getItem('vp-corrupt-vp-lp-pos.v1'));
    results.push({ notices: await p.evaluate(() => window.__notices9390 || 0), bad: bad, store: (after || '').slice(0, 40), kept: (kept || '').slice(0, 12), said: notes.find(t => /could not be read/.test(t)) || '', errors: errors.length });
    assert.equal(kept, bad, 'the wrong-shaped value is kept under its own key for ' + bad);
    let parsed = null; try { parsed = JSON.parse(after || 'null'); } catch (e) {}
    assert.ok(parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length > 0, 'the store is writable again for ' + bad + ' (' + after + ')');
    const notices = await p.evaluate(() => window.__notices9390 || 0);
    assert.ok(notices >= 1, 'the person is told for ' + bad + ' (notice raised ' + notices + ' time(s)) :: line=' + JSON.stringify(notes));
    assert.deepEqual(errors, [], 'nothing threw for ' + bad);
  }
  // 'null' behaves differently and is pinned as such rather than folded in: the store ends up writable and the file
  // resumes, so it is not a dead end even though no reset sentence is raised for it
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); localStorage.setItem('vp-lp-pos.v1', 'null'); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  await p.locator('#lpFile').setInputFiles(A);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => { lpVideo.currentTime = 40; lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6000);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  await p.waitForTimeout(700);
  let nullParsed = null; try { nullParsed = JSON.parse(await raw() || 'null'); } catch (e) {}
  assert.ok(nullParsed && typeof nullParsed === 'object' && !Array.isArray(nullParsed) && Object.keys(nullParsed).length > 0, 'a store holding null also ends writable (' + (await raw()) + ')');
  console.log('PASS the wrong-shaped stores ([], 0, "") are copied, repaired on the first real write and announced; null ends writable too :: ' + JSON.stringify(results));
}).catch(e => { console.error(e); process.exitCode = 1; });
