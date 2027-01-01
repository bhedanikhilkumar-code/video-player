// The circuit library search listed what matched but left the matched run plain in the preset
// name, the video title and the step names. It is marked now, inline, chip size unchanged.
// Round 5588.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-circuit-presets421.v1', JSON.stringify([
      { key: 'guitar', video: 'dQw4w9WgXcQ', name: 'Guitar warmup', steps: [{ name: 'Chorus', a: 20, b: 30, passes: 3 }] },
      { key: 'dance', video: '9bZkp7q19f0', name: 'Dance routine', steps: [{ name: 'Footwork', a: 12, b: 20, passes: 2 }] }]));
    document.dispatchEvent(new Event('vp-circuit-presets421-change'));
    document.getElementById('circuitLibrary422').open = true;
  });
  await p.waitForTimeout(400);
  const st = () => p.evaluate(() => {
    const arts = [...document.querySelectorAll('#clResults422 article')];
    return { n: arts.length, h: arts.map(a => Math.round(a.getBoundingClientRect().height)),
      marks: arts.map(a => [...a.querySelectorAll('.lshl5558')].map(m => m.textContent)),
      text: arts.map(a => a.querySelector('strong').textContent),
      empty: (document.querySelector('#clResults422 .hint') || {}).textContent || '' };
  });
  const type = async (v) => { await p.evaluate((val) => { const i = document.getElementById('clSearch422'); i.value = val; i.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(300); };
  const all = await st();
  assert.equal(all.n, 2);
  assert.deepEqual(all.marks.flat(), [], 'no marks before searching');
  await type('foot');
  const one = await st();
  assert.equal(one.n, 1, JSON.stringify(one));
  assert.deepEqual(one.marks[0], ['Foot'], 'the matched run in the step name is marked');
  assert.equal(one.h[0], all.h[1], 'the card keeps its height');
  if (process.env.VP_CIRCUIT_SHOT) {
    await p.locator("#clResults422 article details > summary").click();
    await p.locator("#clResults422 article").screenshot({ path: process.env.VP_CIRCUIT_SHOT });
  }
  await type('guitar');
  const g = await st();
  assert.deepEqual(g.marks[0], ['Guitar'], 'the matched run in the preset name is marked');
  assert.equal(g.text[0], 'Guitar warmup', 'the name still reads the same');
  await type('zzzz');
  assert.match((await st()).empty, /No circuits match/);
  await type('');
  const c = await st();
  assert.equal(c.n, 2);
  assert.deepEqual(c.marks.flat(), [], 'clearing removes the marks');
  assert.deepEqual(errors, []);
  console.log('PASS circuit search marks the run it matched');
});
