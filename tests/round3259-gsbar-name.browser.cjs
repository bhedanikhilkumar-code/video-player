// The getting-started progress bar had values (min 0, max 8, now N) but no
// accessible name and no text, so a screen reader heard "progress bar, 3 of 8"
// with no idea what was progressing. It now carries the card's name and the
// same "{a} of {b} done" words the visible status line shows.
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const st = await p.evaluate(() => {
    const bar = document.getElementById('gsBar'), msg = document.getElementById('gsMsg');
    return bar ? { label: bar.getAttribute('aria-label'), vt: bar.getAttribute('aria-valuetext'), msg: msg.textContent } : null;
  });
  if (!st) throw new Error('getting-started card not on this page');
  if (st.label !== 'Getting started') throw new Error('progress bar aria-label is ' + JSON.stringify(st.label));
  if (!st.vt || st.vt !== st.msg) throw new Error('progress bar aria-valuetext ' + JSON.stringify(st.vt) + ' does not match the status line ' + JSON.stringify(st.msg));
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS getting-started bar has a name and speaks the status words');
});
