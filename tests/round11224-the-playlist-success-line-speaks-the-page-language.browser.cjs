/* Round 11224 (w2): the playlist success line speaks the page's language.

   The playlist card builds its success sentence out of translated fragments and welds the playlist's own name in with
   an English literal that never goes through T() at all: ' from "' + title + '"'. Measured on the shipped tree with the
   playlist endpoint stubbed and one language per boot:

     en  Added 2 videos from "Test List" to the queue.
     hi  जोड़े गए 2 वीडियो from "Test List" कतार में.
     gu  ઉમેરાયા 2 વિડિયો from "Test List" કતારમાં.

   So the Hindi and Gujarati sentence reads with the English word "from" inside it, and the name sits where English
   puts it because the whole line is assembled in English order.

   This guard boots once per language, stubs the playlist endpoint with a two-video body, adds it the way a person does
   and reads the line the card paints. Hindi and Gujarati are asked to say it with no English word left in it but the
   playlist's own name, keeping both the count and the name. The singular case has to read differently from the plural
   one, so the verb can agree with the count the way each language does it.
*/
const assert = require('node:assert/strict');

const TITLE = 'Test List';
const TITLE_WORDS = TITLE.split(' ');
const asciiOutsideTitle = (s) => (s.match(/[A-Za-z]+/g) || []).filter((w) => TITLE_WORDS.indexOf(w) < 0);

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await boot();
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 });
  };
  // The card writes "Reading the playlist..." in the page's own language, so a wait keyed on English text would sit
  // through the reading line and read it as the answer. This waits for the line to stop changing instead.
  const settle = async () => {
    let last = null, same = 0;
    for (let i = 0; i < 120; i++) {
      const t = String((await p.locator('#plStatus').textContent()) || '').trim();
      if (t && t === last) { if (++same >= 4) return t; } else { same = 0; last = t; }
      await p.waitForTimeout(150);
    }
    return last || '';
  };
  const ids = (tag, n) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push({ id: ('11224' + tag + 'xxxxxxxxxx').slice(0, 10) + i, title: 'V' + i });
    return out;
  };
  const addList = async (vids) => {
    await p.unroute('**/playlist?id=*').catch(() => {});
    await p.route('**/playlist?id=*', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ partial: false, title: TITLE, videos: vids }),
    }));
    await p.locator('#linkInput').fill('https://www.youtube.com/playlist?list=PLw2probe11224');
    await p.locator('#plBtn').click();
    return settle();
  };

  await setLang('en');
  const en = await addList(ids('e', 2));
  assert.equal(en, 'Added 2 videos from "' + TITLE + '" to the queue.', 'English reads the sentence it always read: ' + en);

  await setLang('hi');
  const hi = await addList(ids('h', 2));
  assert.deepEqual(asciiOutsideTitle(hi), [], 'the Hindi line carries no English word but the playlist name: ' + hi);
  assert.match(hi, /[\u0900-\u097F]/, 'the Hindi line is in Hindi: ' + hi);
  assert.ok(hi.indexOf('2') >= 0, 'and it still says how many videos it added: ' + hi);
  assert.ok(hi.indexOf(TITLE) >= 0, 'and still names the playlist: ' + hi);

  await setLang('gu');
  const gu = await addList(ids('g', 2));
  assert.deepEqual(asciiOutsideTitle(gu), [], 'the Gujarati line carries no English word but the playlist name: ' + gu);
  assert.match(gu, /[\u0A80-\u0AFF]/, 'the Gujarati line is in Gujarati: ' + gu);
  assert.ok(gu.indexOf('2') >= 0, 'and it still says how many videos it added: ' + gu);
  assert.ok(gu.indexOf(TITLE) >= 0, 'and still names the playlist: ' + gu);

  await setLang('hi');
  const hiOne = await addList(ids('s', 1));
  assert.notEqual(hiOne, hi.replace('2', '1'), 'one video reads as its own sentence, not the plural one with a 1 in it: ' + hiOne);
  assert.deepEqual(asciiOutsideTitle(hiOne), [], 'and the singular Hindi line carries no English word either: ' + hiOne);
  assert.ok(hiOne.indexOf('1') >= 0 && hiOne.indexOf(TITLE) >= 0, 'with the count and the name still in it: ' + hiOne);

  assert.deepEqual(errors, []);
  console.log('en  :: ' + en);
  console.log('hi  :: ' + hi);
  console.log('gu  :: ' + gu);
  console.log('hi1 :: ' + hiOne);
  console.log('PASS the playlist success line speaks the page language, and one video reads as one video');
});
