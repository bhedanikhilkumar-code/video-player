// Round 13894 (w6): three settings promise an effect on "the frame" and only ever run on the YouTube frame.
// Measured on the base: with reveal, settle and fin all on and a 30 s clip opened as a saved link, played and then
// paused, there is no .vpReveal element, no .vpFin, frameBox stays class "frame" and no settle node exists anywhere.
// The code comments in this bundle have always said "works on YouTube videos on the main player"; the labels a
// person reads did not. This guard pins both halves: the effects stay YouTube-only, and each label says so.
const assert = require('node:assert/strict');
const path = require('node:path');
const fakeMedia = require('./fake-media-url.cjs');

const URL_ = 'https://media.example.test/clip.mp4';
const MEASURED = 'no .vpReveal, .vpFin or settle node exists for a local file or a saved link';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await fakeMedia.serve(p, URL_, path.resolve(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.evaluate((u) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.reveal = true; prefs.settle = true; prefs.fin = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{url: u, name: 'clip'}]));
  }, URL_);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});

  // 1a. the mechanisms exist at all: without this the absence assertions below would pass on a build that had
  // thrown the effects away, which is not the claim - the claim is that they exist and run only on the YouTube frame
  const have = await p.evaluate(() => ({reveal: typeof window.__vpReveal, fin: typeof window.__vpFin}));
  assert.equal(have.reveal, 'function', 'the reveal effect still exists to be promised: ' + JSON.stringify(have));
  assert.equal(have.fin, 'function', 'the finish burst still exists to be promised: ' + JSON.stringify(have));

  // 1. the measured fact: a file from this device and a saved link get none of the three effects
  await p.evaluate((u) => { window.__lpShowUrl303(u); }, URL_);
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.duration > 0;
  }, null, {timeout: 20000});
  await p.waitForTimeout(900);
  const onLoad = await p.evaluate(() => ({
    reveal: !!document.querySelector('.vpReveal'),
    fin: !!document.querySelector('.vpFin'),
    frame: (document.getElementById('frameBox') || {}).className || '',
    settle: document.querySelectorAll('[class*="ettle"]').length,
  }));
  assert.equal(onLoad.reveal, false, 'the reveal does not run for a local file: ' + MEASURED);
  assert.equal(onLoad.fin, false, 'the finish burst does not run for a local file: ' + MEASURED);
  assert.equal(onLoad.settle, 0, 'no settle node for a local file: ' + MEASURED);
  assert.ok(!/settle/i.test(onLoad.frame), 'the frame does not settle for a local file: ' + MEASURED);

  const called = await p.evaluate(() => {
    const before = document.querySelectorAll('.vpReveal, .vpFin, [class*="ettle"]').length;
    try { window.__vpReveal && window.__vpReveal(); } catch (e) {}
    try { window.__vpFin && window.__vpFin(); } catch (e) {}
    return {before, after: document.querySelectorAll('.vpReveal, .vpFin, [class*="ettle"]').length};
  });
  assert.equal(called.after, called.before, 'calling the effects on a local file draws nothing: ' + MEASURED);

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(1400);
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(900);
  const paused = await p.evaluate(() => ({
    reveal: !!document.querySelector('.vpReveal'),
    frame: (document.getElementById('frameBox') || {}).className || '',
    settle: document.querySelectorAll('[class*="ettle"]').length,
  }));
  assert.equal(paused.reveal, false, 'the reveal does not run for a local file: ' + MEASURED);
  assert.equal(paused.settle, 0, 'no settle node for a local file: ' + MEASURED);
  assert.ok(!/settle/i.test(paused.frame), 'the frame does not settle for a local file: ' + MEASURED);

  // 2. the labels: each one says which frame it works on, because only that frame gets the effect
  const labels = await p.evaluate(() => ({
    reveal: (document.getElementById('revealT') || {}).textContent || '',
    fin: (document.getElementById('finT') || {}).textContent || '',
    settle: (document.getElementById('settleT') || {}).textContent || '',
  }));
  for (const [key, text] of Object.entries(labels)) {
    assert.ok(/YouTube/.test(text), 'the ' + key + ' label names the frame it works on - ' + MEASURED + ' - got ' + JSON.stringify(text));
  }
  assert.match(labels.reveal, /YouTube frame/i, 'the reveal label names the YouTube frame, got ' + JSON.stringify(labels.reveal));
  assert.match(labels.fin, /YouTube frame/i, 'the finish label names the YouTube frame, got ' + JSON.stringify(labels.fin));
  assert.match(labels.settle, /YouTube frame/i, 'the settle label names the YouTube frame, got ' + JSON.stringify(labels.settle));

  // 3. the translations say the same thing: switch the page language and read the rendered label, the way a person
  // reading Hindi or Gujarati would - the English text is only half the promise
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, {timeout: 30000});
    await p.waitForTimeout(500);
  };
  const labelText = async () => p.evaluate(() => ({
    reveal: (document.getElementById('revealT') || {}).textContent || '',
    fin: (document.getElementById('finT') || {}).textContent || '',
    settle: (document.getElementById('settleT') || {}).textContent || '',
  }));
  for (const [lang, frameWord] of [['hi', '\u092b\u093c\u094d\u0930\u0947\u092e'], ['gu', '\u0aab\u0acd\u0ab0\u0ac7\u0aae']]) {
    await setLang(lang);
    const t = await labelText();
    for (const [key, text] of Object.entries(t)) {
      assert.ok(/YouTube/.test(text), lang + ': the ' + key + ' label names YouTube in that language - ' + MEASURED + ' - got ' + JSON.stringify(text));
      assert.ok(text.includes(frameWord), lang + ': the ' + key + ' label names the frame in that language, got ' + JSON.stringify(text));
    }
  }

  assert.equal(errors.length, 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
}).catch((e) => { console.error('GUARD FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
