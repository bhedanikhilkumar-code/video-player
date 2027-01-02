const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const assert = require('node:assert/strict');
const C='/tmp/w6-clip-c.webm';
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  const st=()=>p.evaluate(()=>({status:(document.getElementById('noteStatus')||{}).textContent,store:localStorage.getItem('vp-notes.v1')}));
  const type=async(t)=>{await p.evaluate((t)=>{const b=document.getElementById('noteBox');b.focus();b.value=t;b.dispatchEvent(new Event('input'));b.blur();},t);await p.waitForTimeout(1300);};
  const find=async()=>{await p.evaluate(()=>{const i=document.getElementById('noteFindIn');i.value='zqxnote';i.dispatchEvent(new Event('input',{bubbles:true}));});await p.waitForTimeout(900);return p.evaluate(()=>({out:(document.getElementById('noteFindOut')||{}).textContent.replace(/\s+/g,' ').trim(),msg:(document.getElementById('noteFindMsg')||{}).textContent}));};
  await p.setInputFiles('#lpFile',C);
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&isFinite(v.duration)&&v.duration>0;},null,{timeout:30000});
  await p.waitForTimeout(1200);
  const seen={};

  // (a) no note before, spaces typed: nothing is stored, and the line does not claim a save.
  await type('     ');
  seen.blank=await st();
  seen.findBlank=await find();
  assert.equal(seen.blank.store, '{}', 'a note of only spaces stores nothing: ' + JSON.stringify(seen));
  assert.ok(!/Note saved/i.test(seen.blank.status || ''), 'a blank note must not claim a save: ' + JSON.stringify(seen));
  assert.match(seen.blank.status || '', /Blank note/, 'it says the note was blank and nothing was saved: ' + JSON.stringify(seen));
  assert.equal(seen.findBlank.out, '', 'a blank note is not in the finder: ' + JSON.stringify(seen));

  // (c) a real note saves and says so.
  await type('zqxnote keep this');
  seen.real=await st();
  assert.match(seen.real.status || '', /Note saved/i, 'a real note still says it was saved: ' + JSON.stringify(seen));
  assert.ok(seen.real.store && seen.real.store.indexOf('zqxnote') >= 0, 'and it is in the store: ' + JSON.stringify(seen));

  // (b) emptying a note that existed says cleared, not blank.
  await type('');
  seen.cleared=await st();
  assert.match(seen.cleared.status || '', /Note cleared/i, 'emptying a saved note still says cleared: ' + JSON.stringify(seen));
  assert.equal(seen.cleared.store, '{}', 'and the key is gone: ' + JSON.stringify(seen));
  console.log('blank note: ' + JSON.stringify(seen));
});
