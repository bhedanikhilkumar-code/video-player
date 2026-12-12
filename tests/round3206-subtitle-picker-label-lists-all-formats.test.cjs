// The subtitle picker loads .srt, .vtt, .ass/.ssa and .lrc, so its label (EN/HI/GU) and the "|"
// shortcut line must say so.
// Round 8209: the label gained .ssa and this pin kept asserting the older four-format wording, so
// it was red on main and said nothing about the thing it guards. It compares the label with the
// input's own accept list now, which is the pair that must agree, so adding a format to one and
// not the other fails here instead of going stale.
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');

function formats(text) {
  const out = [];
  const m = String(text).match(/\.[a-z0-9]{2,5}/g) || [];
  m.forEach((f) => { if (out.indexOf(f) < 0) out.push(f); });
  return out.sort();
}

const acceptM = /id="lpSubFile" type="file" accept="([^"]+)"/.exec(src);
assert(acceptM, 'the subtitle input has an accept list');
const accept = formats(acceptM[1].split(',').filter((x) => x.trim().charAt(0) === '.').join(' '));

const btnM = /id="lpSubBtn" type="button">([^<]+)</.exec(src);
assert(btnM, 'the subtitle button has a label');
const label = formats(btnM[1]);
assert.deepStrictEqual(label, accept, 'the button names exactly the formats the picker accepts: label ' + JSON.stringify(label) + ' vs accept ' + JSON.stringify(accept));

const hiM = /\["#lpSubBtn", "([^"]+)", "([^"]+)"\]/.exec(src);
assert(hiM, 'the Hindi row exists');
assert.deepStrictEqual(formats(hiM[1]), accept, 'the Hindi row names the same formats');
assert.deepStrictEqual(formats(hiM[2]), accept, 'and so does the Hindi label text');

const guM = /"#lpSubBtn": "([^"]+)"/.exec(src);
assert(guM, 'the Gujarati row exists');
assert.deepStrictEqual(formats(guM[1]), accept, 'the Gujarati row names the same formats');

const scM = /id="sc41"[^>]*>([^<]*(?:<b>[^<]*<\/b>)?[^<]*)</.exec(src);
assert(scM, 'the | shortcut line exists');
assert.deepStrictEqual(formats(scM[1]), accept, 'the shortcut line names the same formats');

assert(!/Load \.srt \/ \.vtt file/.test(src), 'the old two-format label is gone');
console.log('ok round3206: ' + accept.join(' ') + ' in the label, both translations and the shortcut line');
