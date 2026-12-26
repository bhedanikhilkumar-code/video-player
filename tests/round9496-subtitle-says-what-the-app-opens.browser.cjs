// Round 9496 (w2): the line under the app's name was a parts list, not what the app is for.
//
// It read "HD quality, speed, loop, queue and favourites": five nouns, no verb, and a first-time reader still did
// not know what the app does with them. It now says what the app takes and what it gives back - a YouTube link and
// your own video files, in one player - which is also the sentence a person would repeat to a friend.
//
// The line names two inputs, so this test holds it to them: the page must really take a YouTube link and really
// play a file from the device. If either input ever goes away, this fails rather than letting the first line
// promise something the app no longer does.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = async (lang) => {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    return (await p.evaluate(() => { const e = document.querySelector('.brand p'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; })) || '';
  };

  const en = await read('en');
  assert.ok(en, 'the app has a line under its name');
  // The disagreement this round is about: it used to be a list of features with no verb.
  assert.ok(!/HD quality, speed, loop, queue and favourites/.test(en), 'the line is not the old parts list (' + en + ')');
  assert.ok(/YouTube/.test(en) && /(your own|files)/.test(en) && /player/.test(en), 'the line names both inputs and the one player (' + en + ')');

  // It takes a YouTube link.
  const box = await p.evaluate(() => {
    const i = document.getElementById('linkInput'), b = document.getElementById('loadBtn'), h = document.getElementById('linkHeading');
    return { input: !!i, button: !!b, heading: h ? h.textContent.trim() : '' };
  });
  assert.ok(box.input && box.button, 'the page has the box and the button that take a YouTube link');
  assert.ok(/YouTube/.test(box.heading), 'and the box says it takes a YouTube link (' + box.heading + ')');

  // It plays a file from the device.
  const accept = await p.evaluate(() => { const f = document.getElementById('lpFile'); return f ? f.getAttribute('accept') || '' : null; });
  assert.ok(accept && /video/.test(accept), 'the page has a file picker that takes video files (' + accept + ')');
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
  assert.ok(await p.evaluate(() => lpVideo.readyState >= 2), 'and a file from the device really plays');

  for (const [lang, word] of [['hi', 'प्लेयर'], ['gu', 'પ્લેયર']]) {
    const line = await read(lang);
    assert.ok(line.indexOf('YouTube') >= 0 && line.indexOf(word) >= 0, lang + ': the line says the same in this language (' + line + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the line under the app name says what the app opens, and the app still opens both');
}).catch((e) => { console.error(e); process.exitCode = 1; });
