// Round 9623 (w2): the reader deleted everything between a "<" and a ">" in caption text.
//
// The parser stripped markup with /<[^>]{0,200}>/g, which is any run between two angle brackets - so a caption reading
// "The value is 5 < 10 and 20 > 15 today." came back as "The value is 5  15 today." with nothing said. The pattern now
// names the markup it removes: the WebVTT and SRT tags that mean something (<b>, <i>, <u>, <s>, <em>, <strong>, <ruby>,
// <rt>, <rp>, <c.class>, <v Name>, <lang xx>, <font ...>) and inline cue timestamps. Everything else is text, including
// a bare "<" and a later ">". The subtitle loader that reads a file onto a local video uses the same pattern.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#trLines261 > *')].map((e) => e.textContent.trim()));
  const pick = async (f) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, f));
    await p.waitForTimeout(900);
  };
  await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c && !c.open) c.open = true; });

  // Text that only looks like markup is text.
  await pick('round9623-angle-text.vtt');
  const angle = await rows();
  assert.ok(angle.some((r) => r.indexOf('5 < 10 and 20 > 15 today.') >= 0), 'a "<" and a later ">" inside a caption are kept: ' + JSON.stringify(angle));

  // Markup that means something is still removed.
  await pick('round9623-tag-and-angle.vtt');
  const tagged = await rows();
  const want = [
    'bold and italic stay as words',
    'coloured text',
    'spoken by Ravi',
    'karaoke kanjikana',
    '5 < 10 and 20 > 15 stay',
    'red tag',
  ];
  assert.equal(tagged.length, want.length, 'every line with real markup still loads: ' + JSON.stringify(tagged));
  want.forEach((w) => assert.ok(tagged.some((r) => r.endsWith(w)), 'the tags are gone and the words are not: "' + w + '" in ' + JSON.stringify(tagged)));
  assert.ok(!tagged.some((r) => /<|>/.test(r) && r.indexOf('5 < 10') < 0), 'no tag survives into the text: ' + JSON.stringify(tagged));
  assert.deepEqual(errors, []);
  console.log('PASS only real caption markup is stripped, and a bare angle bracket stays');
}).catch((e) => { console.error(e); process.exitCode = 1; });
