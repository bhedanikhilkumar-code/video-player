// Round 13253 (worker 8): the local file panel said the same thing twice, one sentence above the other - the short one first,
// which taught less than the long one under it. They are one sentence now, and it has to keep every fact a person cannot
// guess: the files stay on the device, picking again after a reload needs Play plus allowing access once, and which browsers
// do it. The guard asserts the FACTS, not the wording, so a future copy edit does not fail it for the wrong reason.
// Asserted: with nothing picked the sentence is visible and carries all four facts; with one file it is the same sentence,
// still visible; the duplicate element is gone; and no second visible element in the panel repeats the "stay on your device"
// claim. The height is printed so a sentence that grew past the panel shows up in the log rather than in a picture.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 360, height: 640 });
  await boot();
  const read = async (label) => {
    for (let i = 0; i < 4; i++) await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const hint = document.getElementById('lpQueueHint');
      const b = hint ? hint.getBoundingClientRect() : null;
      const cs = hint ? getComputedStyle(hint) : null;
      const visible = hint && typeof hint.checkVisibility === 'function'
        ? hint.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null;
      // The duplicate is gone when neither its element nor its words are in the page. Other panels may say their own
      // "stays on your device" sentence about their own feature; that is not this one.
      const oldWords = /Remembered files stay on your device/i.test(document.body.textContent || '');
      return { rows: document.getElementById('lpQueue').children.length,
        text: hint ? (hint.textContent || '').trim() : null, visible,
        box: b ? { w: Math.round(b.width), h: Math.round(b.height) } : null,
        line: cs ? cs.lineHeight : null, remHint: !!document.getElementById('lpRemHint'), oldWords };
    });
    console.log(label + ' ' + JSON.stringify(m));
    return m;
  };
  const facts = (t) => ({
    device: /device/i.test(t), reload: /reload/i.test(t), play: /play/i.test(t),
    access: /access/i.test(t), chrome: /chrome/i.test(t), edge: /\bedge\b/i.test(t), safari: /safari/i.test(t)
  });
  await p.evaluate(() => document.getElementById('lpPickRow').scrollIntoView({ block: 'center' }));
  const a = await read('A nothing-picked');
  assert.equal(a.rows, 0, 'the queue is not empty, so this is not the empty state - ' + a.rows);
  assert.ok(a.visible, 'the sentence is not visible before anything is picked - checkVisibility ' + a.visible);
  const fa = facts(a.text || '');
  assert.ok(fa.device && fa.reload && fa.play && fa.access && fa.chrome && fa.edge && fa.safari,
    'the sentence dropped a fact a person cannot guess - ' + JSON.stringify(fa) + ' in ' + a.text);
  assert.ok(!a.remHint, 'the duplicate hint element is still in the page');
  assert.ok(!a.oldWords, 'the old duplicate sentence is still somewhere in the page');
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(() => document.getElementById('lpPickRow').scrollIntoView({ block: 'center' }));
  const b = await read('B one-file');
  assert.equal(b.rows, 1, 'the file did not reach the queue - ' + b.rows);
  assert.ok(b.visible, 'the sentence disappeared once a file was picked - checkVisibility ' + b.visible);
  assert.equal(b.text, a.text, 'the sentence changed between the two states - ' + b.text);
  const fb = facts(b.text || '');
  assert.ok(fb.device && fb.reload && fb.play && fb.access && fb.chrome && fb.edge && fb.safari,
    'the sentence lost a fact in the one-file state - ' + JSON.stringify(fb));
  await p.screenshot({ path: '/downloads/lp-one-sentence.png' });
  console.log('ok the local file panel says it once, with the device, the reload step, the access step and the browser limits');
});
