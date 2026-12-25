// Round 13677 (w17): five labels in two cards follow the app's own larger-text setting.
//
// Measured on the tip at f4fc11fa, one pass, base then html.big-text: the playlist card's .pl-name stayed 15 px, .pl-count
// 13 px and .pl-len 12.5 px, and the queue head's .uq3-lab stayed 11 px and .uq3-t 12 px, while the labels beside them
// grew - span.lib-t-head 14 -> 16, .lib-head h3 13 -> 16, .lib-empty 13 -> 17, #seekLab/#timeLabel/#volLabel 14 -> 16.
// A card whose labels ignore the setting is invisible to everyone except the person who turned it on.
const assert = require('node:assert/strict');
const H = '\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e1\u05e8\u05d8 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df';
const VID = 'M7lc1UVf-VE';
const LABELS = [
  ['playlist name', '.pl-name'],
  ['playlist count', '.pl-count'],
  ['playlist length', '.pl-len'],
  ['queue head label', '.uq3-lab'],
  ['queue head item title', '.uq3-t'],
];
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(({ H }) => {
    try {
      const now = Date.now();
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', '{}');
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'dQw4w9WgXcQ', title: H, ts: now - 60000, t: 30, dur: 200, done: true }],
        queue: [{ id: '9bZkp7q19f0', title: H }],
      }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: H, items: [{ id: 'dQw4w9WgXcQ', title: H }] }]));
    } catch (e) {}
  }, { H });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 }).catch((e) => { throw new Error('round13677-five-labels-in-two-cards-follow-the-larger-text-setting: the page never opened a frame for that video within its timeout - the state this guard measures below is inside that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(2500);
  const problems = [];
  for (const W of [390, 320]) {
    await p.setViewportSize({ width: W, height: 720 });
    await p.waitForTimeout(350);
    const measure = () => p.evaluate((LABELS) => LABELS.map(([name, sel]) => {
      const el = document.querySelector(sel);
      if (!el) return { name, sel, missing: true };
      return { name, sel, font: parseFloat(getComputedStyle(el).fontSize) };
    }), LABELS);
    await p.evaluate(() => document.documentElement.classList.remove('big-text'));
    await p.waitForTimeout(300);
    const base = await measure();
    await p.evaluate(() => document.documentElement.classList.add('big-text'));
    await p.waitForTimeout(400);
    const big = await measure();
    base.forEach((r, i) => {
      const g = big[i];
      const tag = W + ' px, ' + r.name;
      if (r.missing || g.missing) { problems.push(tag + ': not painted, so not measured'); return; }
      const grew = g.font - r.font;
      if (grew < 2) problems.push(tag + ': the larger-text setting left it at ' + r.font + ' -> ' + g.font + ' px, under the 2 px step its neighbours take');
      console.log(tag + ': ' + r.font + ' -> ' + g.font + ' px (' + (grew >= 2 ? '+' : '') + grew.toFixed(1) + ')');
    });
  }
  await p.evaluate(() => document.documentElement.classList.remove('big-text'));
  await p.setViewportSize({ width: 390, height: 720 });
  if (problems.length) { console.error('FAIL - a card label ignores the app\'s larger-text setting:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS all five labels in the playlist card and the queue head grow with the app\'s larger-text setting at 390 and 320 px, each by at least the 2 px step their neighbours take.');
});
