// A text file that could not be read (moved, deleted or unreadable) fired only FileReader's onerror, which
// nothing listened for: the picker did nothing at all and the panel said nothing about it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await boot();
  const out = await p.evaluate(async () => {
    const msgEl = document.getElementById('plPasteMsg');
    msgEl.textContent = '';
    const RealFR = window.FileReader;
    window.FileReader = function () { const self = this; this.readAsText = function () { setTimeout(function () { if (self.onerror) self.onerror(new Event('error')); }, 10); }; };
    try {
      const file = new File(['fileBB22222'], 'links.txt', { type: 'text/plain' });
      const fi = document.getElementById('queueTxtFile');
      Object.defineProperty(fi, 'files', { value: [file], configurable: true });
      fi.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
    } finally { window.FileReader = RealFR; }
    return { msg: msgEl.textContent };
  });
  assert.match(out.msg, /could not be read/, 'a failed read is named: ' + JSON.stringify(out.msg).slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a text file that cannot be read says so instead of doing nothing');
}).catch(e => { console.error(e); process.exitCode = 1; });
