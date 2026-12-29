// Round 9189: the find-in-all searches fold the video's title too.
//
// The stores in those cards fold now, but the title beside them compared raw. A video renamed with the
// nukta - a custom name is the reader's own text - answered the nukta spelling and was invisible to the
// plain one, in the same card that had just learned to fold the text under it.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((id) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.customNames480 = { [id]: 'फ़ाइल वाला वीडियो' };
    localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [id]: [{ t: 12, name: 'plain moment' }] }));
  }, ID);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const find = (word) => p.evaluate((w) => new Promise((res) => {
    const inp = document.getElementById('findAllIn388'), out = document.getElementById('findAllOut388');
    inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => res(out.textContent.trim()), 700);
  }), word);

  const exact = await find('फ़ाइल');
  assert.ok(/वाला वीडियो/.test(exact), 'the exact spelling finds the title (' + exact.slice(0, 60) + ')');
  const plain = await find('फाइल');
  assert.ok(/वाला वीडियो/.test(plain), 'the plain spelling finds it too (' + plain.slice(0, 60) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the find-in-all searches fold the title too');
}).catch((e) => { console.error(e); process.exitCode = 1; });
