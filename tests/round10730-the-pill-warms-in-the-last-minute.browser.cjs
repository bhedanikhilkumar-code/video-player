// Round 10730 (w12): the countdown pill on the video "warms to an ember glow through the last minute, so a glance
// says the pause is close". Driven on the pill a person looks at, through the clock rather than the class alone:
// the glow is read from the pill's own computed border, dot and shadow.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  const look=()=>p.evaluate(()=>{
    const el=document.getElementById('sleepPill');
    const cs=getComputedStyle(el);
    const dot=el.querySelector('.sp-dot');
    return {soon:document.documentElement.classList.contains('vp-sleep-soon'),
      border:cs.borderTopColor, shadow:cs.boxShadow,
      dot:dot?getComputedStyle(dot).backgroundColor:null,
      text:(el.innerText||'').replace(/\s+/g,' ').trim()};
  });
  const plain=o=>o.border==='rgb(230, 226, 227)'&&o.dot==='rgb(58, 138, 119)'&&o.shadow.indexOf('rgba(255, 150, 50')===-1;
  const lit=o=>o.soon&&o.border==='rgba(255, 171, 64, 0.65)'&&o.dot==='rgb(255, 171, 64)'&&o.shadow.indexOf('rgba(255, 150, 50')>=0;

  await p.evaluate(()=>{window.__n730=Date.now;window.__d730=0;Date.now=()=>window.__n730()+window.__d730;});
  const step=async ms=>{await p.evaluate(d=>{window.__d730=d;},ms);await p.waitForTimeout(1400);};

  await p.locator('#sleepMinutes').fill('2');
  await p.locator('#sleepStart').click();
  await step(30000);
  const early=await look();
  assert.match(early.text,/Pauses in 1:/,'two minutes armed, ninety seconds left on the pill: '+early.text);
  assert.ok(plain(early),'with ninety seconds left the pill is still plain - the glow belongs to the last minute: '+JSON.stringify(early));

  await step(90000);
  const late=await look();
  assert.match(late.text,/Pauses in 0:/,'thirty seconds left on the pill: '+late.text);
  assert.ok(lit(late),'inside the last minute the pill warms to its ember glow: '+JSON.stringify(late));

  await p.locator("#sleepChips [data-value='0']").click();
  await p.waitForTimeout(1200);
  const off=await look();
  assert.ok(plain(off),'switching the timer off takes the glow with it: '+JSON.stringify(off));

  await p.locator('#sleepMinutes').fill('1');
  await p.locator('#sleepStart').click();
  // the second timer was armed at the offset the clock already carried, so its end is 60 s past that
  await step(152000);
  const done=await look();
  assert.ok(plain(done),'and a timer that has fired leaves no glow behind: '+JSON.stringify(done));
  assert.match(await p.locator('#sleepLabel').innerText(),/Sleep timer finished - paused/,'the card says it finished');
  console.log('PASS: the pill glows through the last minute only, and the glow leaves with the timer - off, or fired.');
}).catch(e=>{console.error(e);process.exitCode=1;});
