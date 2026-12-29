// Run: node tests/round8207-import-says-what-the-cap-dropped.browser.cjs
// Round 8207: pasting 150 direct links reported "Preview links: 100 - Skipped lines: 50", counting fifty perfectly good
// links as skipped lines and saying nothing about the 100-row cap that dropped them. The two counts are separate now.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaImportMsg347') || {}).textContent || '');
  const preview = (text) => p.evaluate((t) => {
    const ta = document.getElementById('mediaImportText347');
    ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('mediaImportPreview347').click();
  }, text);
  // 150 good links: 100 previewed, none skipped as junk, 50 not read because of the cap
  const many = []; for (let i = 0; i < 150; i++) many.push('https://a.example/' + i + '.mp3');
  await preview(many.join('\n'));
  await p.waitForTimeout(300);
  const capped = await msg();
  assert.match(capped, /Preview links: 100/, 'a hundred links are previewed: ' + JSON.stringify(capped));
  assert.match(capped, /Skipped lines: 0/, 'no good link is called a skipped line: ' + JSON.stringify(capped));
  assert.match(capped, /preview limit/, 'the cap is named: ' + JSON.stringify(capped));
  assert.match(capped, /50/, 'with how many it dropped: ' + JSON.stringify(capped));
  // a junk line is still a skipped line, and no cap sentence when nothing was over it
  await preview('https://a.example/1.mp3\nnot a link\n');
  await p.waitForTimeout(300);
  const small = await msg();
  assert.match(small, /Preview links: 1/, 'the one good link is previewed: ' + JSON.stringify(small));
  assert.match(small, /Skipped lines: 1/, 'the junk line is the skipped one: ' + JSON.stringify(small));
  assert.doesNotMatch(small, /preview limit/, 'nothing claims a cap that was not hit: ' + JSON.stringify(small));
  assert.deepEqual(errors, []);
  console.log('PASS the import tells skipped junk apart from links the preview cap dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
