// "Add links from a text file" wrote the file's text straight into the paste box, so any links the user had
// already typed there were replaced and never added, with nothing said about it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const box = document.getElementById('plPasteBox');
    box.value = 'typedAAA111';
    const file = new File(['fileBB22222'], 'links.txt', { type: 'text/plain' });
    const fi = document.getElementById('queueTxtFile');
    Object.defineProperty(fi, 'files', { value: [file], configurable: true });
    fi.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1200));
    let ids = []; try { ids = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id); } catch (e) {}
    resolve({ ids });
  }));
  assert.ok(out.ids.indexOf('fileBB22222') >= 0, 'the picked file was added: ' + JSON.stringify(out.ids));
  assert.ok(out.ids.indexOf('typedAAA111') >= 0, 'the links already typed in the box are added too: ' + JSON.stringify(out.ids));
  assert.deepEqual(errors, []);
  console.log('PASS picking a text file keeps the links already typed in the paste box');
}).catch(e => { console.error(e); process.exitCode = 1; });
