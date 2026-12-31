// Round 16702 (lane w27): "Hide the mouse pointer over the video while it plays" hides it over a local file too.
//
// The rule that hides the pointer and the idle timer that arms it were both scoped to #frameBox, the YouTube frame
// box. A local file plays in #lpViewWrap, outside that box, so with the setting on and a local video playing the
// pointer stayed visible over the picture for as long as it sat still. Measured on the base: the file played and no
// element ever carried vp-hidecur286, and the picture kept cursor: auto. The same class now covers #lpViewWrap, and
// the timer arms from a pointer move anywhere in the page - a move over the YouTube iframe never reaches the frame
// box, because the iframe keeps its own pointer events.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const CLIP = 'tests/round9218-thirty-seconds.mp4';
  const hidden = () => p.evaluate(() => [...document.querySelectorAll('.vp-hidecur286')].map((n) => n.id || n.className));
  const cursorOf = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el ? getComputedStyle(el).cursor : null; }, sel);
  const seed = async (extra) => {
    await p.evaluate((ex) => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, ex)));
    }, extra || {});
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
  };
  const play = async () => {
    await p.locator('#lpFile').setInputFiles(CLIP);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && !v.hidden; }, null, { timeout: 20000 });
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.paused && v.currentTime > 0; }, null, { timeout: 20000 });
  };
  const moveOverVideo = async () => {
    // The page is long: scroll the picture into view, then take a point that is really inside the viewport, because a
    // mouse move to a coordinate outside it reaches nothing (measured: y=25712, no pointermove on the page at all).
    await p.locator('#lpViewWrap').scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    let box = await p.locator('#lpViewWrap').boundingBox();
    if (!box || box.y + box.height < 20 || box.y > (p.viewportSize() || { height: 720 }).height - 20) {
      await p.evaluate(() => { const w = document.getElementById('lpViewWrap'); const r = w.getBoundingClientRect(); window.scrollTo(0, Math.max(0, window.scrollY + r.top - 120)); });
      await p.waitForTimeout(600);
      box = await p.locator('#lpViewWrap').boundingBox();
    }
    const vp = p.viewportSize() || { width: 1280, height: 720 };
    const x = Math.max(5, Math.min(vp.width - 5, box.x + box.width / 2));
    const y = Math.max(5, Math.min(vp.height - 5, box.y + Math.min(box.height / 2, 120)));
    await p.mouse.move(x, y);
    await p.waitForTimeout(150);
    await p.mouse.move(x + 12, Math.min(vp.height - 5, y + 12));
    return { x, y };
  };

  // A. the setting on (its default), a local file playing: the pointer hides over the picture once it sits still
  await seed({});
  await play();
  await moveOverVideo();
  let hid = false;
  try {
    await p.waitForFunction(() => { const w = document.getElementById('lpViewWrap'); return !!(w && w.classList.contains('vp-hidecur286')); }, null, { timeout: 7000 });
    hid = true;
  } catch (e) { hid = false; }
  assert.ok(hid, 'A: with the setting on and a local file playing, the pointer hides over the picture (carrying: ' + JSON.stringify(await hidden()) + ')');
  assert.equal(await cursorOf('#lpVideo'), 'none', 'A: and the picture itself shows no pointer');

  // B. a pointer move brings it back
  await p.mouse.move(40, 40);
  await p.waitForFunction(() => { const w = document.getElementById('lpViewWrap'); return !!(w && !w.classList.contains('vp-hidecur286')); }, null, { timeout: 4000 });
  assert.equal(await cursorOf('#lpVideo'), 'auto', 'B: a pointer move brings the pointer back');

  // C. setting off: it never hides
  await seed({ hideCur286: false });
  await play();
  await moveOverVideo();
  await p.waitForTimeout(4500);
  assert.deepEqual(await hidden(), [], 'C: with the setting off the pointer is never hidden');
  assert.equal(await cursorOf('#lpVideo'), 'auto', 'C: and the picture keeps its pointer');

  console.log('PASS the pointer hides over a local file too, while it plays');
});
