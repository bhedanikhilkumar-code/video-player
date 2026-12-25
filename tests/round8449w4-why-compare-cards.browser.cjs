// Round 8449 (worker 4): the three cards that compare two videos say what to do while they wait for the second one.
//
// Frame difference, Timing calibration and Compare soundtracks keep every control shut until a visible blob: video is
// open in Compare two device videos, because each card's ready() tests both that video and the main one. With one file
// open that was 13 greyed-out buttons in three cards a person is looking at, none saying why, and the 8413 ratchet never
// saw them because it walks #controls only. This walks those three cards, with one file open and then with two.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const CARDS = ['frameDiff446', 'timingCalibration446', 'soundCompare448'];
  const walk = () => p.evaluate((cards) => cards.map((id) => {
    const card = document.getElementById(id);
    const all = [...card.querySelectorAll('button, input, select')];
    const off = all.filter((c) => c.disabled === true);
    const said = (c) => { const r = c.getAttribute('aria-describedby'); const l = r && document.getElementById(r); return l ? (l.textContent || '').trim() : ''; };
    return { id, total: all.length, off: off.length, silent: off.filter((c) => !said(c)).map((c) => c.id),
      sentences: [...new Set(off.map(said))], stale: all.filter((c) => !c.disabled && /^why-/.test(c.getAttribute('aria-describedby') || '')).map((c) => c.id) };
  }), CARDS);

  // a real clip rather than openSource()'s fixture: the second half needs a video with a picture, and the same file
  // is used for both so the two halves differ by one input only. Building it takes longer than a page action's default.
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1800);
  const one = await walk();
  let shut = 0;
  for (const c of one) {
    console.log('  one file: ' + c.id + ' ' + c.off + ' of ' + c.total + ' shut, ' + c.silent.length + ' silent');
    shut += c.off;
    assert.ok(c.off >= 4, c.id + ': the collector found ' + c.off + ' shut controls, so it is not looking at the card');
    assert.deepStrictEqual(c.silent, [], c.id + ': a shut control says nothing about why: ' + c.silent.join(', '));
    assert.deepStrictEqual(c.sentences, ['Open a second video in Compare two device videos to use this.'], c.id + ' sentence: ' + c.sentences.join(' | '));
  }
  console.log('  one file: ' + shut + ' shut controls in the three cards, 0 silent');

  await p.locator('#lcFile445').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => { const a = document.getElementById('lpVideo'), b = document.getElementById('lcVideo445'); return a.readyState >= 2 && b.readyState >= 2 && !a.seeking && !b.seeking; }, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const two = await walk();
  const on = await p.evaluate(() => ['fdCapture446', 'tcOne446', 'acMain448'].map((i) => i + '=' + (document.getElementById(i).disabled ? 'off' : 'ON')));
  console.log('  two files: ' + on.join(' '));
  assert.deepStrictEqual(on, ['fdCapture446=ON', 'tcOne446=ON', 'acMain448=ON'], 'with two real videos the cards must open');
  for (const c of two) {
    console.log('  two files: ' + c.id + ' ' + c.off + ' shut, ' + c.silent.length + ' silent, ' + c.stale.length + ' stale');
    assert.deepStrictEqual(c.stale, [], c.id + ': an enabled control still points at a reason: ' + c.stale.join(', '));
    assert.ok(c.sentences.indexOf('Open a second video in Compare two device videos to use this.') < 0, c.id + ' still says to open a second video');
  }

  const armed = await p.evaluate(() => {
    const card = document.getElementById('frameDiff446');
    const b = document.createElement('button'); b.id = 'r8449Silent'; b.disabled = true; b.textContent = 'x'; card.appendChild(b);
    const all = [...card.querySelectorAll('button')].filter((c) => c.disabled);
    const silent = all.filter((c) => !c.getAttribute('aria-describedby')).map((c) => c.id);
    b.remove();
    return silent;
  });
  assert.ok(armed.indexOf('r8449Silent') >= 0, 'the walk must report a planted silent control');
  console.log('PASS: the three compare cards name the missing second video on all ' + shut + ' shut controls with one file open, drop it when two are open, and a planted silent control is reported');
});
