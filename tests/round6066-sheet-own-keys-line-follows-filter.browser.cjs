// Round 6066 fix (w2): the panel hides the reader's own key chips that the find box filtered out, but
// the sheet's one "Your own keys" line kept listing every key - a search for "!" showed "# = Play or
// pause" right under it, and the count said 2 while one key matched. The line lists the matching keys.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const arm=async(act,key)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(250);await p.keyboard.press(key);await p.waitForTimeout(300);};
await arm('mute','!');await arm('play','#');
await p.keyboard.press('?');
await p.waitForSelector('#scHelpOverlay',{timeout:8000});
await p.waitForTimeout(300);
const read=async(q)=>{await p.evaluate(v=>{const i=document.getElementById('scSheetFind');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));},q);await p.waitForTimeout(300);return p.evaluate(()=>({line:(document.getElementById('scOwnKeys5915')||{}).textContent,hidden:(document.getElementById('scOwnKeys5915')||{}).hidden}));};
const all=await read('');
assert.match(all.line,/! = Mute/,'the line lists the first bound key');
assert.match(all.line,/# = Play or pause/,'and the second');
const one=await read('!');
assert.match(one.line,/! = Mute/,'a search for "!" keeps the key it matches');
assert.doesNotMatch(one.line,/# = Play or pause/,'and drops the one it does not');
const none=await read('zzzz');
assert.equal(none.hidden,true,'a word that matches no bound key hides the line');
const back=await read('');
assert.match(back.line,/# = Play or pause/,'clearing the word brings the whole line back');
assert.deepEqual(errors,[]);console.log('PASS the sheet own-keys line lists only the keys the word matches');});
