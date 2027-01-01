// Round 13620 (w17): a caption-built clip keeps the caption it was made from.
//
// Measured at 4d618171 on a real device clip (the repo's own fixture), with a 187-character caption line: the caption
// clip builder named the clip with the caption's first 80 characters, and the itinerary row painted that - "This is a
// long caption line that runs well past eighty characters so the clip na · 1.00-3.00 s" - cut mid-word, with no marker
// and no title. The builder keeps the whole line in its own `text` field, so the end is lost only in the name, which is
// what the row and the exported itinerary read.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const CAP = 'This is a long caption line that runs well past eighty characters so the clip name has to lose its ending somewhere along the way, and the last words are the ones that tell it apart.';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 25000 });
  const cues = await p.evaluate(async (cap) => {
    const v = document.getElementById('lpVideo');
    const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\n' + cap + '\n';
    const tr = document.createElement('track'); tr.kind = 'subtitles'; tr.default = true; tr.label = 'round';
    tr.src = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    v.appendChild(tr);
    await new Promise((r) => { const t = setInterval(() => { if (tr.track && tr.track.cues && tr.track.cues.length) { clearInterval(t); r(); } }, 100); setTimeout(() => { clearInterval(t); r(); }, 6000); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    return tr.track && tr.track.cues ? tr.track.cues.length : 0;
  }, CAP);
  assert.ok(cues > 0, 'the caption track gave the builder a line to read');

  await p.click('#ccRead501');
  await p.waitForFunction(() => document.querySelectorAll('#ccRows501 input[type=checkbox]').length > 0, null, { timeout: 10000 });
  await p.evaluate(() => { const c = document.querySelector('#ccRows501 input[type=checkbox]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.evaluate(() => { const b = document.getElementById('ccBefore501'), a = document.getElementById('ccAfter501'); b.value = '0'; b.dispatchEvent(new Event('input', { bubbles: true })); a.value = '0'; a.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.click('#ccBuild501');
  await p.waitForTimeout(400);
  await p.click('#ccAppend501');
  await p.waitForFunction(() => (document.getElementById('ciList500') || { children: [] }).children.length > 0, null, { timeout: 10000 });

  const row = await p.evaluate(() => {
    const list = document.getElementById('ciList500');
    const nameEl = list.querySelector('b[id^="ciClipName500"]');
    const box = nameEl ? nameEl.getBoundingClientRect() : null;
    return { text: nameEl ? nameEl.textContent : '', title: nameEl ? (nameEl.getAttribute('title') || '') : '', w: box ? Math.round(box.width) : 0, h: box ? Math.round(box.height) : 0 };
  });
  assert.ok(row.w > 0, 'the itinerary row is laid out, so this is a row a person reads');
  assert.ok(row.text.indexOf(CAP) >= 0, 'the itinerary row holds the whole caption it was built from, got: ' + JSON.stringify(row.text.slice(0, 120)));
  assert.ok(row.title.indexOf(CAP) >= 0, 'the row carries the whole caption in a title, got: ' + JSON.stringify(row.title));
  assert.deepEqual(errors, []);
  console.log('PASS a caption-built clip keeps the caption it was made from, in its row and in the row\'s title.');
}).catch((e) => { console.error(e && e.message ? e.message : e); process.exitCode = 1; });
