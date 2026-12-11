// Round 8803: one status line, many things to say, and a language switch in the middle of all of them.
// The card keeps every message it has about a file in a single line (#lpSessionMsg) and each message is written
// by a different path. The rule this round adds is ownership: a message that owns the line says so, so the
// language pass can rebuild it, and the empty-state hint is only what shows when no owner is on the line.
// The test drives the line through every state it can be in and, in each one, switches the language and asserts
// the line is the translation of its own sentence - not the English left sitting there, and not the hint
// standing in for a message that was lost.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8803-the-one-status-line.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const CLOSED='Files closed. Your chapters and saved progress are kept.';
const ENDED='Finished - press play to watch again.';
const MEDIA='. Media controls available where your browser allows them.';
const NOMEDIA='. This browser does not support Media Session controls.';
run(async({p,boot,pick,files,errors})=>{
  const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.replace(/\s+/g,' ').trim());
  const langNow=()=>p.evaluate(()=>document.documentElement.lang);
  const T=(k)=>p.evaluate(k=>T(k),k);                     // the page's own translation, in the language on screen now
  const toLang=async(t)=>{for(let i=0;i<4&&await langNow()!==t;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false');await p.waitForTimeout(350);}assert.equal(await langNow(),t,'the language switch reached '+t);};
  const broken=Buffer.from('this is not a video');
  const fileLineHi=async()=>{const a=await T('File '),b=await T(' of '),c=await T(MEDIA);return a+'1'+b+'1: Opening.mp4'+c;};
  // Each state gets a fresh page: the language is remembered across loads, so phases must not inherit it.
  const phase=async(fn)=>{await boot();await toLang('en');return fn();};
  const HINT_EN=await phase(async()=>line());             // the empty-state hint, in English

  // The five states that already held, pinned the same way as the one that did not: in each, the line after the
  // switch is the translation of the sentence it was already saying.
  const bare=await phase(async()=>{await toLang('hi');const hi=await line();return {hi,expected:await T(HINT_EN)};});
  assert.equal(bare.hi,bare.expected,'the bare page hint shows in Hindi: "'+bare.hi.slice(0,40)+'"');
  const hintHi=bare.hi;

  const fileLine=await phase(async()=>{await pick([files[0]]);await p.waitForTimeout(600);const en=await line();await toLang('hi');return {en,hi:await line(),expected:await fileLineHi()};});
  assert.match(fileLine.en,/^File 1 of 1: Opening\.mp4/,'a loaded file names itself: "'+fileLine.en+'"');
  assert.equal(fileLine.hi,fileLine.expected,'and the file line shows in Hindi, still naming the file: "'+fileLine.hi+'"');

  const ended=await phase(async()=>{
    await pick([files[0]]);await p.waitForTimeout(400);
    await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=v.duration-0.2;v.play();});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').ended===true,null,{timeout:8000});
    await p.waitForTimeout(500);
    const en=await line();await toLang('hi');return {en,hi:await line(),expected:await T(ENDED)};
  });
  assert.equal(ended.en,ENDED,'the end line says the file finished: "'+ended.en+'"');
  assert.equal(ended.hi,ended.expected,'and it shows in Hindi: "'+ended.hi+'"');
  assert.notEqual(ended.hi,hintHi,'without turning into the hint');

  const failed=await phase(async()=>{
    await p.locator('#lpFile').setInputFiles([{name:'broken.mp4',mimeType:'video/mp4',buffer:broken}]);
    await p.waitForTimeout(1500);
    const en=await line();await toLang('hi');
    return {en,hi:await line(),expected:await T(en)};
  });
  assert.ok(failed.en.length>0&&failed.en!==HINT_EN,'a file that will not play says something of its own: "'+failed.en+'"');
  assert.equal(failed.hi,failed.expected,'and the failure shows in Hindi: "'+failed.hi+'"');
  assert.notEqual(failed.hi,hintHi,'not the hint standing in for it');

  const thenGood=await phase(async()=>{
    await p.locator('#lpFile').setInputFiles([{name:'broken.mp4',mimeType:'video/mp4',buffer:broken}]);
    await p.waitForTimeout(1500);
    await pick([files[0]]);await p.waitForTimeout(700);
    const en=await line();await toLang('hi');return {en,hi:await line(),expected:await fileLineHi()};
  });
  assert.match(thenGood.en,/^File 1 of 1: Opening\.mp4/,'a good file after a failed one names itself again: "'+thenGood.en+'"');
  assert.equal(thenGood.hi,thenGood.expected,'and keeps naming it in Hindi: "'+thenGood.hi+'"');

  // The state that was lost: the confirmation after closing the files, replaced by the empty-state hint because
  // nothing told the language pass the line was already speaking.
  const closed=await phase(async()=>{
    await pick([files[0]]);await p.waitForTimeout(400);
    await p.evaluate(()=>document.getElementById('lpClose').click());
    await p.waitForTimeout(600);
    const en=await line();await toLang('hi');return {en,hi:await line(),expected:await T(CLOSED)};
  });
  assert.equal(closed.en,CLOSED,'closing files confirms it: "'+closed.en+'"');
  assert.notEqual(closed.expected,CLOSED,'the confirmation has a Hindi row to show, so this is a real comparison');
  assert.equal(closed.hi,closed.expected,'after a switch the line is the confirmation in Hindi: "'+closed.hi+'"');
  assert.notEqual(closed.hi,hintHi,'and not the empty-state hint: "'+closed.hi.slice(0,40)+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS one status line: hint, file line, end line, failure, a good file after a bad one and the close confirmation each survive a language switch as their own sentence, in the new language');
});
