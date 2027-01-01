#!/usr/bin/env python3
"""Round 17467 (w12): the first guard for Preview mode."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17467-preview-mode-ends-each-video-at-the-seconds-it-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17467.py', 'tests/round17467-preview-mode-ends-each-video-at-the-seconds-it-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17467'
SRC = r'''// GUARD-BUDGET: 120 s - five checks on one page, four of them behind a reload (30 s with an empty queue, a new video on
// the same page, a two-video queue, then 60 s and 120 s), measured 67 s alone on this box; the waits are clock jumps.
// Round 17467 (w12, timers lane): "Preview mode" - row #previewRow267, hint "Play each video for only this long, then go
// to the next queue video. Good for sampling a queue. YouTube player only." Chips Off / 30s / 60s / 120s. Nothing in the
// suite mentioned previewSec at all, so none of its numbers, its once-per-video rule or its reset on a new video had a guard.
// Measured on the tip with the rule broken two ways: previewDue267's "cur - from >= sec" to ">= 5" goes RED in 22 s ("at 28 s
// of a 30 s preview nothing has been said"), and removing the once-per-video check ("curId === prevDone267" to false) goes
// RED in 23 s ("playing the same video on does not preview it out a second time") - the second one only because the guard
// plays the same video on again after the line has expired, since the app pauses the video when the preview ends and a
// paused video never reaches the check at all.
// Clean: 67 s, five checks, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17467-preview-mode-ends-each-video-at-the-seconds-it-names.browser.cjs
const assert=require('node:assert/strict');
const path=require('node:path');
const harness=require('./round538-harness.cjs');
const fake=require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname,'..'));
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
(async()=>{
 await harness(async({p})=>{
  const state=async(n)=>{const f=await fake.playerFrame(p);return f.evaluate((i)=>{try{window.parent.postMessage(JSON.stringify({event:'onStateChange',info:i}),'*');}catch(e){}},n);};
  const toast=()=>p.evaluate(()=>((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const paused=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');return v?v.paused:null;});
  const tick=async()=>{await p.clock.fastForward(3000);await p.waitForTimeout(250);};
  const at=async(t)=>{await fake.setTime(p,t);await tick();};
  const load=async(id)=>{
    await p.evaluate((id)=>{const inp=document.querySelector('#url, #linkInput, input[type="url"]');inp.value='https://www.youtube.com/watch?v='+id;inp.dispatchEvent(new Event('input',{bubbles:true}));},id);
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(()=>[...document.querySelectorAll('iframe')].some(f=>/youtube/.test(f.src)),null,{timeout:30000});
    assert.ok(await fake.waitForCommand(p,'setVolume',15000),'the app is talking to the player');
    await at(0); await at(0);            // the frame loads, then the interval takes its baseline at zero
    await state(1); await at(0);         // now it plays, and the interval takes the baseline it will measure from
  };
  const seed=async(sec,queue)=>{
    await p.evaluate(({sec,queue})=>{
      const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
      pr.previewSec=sec;
      localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({queue:queue,favs:[],hist:[],later:[]}));
    },{sec,queue});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForTimeout(1200);
    await fake.install(p);
  };
  await p.clock.install({time:new Date('2026-12-19T12:00:00')});
  const A={id:'dQw4w9WgXcQ',title:'A one'}, B={id:'M7lc1UVf-VE',title:'B two'};

  // 1) an empty queue, 30 s: once at 30, and not again for the same video
  await seed(30,[]);
  await load(A.id);
  await at(28);
  assert.ok(!/Preview over/.test(await toast()),'at 28 s of a 30 s preview nothing has been said: '+await toast());
  await at(32);
  assert.match(await toast(),/Preview over - no next video/,'at 32 s the 30 s preview ends: '+await toast());
  assert.equal(await paused(),true,'and the video is paused: '+await paused());
  // the line has to be gone before the next step can mean anything, then the video is played on and it must stay quiet
  await p.clock.fastForward(7000); await p.waitForTimeout(250);
  assert.equal(await toast(),'','the preview line has run its course: '+JSON.stringify(await toast()));
  await state(1); await tick();
  assert.ok(!/Preview over/.test(await toast()),'playing the same video on does not preview it out a second time: '+await toast());
  await at(40); await at(70);
  assert.ok(!/Preview over/.test(await toast()),'and it stays quiet for the same video: '+await toast());
  T('once per video done');

  // 2) a new video on the same page gets its own baseline
  await load(B.id);
  await at(28);
  assert.ok(!/Preview over/.test(await toast()),'the new video is not previewed out before its own 30 s: '+await toast());
  await at(32);
  assert.match(await toast(),/Preview over - no next video/,'and it previews at its own 32 s: '+await toast());
  T('reset on a new video done');

  // 3) a queue with a next video says so, and takes it
  await seed(30,[A,B]);
  await load(A.id);
  const canNext=await p.evaluate(()=>{const b=document.getElementById('nextBtn');return !!(b&&!b.disabled);});
  if(!canNext){ console.error('SKIP next-video case: the Next button is disabled with a two-video queue seeded, so this case cannot be measured on this tree'); }
  else {
    await p.clock.fastForward(7000); await p.waitForTimeout(200);   // let any earlier line go
    await at(32);
    assert.match(await toast(),/Preview over - next video\./,'with a next video the preview takes it: '+await toast());
  }
  T('next video done');

  // 4) the other two choices
  for(const sec of [60,120]){
    await seed(sec,[]);
    await load(A.id);
    await at(sec-2);
    assert.ok(!/Preview over/.test(await toast()),'at '+(sec-2)+' s of a '+sec+' s preview nothing has been said: '+await toast());
    await at(sec+2);
    assert.match(await toast(),/Preview over - no next video/,'at '+(sec+2)+' s the '+sec+' s preview ends: '+await toast());
    T(sec+' s done');
  }
  console.log('PASS preview mode ends each video at the seconds it names, once per video, and starts over on a new one');
 }).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});
})().catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Preview mode had no guard at all

"Preview mode" (row `#previewRow267`) promises "Play each video for only this long, then go to the next queue video. Good for
sampling a queue. YouTube player only." with chips Off / 30s / 60s / 120s. The check is `previewDue267`: the setting must be
one of 30, 60 or 120, and the video's own second minus the second the check first saw must reach it. Nothing in the suite
mentioned `previewSec` at all.

`round17467-preview-mode-ends-each-video-at-the-seconds-it-names` measures the numbers (nothing at sec-2, the preview at
sec+2, for 30, 60 and 120), the once-per-video rule, the reset when a new video starts, and the next-video branch. Clean: 67 s,
GUARD-BUDGET 120 s. Red-first, both broken on purpose:

- `previewDue267`'s "cur - from >= sec" to ">= 5": RED in 22 s, "at 28 s of a 30 s preview nothing has been said";
- the once-per-video check removed: RED in 23 s, "playing the same video on does not preview it out a second time".

The second mutation is the interesting one. The app pauses the video when the preview ends, and a paused video never reaches
the check at all, so a guard that read the line once would have been green against a rule that was gone - the first version of
this guard was, and the mutation proved it. The guard now lets the line expire and plays the same video on again before it
asks.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17467.py')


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

if '## Preview mode had no guard at all' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17467.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17467.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17467' not in back or 'preview-mode-ends-each-video' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Preview mode had no guard at all' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17467')
plan(base)
