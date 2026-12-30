/* Round 8165 (w2): the sheet row for the G key names the box by its own label in English - "jump to the Jump to
   time box, type a time and press Enter" - and the Hindi and Gujarati rows pasted that label and the verb
   together, so both read as a stutter: "समय पर जाएं बॉक्स में जाएं" ("go to time, go into box") and the same
   shape in Gujarati. Grammar, not style.
   The rows name the box once now - "समय वाले बॉक्स में जाएं" / "સમયવાળા બૉક્સમાં જાઓ" - which says the same
   thing without the doubled verb.
   Driven in the app: the sheet is opened, the page is switched to Hindi and then to Gujarati, and the row is
   read in each. The assertions are the ones that failed before: one verb of going, and the box still named.
   Not covered here: the other 58 rows, and whether the English label on the box itself reads well. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const row = () => p.evaluate(() => {
    const el = document.getElementById('sc18');
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  const count = (s, sub) => s.split(sub).length - 1;

  await p.evaluate(() => { const d = document.getElementById('scBox'); if (d) d.open = true; });
  await p.waitForTimeout(300);

  let t = await row();
  assert.ok(t, 'the row is on the page');
  assert.ok(/Enter/.test(t), 'and still tells the reader to press Enter: ' + JSON.stringify(t));

  // Hindi.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  t = await row();
  assert.ok(/बॉक्स/.test(t), 'the Hindi row names the box: ' + JSON.stringify(t));
  assert.equal(count(t, 'जाएं'), 1, 'and says "go" once, not twice: ' + JSON.stringify(t));

  // Gujarati.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  t = await row();
  assert.ok(/બૉક્સ/.test(t), 'the Gujarati row names the box: ' + JSON.stringify(t));
  assert.equal(count(t, 'જાઓ'), 1, 'and says "go" once, not twice: ' + JSON.stringify(t));
});
