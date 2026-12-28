// Round 13960 (w6): two more settings promise an effect on "the video" or "under the frame" and only ever run on
// the YouTube frame. Measured on the base with a local clip playing and both settings on: window.__vpReact() can be
// called and no burst node appears, and no .vpRefl element exists at all. The trio reveal/settle/fin already say
// "the YouTube frame"; these two still did not.
const assert = require('node:assert/strict');
const path = require('node:path');
const fakeMedia = require('./fake-media-url.cjs');

const URL_ = 'https://media.example.test/clip.mp4';
const MEASURED = 'no react burst and no reflection element appear for a local file or a saved link';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await fakeMedia.serve(p, URL_, path.resolve(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.evaluate((u) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.react = true; prefs.refl = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{url: u, name: 'clip'}]));
  }, URL_);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});

  // the labels: each says which frame it works on
  const labels = await p.evaluate(() => ({
    react: (document.getElementById('reactT') || {}).textContent || '',
    refl: (document.getElementById('reflT') || {}).textContent || '',
  }));
  for (const [key, text] of Object.entries(labels)) {
    assert.match(text, /YouTube frame/i, 'the ' + key + ' label names the YouTube frame - ' + MEASURED + ' - got ' + JSON.stringify(text));
  }

  await p.evaluate((u) => { window.__lpShowUrl303(u); }, URL_);
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.duration > 0;
  }, null, {timeout: 20000});
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(1200);

  // the mechanisms exist at all: without this the two absence assertions below would pass on a build that had thrown
  // the effects away, which is not the claim - the claim is that they exist and run only on the YouTube frame
  const have = await p.evaluate(() => ({react: typeof window.__vpReact, refl: typeof window.__vpRefl}));
  assert.equal(have.react, 'function', 'the react burst still exists to be promised: ' + JSON.stringify(have));
  assert.equal(have.refl, 'function', 'the reflection still exists to be promised: ' + JSON.stringify(have));

  // the measured fact, both halves
  const react = await p.evaluate(() => {
    const before = document.querySelectorAll('.vpReact, [class*="vpReact"]').length;
    if (typeof window.__vpReact === 'function') { try { window.__vpReact(); } catch (e) {} }
    return {before, after: document.querySelectorAll('.vpReact, [class*="vpReact"]').length};
  });
  assert.equal(react.after, react.before, 'the react burst does not fire for a local file: ' + MEASURED);
  const refl = await p.evaluate(() => document.querySelectorAll('.vpRefl, [class*="vpRefl"]').length);
  assert.equal(refl, 0, 'no reflection element for a local file: ' + MEASURED);

  // and the translations say the same thing, read from the rendered page in each language
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, {timeout: 30000});
    await p.waitForTimeout(400);
  };
  for (const lang of ['hi', 'gu']) {
    await setLang(lang);
    const t = await p.evaluate(() => ({
      react: (document.getElementById('reactT') || {}).textContent || '',
      refl: (document.getElementById('reflT') || {}).textContent || '',
    }));
    for (const [key, text] of Object.entries(t)) {
      assert.ok(/YouTube/.test(text), lang + ': the ' + key + ' label names YouTube in that language, got ' + JSON.stringify(text));
    }
  }

  assert.equal(errors.length, 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
}).catch((e) => { console.error('GUARD FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
