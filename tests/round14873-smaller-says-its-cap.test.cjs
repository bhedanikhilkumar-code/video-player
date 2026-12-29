// Round 14873 (downloader): "MP4 (smaller)" says on the card that it caps the picture, at the number the server caps it at.
//
// The container row offers "MP4 (smaller)", and the server's mp4-small target carries -vf scale=-2:min(720,ih): a 1080p pick comes back
// 720p. Round 14646 made the card say so after the fact ("It came as 720p, not the 1080p you picked"), but the row the person picks from
// said only "MP4 (smaller)", so the resolution was lost silently until the file was already made. The hint under the row says the cap now,
// and the number in that sentence is the server's own cap - read here from server/app.py - so neither side can drift alone.
//
// Three claims, three proofs, all in node without a browser:
//   1. the cap the sentence shows is the cap the server's scale filter uses;
//   2. choosing mp4-small makes the hint say it caps the picture;
//   3. any other choice keeps the plain sentence, which is about the conversion taking longer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(dir, 'server', 'app.py'), 'utf8');
const scale = server.match(/"mp4-small": \("mp4", \[[^\]]*scale=-2:min\((\d+)/);
assert.ok(scale, 'the mp4-small target still scales the picture, and this test reads the cap it uses');
const cap = Number(scale[1]);

const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the card bundle is where this test expects it');
const src = fs.readFileSync(path.join(dir, bundle), 'utf8');

const fnSrc = src.match(/function vformatHint13964\(k\) \{[\s\S]*?\n  \}/);
assert.ok(fnSrc, 'the row hint is chosen in one function');
const hint = new Function('k', 'T', fnSrc[0] + ' return vformatHint13964(k);');
const T = (s) => s;

const small = hint('mp4-small', T);
assert.match(small, /caps the picture/, 'choosing MP4 (smaller) says it caps the picture: ' + JSON.stringify(small));
assert.match(small, new RegExp('\\b' + cap + 'p\\b'), 'and names the cap the server really uses (' + cap + 'p): ' + JSON.stringify(small));

const plain = hint('webm', T);
assert.doesNotMatch(plain, /caps the picture/, 'another container keeps the plain sentence: ' + JSON.stringify(plain));
assert.match(plain, /takes longer/, 'which is the one about the conversion taking longer: ' + JSON.stringify(plain));

const none = hint('', T);
assert.doesNotMatch(none, /caps the picture/, 'and keeping the file as the site made it says nothing about a cap: ' + JSON.stringify(none));

console.log('ok - MP4 (smaller) says it caps the picture at ' + cap + 'p, the same cap the server scales to, and the other choices do not');
