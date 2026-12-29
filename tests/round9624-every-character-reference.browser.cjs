// Round 9624 (w2): the reader decoded six named entities and left every other one as text.
//
// &amp; and &lt; became "&" and "<", but &hellip;, &mdash; and &rsquo; stayed as their names, so a caption read
// "Wait&hellip; really?" on the card and the export wrote that back. The browser knows every character reference, so
// the decode now goes through a textarea - named and numeric alike - with "<" escaped first so a caption containing
// "</textarea>" cannot end the element. The local-video subtitle loader and the subtitle search used their own narrow
// tables and now use the same decode.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c && !c.open) c.open = true; });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9624-entities.vtt'));
  await p.waitForTimeout(900);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#trLines261 > *')].map((e) => e.textContent.trim()));
  const line = rows.find((r) => r.indexOf('Wait') >= 0) || '';
  assert.ok(line.indexOf('Wait… really? — yes, ’quoted’ & <ok>') >= 0, 'every character reference is decoded: "' + line + '"');
  assert.ok(!/&[a-z]+;/.test(line), 'no entity name survives into the card: "' + line + '"');

  // The subtitle search over a local video reads the same text: it finds a word that was behind an angle bracket, and
  // finds nothing for the entity name itself.
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9624-entities.vtt'));
  await p.waitForTimeout(1200);
  const found = async (q) => {
    await p.fill('#lpSubSearchQ', q);
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const r = document.querySelector('#lpSubSearchRes, #lpSubSearchRows, #lpSubSearchList');
      return r ? r.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  };
  const ok = await found('ok');
  assert.ok(ok.indexOf('Wait… really?') >= 0, 'the search reads decoded text: "' + ok + '"');
  const name = await found('hellip');
  assert.equal(name, '', 'and does not match the entity name');
  assert.deepEqual(errors, []);
  console.log('PASS every character reference is decoded, in the reader and in the subtitle search');
}).catch((e) => { console.error(e); process.exitCode = 1; });
