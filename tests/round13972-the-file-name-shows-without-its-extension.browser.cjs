// GUARD-BUDGET: 55 s - one boot, one local file, a second of sampling.
// Round 13972 (lane 13): the file name the tab and the OS card show never carries the extension.
//
// Measured on the tip: 150 ms after a local file loads, document.title reads "round9248-black-thirty-seconds.mp4 - HD Video Player"
// while the media session has no metadata yet - and the OS card falls back to the document title exactly then. The session's own
// title, once it arrives, is the same name without the extension. Two shapes of one name. This guard samples both surfaces for a
// second after the file loads and fails on any sample that carries an extension the player itself opens.
const assert = require('node:assert/strict');
const path = require('node:path');

const EXT = /\.(mp4|m4v|mkv|webm|mov|avi|wmv|flv|mpg|mpeg|mts|m2ts|ogv|mp3|m4a|aac|wav|flac|ogg|oga|opus|wma|aif|aiff|m3u8)\b/i;

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    const car = document.querySelector('.car-title');
    return { doc: document.title, ms: m ? m.title : null, car: car ? car.textContent.trim().slice(0, 60) : null };
  });

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9248-black-thirty-seconds.mp4'));
  const samples = [];
  for (let i = 0; i < 20; i++) {
    samples.push(await read());
    await p.waitForTimeout(50);
  }
  const bad = samples.filter((x) => EXT.test(x.doc || '') || EXT.test(x.ms || '') || EXT.test(x.car || ''));
  console.log('first ' + JSON.stringify(samples[2]) + '\nlast ' + JSON.stringify(samples[samples.length - 1]) +
              '\nsamples ' + samples.length + ' with an extension: ' + bad.length +
              (bad.length ? ' e.g. ' + JSON.stringify(bad[0]) : ''));
  assert.ok(samples.length >= 15, 'the guard sampled the whole second');
  assert.equal(bad.length, 0, 'no surface shows the extension: ' + JSON.stringify(bad[0] || {}));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
