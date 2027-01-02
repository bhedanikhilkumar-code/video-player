#!/usr/bin/env python3
"""Round 17314 (w12): one guard for the three eye-rest chips."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17314-every-eye-rest-chip-fires-at-the-minutes-it-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17314.py', 'tests/round17314-every-eye-rest-chip-fires-at-the-minutes-it-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17314'
SRC = r'''// Round 17314 (w12, timers lane): the Eye rest row's three chips - 20, 30 and 45 minutes - and the promise under them:
// "After this much watching, the video pauses for a 20 second eye break and then continues." Eleven guards drive this card's
// tick and every one that sets the interval sets it to 20, so the 30 and 45 minute chips were never measured at their fire
// points. Measured with the chip arming clamped to Math.min(o[0], 20) and again with eyeDue268 clamped to Math.min(mins, 20):
// this guard went red in 20 s both times, and round10709 stayed green under the first.
// It drives all three chips in one boot with the app's own tick (window.__vpEyeTick268): the chip writes its own number to
// vp-prefs.v1.eyeRest, the toast says "Eye rest is {n} minutes.", nothing is asked one minute short, and the card is up at it.
// Note the card's shape: eyeClose268 leaves #eyeOverlay268 in the DOM and sets hidden, so "up" reads hidden, not existence.
// Clean: 21 s, three chips, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17314-every-eye-rest-chip-fires-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
  const drive=ticks=>p.evaluate(n=>{
    for(let i=0;i<n;i++) window.__vpEyeTick268();
    const o=document.getElementById('eyeOverlay268'); return {up:!!(o&&!o.hidden), head:(document.querySelector('#eyeOverlay268 h3')||{}).textContent||''};
  },ticks);
  const eyeRow=()=>p.evaluate(()=>{
    // the eye-rest row is the one holding 20/30/45 minute chips inside the card whose hint talks about the eye break
    const cands=[].filter.call(document.querySelectorAll('button'),b=>b.textContent.trim()==='20 min');
    for(const b of cands){
      let el=b.parentElement, up=0;
      while(el&&up<6){ if(/eye break|Rest your eyes|Eye rest/i.test(el.textContent||'')) { el.setAttribute('data-eye-row','1'); return el.textContent.replace(/\s+/g,' ').slice(0,80);} el=el.parentElement; up++; }
    }
    return null;
  });
  const clickChip=n=>p.evaluate(n=>{
    const row=document.querySelector('[data-eye-row]');
    if(!row) throw new Error('the eye-rest row is missing');
    const b=[].find.call(row.querySelectorAll('button'),x=>x.textContent.trim()===n+' min');
    if(!b) throw new Error('no '+n+' min chip in the eye row');
    b.click(); return b.textContent.trim();
  },n);
  const toast=()=>p.evaluate(()=>((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const stored=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').eyeRest;}catch(e){return null;}});

  await boot();
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(600);
  const rowText=await eyeRow();
  assert.ok(rowText,'the eye-rest row is on the page: '+rowText);
  T('row: '+rowText);

  const seen=[];
  for(const n of [20,30,45]){
    await clickChip(n);
    await p.waitForTimeout(250);
    assert.equal(await stored(),n,'the chip that says '+n+' minutes writes '+n+' to the prefs (got '+(await stored())+')');
    assert.match(await toast(),new RegExp('Eye rest is '+n+' minutes\\.'),'and says so: '+(await toast()));
    const under=await drive((n-1)*60);
    assert.equal(under.up,false,'nothing is asked at '+(n-1)+' minutes of watching against the '+n+'-minute choice: '+JSON.stringify(under));
    const over=await drive(60);
    assert.equal(over.up,true,'and the '+n+'-minute chip asks at '+n+' minutes, not later: '+JSON.stringify(over));
    assert.match(over.head,/Rest your eyes/,'with its own words: '+over.head);
    await p.evaluate(()=>{const b=document.querySelector('#eyeOverlay268 .eyeSkip268'); if(b) b.click();});
    await p.waitForFunction(()=>{const o=document.getElementById('eyeOverlay268');return !o||o.hidden;},null,{timeout:5000}).catch(()=>{});
    const gone=await p.evaluate(()=>{const o=document.getElementById('eyeOverlay268');return !o||o.hidden;});
    assert.equal(gone,true,'Skip rest takes the card away before the next chip is tried');
    seen.push(n);
  }
  assert.deepEqual(seen,[20,30,45],'all three chips were driven: '+JSON.stringify(seen));
  T('done');
  console.log('PASS all three eye-rest chips fire at the minutes they name');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Three eye-rest chips, and the guards that only ever set 20

The Eye rest row offers Off, 20, 30 and 45 minutes and promises "After this much watching, the video pauses for a 20 second
eye break and then continues." Eleven guards drive its tick, and every one that sets the interval sets it to 20: the 30 and
45 minute chips were never measured at their fire points.

Measured on the tip with the app's own tick (`window.__vpEyeTick268`) driven by hand, two mutations:

- `prefs.eyeRest = Math.min(o[0], 20)` - the chip that says 30 writes 20: `round17314` RED in 20 s, and
  `round10709-the-eye-rest-off-means-never` GREEN in 27 s;
- `eyeDue268` clamped to `Math.min(mins, 20)` - the chip writes 30 and the card asks at 20: `round17314` RED in 20 s,
  "nothing is asked at 29 minutes of watching against the 30-minute choice".

`round17314-every-eye-rest-chip-fires-at-the-minutes-it-names` drives all three chips in one boot: the chip writes its own
number to `vp-prefs.v1.eyeRest`, the toast says "Eye rest is {n} minutes.", nothing is asked one minute short, and the card is
up at it. Clean: 21 s, three chips, 0 wrong.

The card's shape is worth writing down next to the break chips': `eyeClose268` leaves `#eyeOverlay268` in the DOM and sets
`hidden`, so "is the card up" has to read `hidden`, not existence. The first draft of the guard read existence and saw a card
that had already been dismissed - which is how a guard goes green against nothing.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17314.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

try:
    here = io.open(G, encoding='utf-8').read()
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    here, reg0 = '', ''

if MARK in here and MARK in reg0:
    print('already')
    plan(git_head())
    sys.exit(0)

if '## Three eye-rest chips' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17314.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17314.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17314' not in back or 'every-eye-rest-chip-fires' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Three eye-rest chips' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17314')
plan(base)
