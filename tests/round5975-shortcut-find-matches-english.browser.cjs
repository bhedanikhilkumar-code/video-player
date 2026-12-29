// Round 5975 fix (w2): the shortcut finder matched only the words on screen. On Hindi or Gujarati a
// reader who typed an English key name - "subtitle", "volume" - got "No shortcut matches that." while
// the row was sitting right there in translation. Each row now remembers its English words and the
// finder matches those too, so both the reader's language and the English names work.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;const b=document.getElementById('scBox');if(b&&!b.open)b.open=true;});
const setLang=async()=>{await p.click('#langBtn');await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});await p.waitForTimeout(900);};
const vis=()=>p.evaluate(()=>[...document.querySelectorAll('#scBox ul li')].filter(li=>!li.hidden).map(li=>li.textContent.replace(/\s+/g,' ').trim()));
const emptyShown=()=>p.evaluate(()=>!document.getElementById('scFindEmpty').hidden);
const find=async(q)=>{const i=await p.$('#scFind');await i.fill(q);await p.waitForTimeout(400);};
await setLang();
const hiRows=await vis();
assert.ok(hiRows.length>40,'the sheet is in Hindi, rows: '+hiRows.length);
assert.ok(hiRows.some(r=>/सबटाइटल/.test(r)),'a Hindi subtitle row is on the sheet');
await find('subtitle');
const byEn=await vis();
assert.ok(byEn.length>=2,'typing the English word finds the Hindi rows, got: '+JSON.stringify(byEn.slice(0,3)));
assert.ok(byEn.every(r=>/सबटाइटल/.test(r)),'the rows found are the subtitle rows, got: '+JSON.stringify(byEn.slice(0,3)));
assert.equal(await emptyShown(),false,'the "nothing matches" line stays hidden');
await find('सबटाइटल');
assert.ok((await vis()).length>=2,'typing the Hindi word still finds them');
await find('');
await setLang();
await find('subtitle');
const guRows=await vis();
assert.ok(guRows.length>=2,'typing the English word finds the Gujarati rows, got: '+JSON.stringify(guRows.slice(0,3)));
// Round 6053 (w2): the Gujarati rows write the word two ways - સબટાઇટલ and સબટાઈટલ - and the
// check below pinned the first spelling, so it went red once the Y row took the second one.
assert.ok(guRows.every(r=>/સબટા[ઇઈ]ટલ/.test(r)),'the Gujarati rows found are the subtitle rows, got: '+JSON.stringify(guRows.slice(0,3)));
await find('volume');
assert.ok((await vis()).length>=1,'another English word works too');
await find('zzzznothing');
assert.equal(await emptyShown(),true,'a word that matches nothing still says so');
assert.deepEqual(errors,[]);console.log('PASS the shortcut finder matches English key names in Hindi and Gujarati');});
