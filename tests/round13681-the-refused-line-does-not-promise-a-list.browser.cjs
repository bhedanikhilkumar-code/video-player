// Round ROUNDNUM (w19), from a measure pass: a library whose store holds rows the validator refuses is told so in the
// library's own line (#libError), and the sentence ends "Kept in the refused rows list." There is no refused rows list
// anywhere in the app - the only reader of vp-library.refused.v1 is the writer that merges it - so the line promises a
// place a person can open and cannot. Measured on main at 320 and 390: "#libError" reads "Left out saved rows it could
// not read: 5. Kept in the refused rows list." with no control in it.
//
// The guard drives a real refused load and asks the sentence two things: it says the rows are still on this device, and
// anything it names as a place can be opened from where it is named.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const bad = []; for (let i = 0; i < 4; i++) bad.push({ nope: i });
    bad.push({ id: 12345, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: bad, favs: [], queue: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(900);

  const read = () => p.evaluate(() => {
    const el = document.getElementById('libError');
    if (!el) return { missing: true };
    const controls = [...el.querySelectorAll('a,button,[role=button]')].map(c => ({ t: (c.textContent || '').trim().slice(0, 60), hidden: !!c.hidden }));
    const r = el.getBoundingClientRect();
    return {
      text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
      controls,
      w: Math.round(r.width), h: Math.round(r.height),
      bad: window.__vpBadRowsLoad9418 || 0
    };
  });

  const m = await read();
  assert1(!m.missing && m.text, 'the library line states the refused rows: ' + JSON.stringify(m));
  assert1(m.bad === 5, 'the load counted the five refused rows: ' + JSON.stringify({ bad: m.bad, text: m.text }));
  assert1(/\b5\b/.test(m.text), 'the line carries the count: ' + JSON.stringify(m.text));
  assert1(/still on this device|kept on this device|are on this device/i.test(m.text),
    'the line says where the rows actually are - still on this device: ' + JSON.stringify(m.text));
  if (/\blist\b/i.test(m.text)) {
    assert1(m.controls.some(c => !c.hidden && /list/i.test(c.t)),
      'the line names a list, so that list has to be openable from the line: ' + JSON.stringify({ text: m.text, controls: m.controls }));
  }
  console.log('PASS the library line says the rows are still on this device and names no place a person cannot open: ' + JSON.stringify(m.text));

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await read();
    assert1(v.h > 0 && v.w > 0 && v.w <= w, 'the line has a real box at ' + w + ' wide: ' + JSON.stringify({ w: v.w, h: v.h }));
    console.log('PASS at ' + w + ': the line is ' + v.w + 'x' + v.h);
  }
  console.log('the refused-rows line tells the truth about where the rows are');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
