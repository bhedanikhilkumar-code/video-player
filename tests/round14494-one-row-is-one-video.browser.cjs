// Guard: a list with one video asks about one video. The clear questions for the queue, favourites and Watch later
// said "1 videos will be removed"; history already said "1 entry". Both arms: one row says 1 video, two rows say
// 2 videos, and a pinned single row names the pinned video.
//
// Round 15429 (w4): this guard read `document.body.innerText` - about 15,000 characters of page - and matched the
// sentence inside it. Measured on the tree before this round: the resting page carries no "Clear the queue?" at all,
// and the sentence a person reads lives in one 41-character paragraph, `#vpAskMessage` inside `#vpAskBg`. A whole-page
// read answers "is this string anywhere on the page", which is not the claim: a What's-new row, a help card or a
// tooltip carrying the same words would satisfy it with no dialog open, and an unrelated "1 videos" elsewhere would
// fail it with the sentence right. It reads the dialog now, and says so when the dialog is absent - which is what the
// empty-list arm needs, and what the control before each press proves.
// Run with: node tests/round14494-one-row-is-one-video.browser.cjs
// GUARD-BUDGET: 420 s
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const boot = async (tag, lib) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1100);
    await p.evaluate((l) => { localStorage.setItem('vp-library.v1', JSON.stringify(l)); }, lib);
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1700);
  };
  // the dialog the app opens for a clear, read where a person reads it: #vpAskMessage inside #vpAskBg
  const dialog = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const msg = document.getElementById('vpAskMessage');
    if (!bg || !msg) return { present: false, visible: false, text: '' };
    const cs = getComputedStyle(bg);
    return {
      present: true,
      visible: cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01,
      text: (msg.innerText || '').replace(/\s+/g, ' ').trim(),
    };
  });
  const ask = async (btnIds) => {
    // nothing is open before the press, so a sentence read afterwards cannot be one the page was already showing
    const before = await dialog();
    const pressed = await p.evaluate((ids) => {
      for (const id of ids) { const b = document.getElementById(id); if (b) { b.click(); return id; } }
      return null;
    }, btnIds);
    await p.waitForTimeout(800);
    return { pressed, before, dlg: await dialog() };
  };
  const said = (r) => JSON.stringify(r.dlg.text);
  const one = (id, title) => [{ id, title, t: 0 }];
  const out = {};

  // 1. one video in the queue
  await boot('p1', { favs: [], queue: one('dQw4w9WgXcQ', 'One'), hist: [], later: [] });
  out.q1 = await ask(['clearQueueBtn']);
  assert.ok(out.q1.pressed, 'the queue clear control is there');
  assert.equal(out.q1.before.present, false, 'no dialog was open before the press, so the sentence below is this press\'s');
  assert.ok(out.q1.dlg.present && out.q1.dlg.visible, 'the press opens a dialog a person can see: ' + JSON.stringify(out.q1.dlg));
  assert.match(out.q1.dlg.text, /^Clear the queue\? 1 video will be removed\.$/, 'one queue row asks about one video: ' + said(out.q1));
  assert.ok(!/1 videos/.test(out.q1.dlg.text), 'and never "1 videos": ' + said(out.q1));

  // 2. two videos in the queue: the plural is untouched
  await boot('p2', { favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One', t: 0 }, { id: 'aaaaaaaaaaa', title: 'Two', t: 0 }], hist: [], later: [] });
  out.q2 = await ask(['clearQueueBtn']);
  assert.equal(out.q2.before.present, false, 'and nothing was open before this press either');
  assert.match(out.q2.dlg.text, /^Clear the queue\? 2 videos will be removed\.$/, 'two queue rows still say two videos: ' + said(out.q2));

  // 3. one pinned video: the sentence names it
  await boot('p3', { favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One', t: 0, pin: true }], hist: [], later: [] });
  out.qp = await ask(['clearQueueBtn']);
  assert.match(out.qp.dlg.text, /^Clear the queue\? 1 video will be removed, including 1 pinned video\.$/, 'one pinned row is named: ' + said(out.qp));

  // 4. one favourite
  await boot('p4', { favs: one('dQw4w9WgXcQ', 'One'), queue: [], hist: [], later: [] });
  out.f1 = await ask(['favClearBtn']);
  assert.ok(out.f1.pressed, 'the favourites clear control is there');
  assert.equal(out.f1.before.present, false, 'nothing was open before this press');
  assert.match(out.f1.dlg.text, /^Clear the favourites\? 1 video will be removed\.$/, 'one favourite asks about one video: ' + said(out.f1));

  // 5. one video in Watch later
  await boot('p5', { favs: [], queue: [], hist: [], later: one('dQw4w9WgXcQ', 'One') });
  out.l1 = await ask(['laterClearBtn']);
  assert.ok(out.l1.pressed, 'the Watch later clear control is there');
  assert.equal(out.l1.before.present, false, 'nothing was open before this press');
  assert.match(out.l1.dlg.text, /^Clear Watch later\? 1 video will be removed\.$/, 'one Watch later row asks about one video: ' + said(out.l1));

  // 6. empty favourites: it answers instead of asking. The answer is in the favourites card, and no dialog opens.
  await boot('p6', { favs: [], queue: [], hist: [], later: [] });
  out.f0 = await ask(['favClearBtn']);
  assert.equal(out.f0.dlg.present, false, 'an empty list asks nothing: ' + JSON.stringify(out.f0.dlg));
  const toast = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(toast, /No favourites yet/, 'and the toast says why: ' + toast.slice(0, 160));

  console.log('ok - a list with one video asks about one video, and a list with two still asks about two');
});
