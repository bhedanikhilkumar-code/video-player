// Round 10735 (w12): "I'm back" when the break paused nothing. Round 10728 measured the other exit of the same card -
// the countdown reaching zero with nothing playing - and found it counts down and starts nothing. This is the tap: with
// nothing playing, "I'm back" closes the card and starts nothing either, and the file stays where the person left it.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await pick(files.slice(0,1));
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),true,'the file is loaded and paused, so nothing is playing');

  await p.locator('#takeBreakBtn301').click();
  await p.locator('.vp-ask-in').fill('1');
  await p.locator('.vp-ask-row .chip').last().click();
  await p.waitForTimeout(700);
  const up=await p.evaluate(()=>{const c=document.getElementById('vpBreak');return c?{h3:c.querySelector('h3').textContent,p:c.querySelector('p').textContent}:null;});
  assert.ok(up,'the card comes up even with nothing playing');
  assert.match(up.h3,/Break time - (0:59|1:00)/,'counting the minute: '+up.h3);
  assert.equal(up.p,'Rest a little - the video waits paused.','with its sentence');

  await p.locator('#takeBreakBack301').click();
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(()=>!!document.getElementById('vpBreak')),false,'"I\'m back" closes the card');
  assert.equal(await p.locator('#lpVideo').evaluate(v=>v.paused),true,'and starts nothing, because the break paused nothing');
  console.log('PASS: with nothing playing, "I\'m back" closes the rest card and starts nothing.');
}).catch(e=>{console.error(e);process.exitCode=1;});
