// Round 10098 (worker 11): the captions chip's two off states must read differently in every language, not by case alone.
//
// "Channel captions: Off" means this channel is remembered as off and its videos start with captions off. "Channel captions:
// off" means nothing is remembered and the next channel's choice stands. The two behave differently, and in English only the
// capital separates them; in Hindi and Gujarati both states used the same row ("बंद" / "બંધ"), so a reader of either language
// could not tell the two apart at all. The remembered-off state gets its own row, in the app's own words - "for this channel"
// is the phrase the chips already use - so the distinction survives in all three languages and the English capital stops being
// the only thing carrying it.
//
// Mutation check: point the render back at T("Off") and both assertions go red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// 1. The chip's two states, rendered.
const mark = 'chCcBtn.textContent = T("📺 Channel captions")';
const at = html.indexOf(mark);
assert.ok(at > 0, 'the captions chip render is where this test expects it');
const line = html.slice(at, html.indexOf(';', at) + 1);

function render(k) {
  const ctx = vm.createContext({
    TR_MSG: {},
    chCcBtn: { textContent: '', setAttribute() {}, classList: { toggle() {} }, title: '' },
    chCc: k ? { 'Lofi Girl': false } : {},
    k: k ? 'Lofi Girl' : null,
    chCcCurName: () => 'Lofi Girl',
    chCcFind: (n) => (k ? 'Lofi Girl' : null),
    T: (x) => x
  });
  vm.runInContext(line, ctx);
  return ctx.chCcBtn.textContent;
}
const rememberedOff = render(true);
const noMemory = render(false);
assert.notEqual(rememberedOff.toLowerCase(), noMemory.toLowerCase(),
  'the two states read differently, not only by case: ' + JSON.stringify([rememberedOff, noMemory]));

// 2. The rows behind them, in all three languages.
function row(key) {
  const re = new RegExp('"' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\[("(?:[^"\\\\]|\\\\.)*"), ("(?:[^"\\\\]|\\\\.)*")\\]');
  const m = html.match(re);
  assert.ok(m, 'the row for ' + JSON.stringify(key) + ' exists');
  return [JSON.parse(m[1]), JSON.parse(m[2])];
}
const bare = row('off');
const remembered = row('Off for this channel');
assert.notEqual(remembered[0], bare[0], 'Hindi tells the two states apart: ' + JSON.stringify([bare[0], remembered[0]]));
assert.notEqual(remembered[1], bare[1], 'Gujarati tells the two states apart: ' + JSON.stringify([bare[1], remembered[1]]));

console.log('PASS the captions chip tells remembered-off from no-memory in all three languages');
