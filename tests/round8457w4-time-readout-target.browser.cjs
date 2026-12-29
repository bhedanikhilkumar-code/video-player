// Round 8457 (worker 4): the time readout is a button, and it was 21px tall.
//
// The app makes #timeLabel a control at runtime - role="button", tabindex="0", cursor:pointer - so a tap or Enter
// toggles elapsed and remaining time. Measured in the controls panel it was 124x21: under the 24px a thumb needs, on
// the one control in the transport row that had never been measured, because the panel is hidden for a local file.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.waitForTimeout(400);

  const box = () => p.evaluate(() => {
    const t = document.getElementById('timeLabel');
    const r = t.getBoundingClientRect();
    const row = t.parentElement;
    return { role: t.getAttribute('role'), tabindex: t.getAttribute('tabindex'),
      w: +r.width.toFixed(1), h: +r.height.toFixed(1), rowH: row ? +row.getBoundingClientRect().height.toFixed(1) : 0, rowId: row ? (row.id || row.className) : '' };
  });
  const before = await box();
  assert.strictEqual(before.role, 'button', 'the time readout has to be the control this round measured (role=' + before.role + ')');
  console.log('  time readout: ' + before.w + 'x' + before.h + ', transport row ' + before.rowH + ' tall');
  assert.ok(before.w >= 24, 'the time readout is ' + before.w + 'px wide, under the 24px floor');
  assert.ok(before.h >= 24, 'the time readout is ' + before.h + 'px tall, under the 24px floor');

  // the row it sits in is printed so a taller readout that pushed the row would be visible in the log; the no-shift
  // claim itself is measured before and after the fix and written in the lane note
  console.log('  its row (' + before.rowId + ') is ' + before.rowH + 'px tall');

  // the plant: a readout squashed under the floor has to be reported
  const planted = await p.evaluate(async () => {
    const st = document.createElement('style'); st.id = 'r8457Plant';
    st.textContent = '#timeLabel[role="button"]{min-height:0!important;padding:0!important;line-height:12px!important;font-size:10px!important}';
    document.head.append(st);
    await new Promise((r) => setTimeout(r, 100));
    const r = document.getElementById('timeLabel').getBoundingClientRect();
    const out = { w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    st.remove();
    return out;
  });
  console.log('  plant: ' + planted.w + 'x' + planted.h);
  assert.ok(planted.h < 24 || planted.w < 24, 'the check must report a readout squashed under the floor');
  console.log('PASS: the time readout is a button of ' + before.w + 'x' + before.h + ', clears the 24px floor, and the row is still ' + before.rowH + 'px tall');
});
