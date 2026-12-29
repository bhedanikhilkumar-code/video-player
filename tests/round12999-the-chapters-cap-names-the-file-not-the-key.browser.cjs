// Round 12999 (w3-storage): a chapter list is keyed "file:<name>|<size>|<modified>", and the cap named that key to the person.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    var ch = {};
    for (var i = 0; i < 50; i++) ch['file:other' + i + '.webm|1000|179775000000' + i] = [{ t: 10, name: 'One' }];
    localStorage.setItem('vp-chapters.v1', JSON.stringify(ch));
  });
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^skip$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', { name: 'same.webm', mimeType: 'video/webm', buffer: Buffer.alloc(4096, 7) });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) v.currentTime = 2; });
  await p.waitForTimeout(300);
  const clicked = await p.evaluate(() => { const b = document.getElementById('lpChAdd'); if (!b) return false; b.click(); return true; });
  assert.ok(clicked, 'the chapter card offers its add control for a loaded file');
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const ch = JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}');
    return { toast: t ? t.textContent.trim() : null, keys: Object.keys(ch).length };
  });
  assert.ok(out.toast && /Chapter lists are full at 50 files/.test(out.toast), 'the cap says it dropped a list; it reads ' + JSON.stringify(out.toast));
  assert.ok(!/file:/.test(out.toast), 'and names the file rather than the store key it is kept under; it reads ' + JSON.stringify(out.toast));
  assert.ok(/other0\.webm/.test(out.toast), 'with the file name the person would recognise; it reads ' + JSON.stringify(out.toast));
  assert.equal(out.keys, 50, 'the store still holds fifty lists; it reads ' + out.keys);
  assert.deepEqual(errors, []);
  console.log('PASS the chapters cap names the file: ' + JSON.stringify(out.toast));
}).catch(error => { console.error(error); process.exitCode = 1; });
