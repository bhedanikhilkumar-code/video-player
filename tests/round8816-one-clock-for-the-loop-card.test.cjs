// Round 8816 (source shape): the loop card's own surfaces ask one clock.
// The card line has used lfmt since 7555; the typed boxes and the edge handles each formatted m:ss of their own, so
// an hour mark read "60:00" under a line saying 1:00:00. Both ask window.__vpClock8816 now, and this holds that
// shape so a third copy cannot appear - the same count-the-copies guard 8813 and 8815 use.
// Run: node tests/round8816-one-clock-for-the-loop-card.test.cjs
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');

// defined once, and it is the one that keeps the hour
const assigns=(src.match(/window\.__vpClock8816 = function/g)||[]);
assert.equal(assigns.length,1,'__vpClock8816 is assigned exactly once ('+assigns.length+')');
const at=src.indexOf('window.__vpClock8816 = function');
assert.ok(/Math\.floor\(n \/ 3600\)/.test(src.slice(at,at+600)),'and it is the clock that keeps the hour');

// the handle formatter delegates instead of doing its own minute math
const hStart=src.indexOf('function fmt7587(');
assert.ok(hStart>0,'the handle formatter is in the source');
const handle=src.slice(hStart,src.indexOf('\n',hStart));
assert.ok(/__vpClock8816\(v, true\)/.test(handle),'fmt7587 asks the clock with hundredths ('+handle.slice(0,90)+')');
assert.deepEqual(handle.match(/Math\.floor\(v \/ 60\)/g)||[],[],'and keeps no minute division of its own');

// the typed boxes delegate too, with no m:ss fallback left in them
const tStart=src.indexOf('function ts(x){');
assert.ok(tStart>0,'the typed-box formatter is in the source');
const typed=src.slice(tStart,src.indexOf('\n',tStart));
// A later round made the boxes ask the same clock with hundredths, which is a position a person set (0:12.34),
// the way the cue pickers keep tenths. What this file pins is that they ask the one clock at all and keep
// no minute math of their own - that is what produced 60:00 under a line saying 1:00:00.
assert.ok(/__vpClock8816\(x,/.test(typed),'ts asks the one clock ('+typed.slice(0,90)+')');
assert.deepEqual(typed.match(/Math\.floor\(x\/60\)/g)||[],[],'and the m:ss fallback that produced 60:00 is gone');

// The number of asks is not the promise: later rounds add surfaces that ask the same clock, and a count
// outgrown by a correct change turns this file red for doing its job. What must hold is one definition
// and that the three surfaces above are among its callers.
const mentions=(src.match(/__vpClock8816/g)||[]).length;
assert.ok(mentions>=4,'the handles, the boxes and the guard all ask the one clock ('+mentions+' mentions)');

console.log('PASS the loop card asks one clock: __vpClock8816 defined once and hour-aware, '+mentions+' mentions, the handle formatter and the typed boxes carrying no m:ss of their own');
