// Round 9553 (w2): the first loop point is marked on the bar where it sits.
//
// The bar's band and both handles need the pair, so with only A set the bar showed nothing: the first Set A press had
// no answer on the bar at all, and pressing it again moved the point with nothing to see. A alone is marked now, the
// second press visibly moves the mark, and B still completes the band.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.waitForTimeout(700);

  const state = () => p.evaluate(() => {
    const m = document.getElementById('lpLoopAMark7587');
    const b = document.getElementById('lpLoopBand7587');
    const px = (el) => (el ? Math.round(parseFloat(el.style.left || '0')) : null);
    return {
      mark: m ? (m.hidden ? 'hidden' : px(m)) : 'none',
      band: b ? (b.hidden ? 'hidden' : px(b) + '+' + Math.round(parseFloat(b.style.width || '0'))) : 'none',
      line: (document.getElementById('lpLoopMsg') || {}).textContent
    };
  });
  const setTime = async (t) => { await p.evaluate((v) => { document.getElementById('lpVideo').currentTime = v; }, t); await p.waitForTimeout(300); };
  const press = async (key, code) => { await p.evaluate(([k, c]) => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true })); }, [key, code]); await p.waitForTimeout(500); };

  assert.equal((await state()).mark, 'hidden', 'nothing is marked before A is set');

  await setTime(0.5);
  await press('a', 'KeyA');
  const first = await state();
  assert.notEqual(first.mark, 'hidden', 'setting A marks it on the bar');
  assert.equal(first.band, 'hidden', 'and the band is not drawn yet, because B is not set');
  assert.match(first.line, /A 0:00\.5/, 'the card line names A too: ' + first.line);

  await setTime(1.0);
  await press('a', 'KeyA');
  const second = await state();
  assert.ok(second.mark > first.mark + 5, 'pressing Set A again visibly moves the mark (' + first.mark + ' -> ' + second.mark + ')');
  assert.match(second.line, /A 0:01/, 'and the card line follows it: ' + second.line);

  await setTime(1.6);
  await press('b', 'KeyB');
  const both = await state();
  assert.equal(both.mark, 'hidden', 'the mark gives way to the band once B is set');
  assert.notEqual(both.band, 'hidden', 'and the band is drawn');

  assert.deepEqual(errors, []);
  console.log('PASS the first loop point is marked where it sits');
}).catch((e) => { console.error(e); process.exitCode = 1; });
