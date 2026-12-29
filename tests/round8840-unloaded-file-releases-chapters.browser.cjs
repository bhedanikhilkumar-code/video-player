// Round 8840: removing the active file drops its chapter ownership but keeps the stored chapters.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await p.evaluate(() => {
    window.addEventListener('change', e => {
      if (e.target.id !== 'lpFile' || e.target.files.length !== 2) return;
      const [a, b] = Array.from(e.target.files);
      const key = window.__vpFileKey8857;
      localStorage.setItem('vp-chapters.v1', JSON.stringify({ [key(a)]: [{ t: 8, n: 'Opening note' }], [key(b)]: [{ t: 12, n: 'Middle note' }] }));
      window.dispatchEvent(new StorageEvent('storage', { key: 'vp-chapters.v1' }));
    }, { capture: true });
  });
  const chapters = () => p.locator('#lpChList .ch-go').allTextContents();
  await pick([files[0], files[1]]);
  assert.match((await chapters()).join(' '), /Opening note/);
  await p.locator('#lpQueue button[data-file-remove="0"]').click();
  await p.waitForFunction(() => !document.getElementById('lpVideo').hasAttribute('src'));
  const unloaded = { chapters: await chapters(), addDisabled: await p.locator('#lpChAdd').isDisabled() };
  assert.match(await p.evaluate(() => localStorage.getItem('vp-chapters.v1')), /Opening note/, 'the old chapters are still saved');
  await p.locator('#lpNext').click();
  await p.waitForFunction(() => document.getElementById('lpVideo').dataset.fileName276 === 'Middle.mp4');
  assert.match((await chapters()).join(' '), /Middle note/, 'Next shows the new file’s chapters');
  assert.deepEqual(errors, []);
  assert.deepEqual(unloaded, { chapters: [], addDisabled: true }, 'no open media means no chapter actions for the removed file');
  console.log('PASS round 8840: old chapter ownership ends when the player unloads');
});
