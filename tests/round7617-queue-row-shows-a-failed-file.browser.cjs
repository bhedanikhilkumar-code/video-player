// Round 7617: with three files queued and the middle one not a video, the player said "This file could not be
// played" while the row for that file looked exactly like the two that play, and it was even marked active - so
// the list claimed the broken file was the one playing. The row now carries the failure, written from the same
// function that writes the error line, and the next file that loads wipes it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7617-queue-row-shows-a-failed-file.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,files,errors})=>{
  await boot();
  const bad={name:'Broken.mp4',mimeType:'video/mp4',buffer:Buffer.from('this is not a video at all\n'.repeat(60))};
  await p.locator('#lpFile').setInputFiles([files[0],bad,files[1]]);
  await p.waitForTimeout(800);

  // Each row: the marker text and its own accessible name, read from the row the person clicks.
  const row=async(i)=>p.evaluate((i)=>{
    const b=document.querySelector('button[data-file-index="'+i+'"]');
    if(!b) return null;
    const mark=b.querySelector('.file-fail');
    return {text:b.textContent.replace(/\s+/g,' ').trim(), aria:b.getAttribute('aria-label'),
      markText:mark?mark.textContent.trim():null, markVisible:!!mark&&(mark.offsetParent!==null||mark.getClientRects().length>0),
      active:b.classList.contains('active'), current:b.getAttribute('aria-current')};
  },i);
  const errShown=()=>p.evaluate(()=>{const e=document.querySelector('#lpFileErr');return !!e&&!e.hidden;});

  // Nothing has failed yet: no row carries a marker.
  for(const i of [0,1,2]) assert.equal((await row(i)).markText,null,'before anything fails, row '+i+' carries no marker');

  // Open the broken file. The player refuses it, and the row it was opened from says so.
  await p.evaluate(()=>document.querySelector('button[data-file-index="1"]').click());
  await p.waitForFunction(()=>{const e=document.querySelector('#lpFileErr');return e&&!e.hidden;},null,{timeout:8000});
  let r=await row(1);
  assert.equal(r.markText,'\u26a0 Could not play','the row for the file the player refused carries the marker: row reads "'+r.text+'"');
  assert.equal(r.markVisible,true,'the marker is on screen, not only in the DOM');
  assert.match(r.aria||'',/Broken\.mp4 could not be played/,'the row says it in its accessible name too: "'+r.aria+'"');
  assert.equal(r.active,true,'and it is still the row that was opened');
  assert.equal((await row(0)).markText,null,'the file that plays carries no marker');
  assert.equal((await row(2)).markText,null,'the other file that plays carries no marker');

  // The marker is a statement about the current attempt: the next file that loads wipes it.
  await p.evaluate(()=>document.querySelector('button[data-file-index="0"]').click());
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');const e=document.querySelector('#lpFileErr');return v.readyState>=2&&e&&e.hidden;},null,{timeout:8000});
  for(const i of [0,1,2]) assert.equal((await row(i)).markText,null,'after a file plays, row '+i+' carries no marker');

  // Going back to the broken file marks its row again, so the list answers the same question every time.
  await p.evaluate(()=>document.querySelector('button[data-file-index="1"]').click());
  await p.waitForFunction(()=>{const e=document.querySelector('#lpFileErr');return e&&!e.hidden;},null,{timeout:8000});
  assert.equal((await row(1)).markText,'\u26a0 Could not play','opening the broken file again marks its row again');

  assert.deepEqual(errors,[]);
  console.log('PASS the queue row for a file the player refused says so, and the next file that loads clears it');
});
