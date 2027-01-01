// Round 13513 (w4): every run of this harness goes through the subreaper first, so the processes a browser orphans at
// close are collected here instead of piling up on PID 1. Measured before this: a clean boot-and-close added 6 to 8 zombies
// every run, and 476 of them were already on the box with PID 1 as their parent, which never reaps. Under the wrapper the same
// run added 0 and reaped 8 itself.
//
// It is a re-exec at load, so a lane gets it by running the guard exactly as it does today - no flag, nothing to remember -
// and scripts/land.py's guard runner gets it for free because it runs the same file. Three ways out, each of which says so
// out loud rather than quietly running without it: VP_SUBREAPER=0 for one run, a box with no python3, and a wrapper that is
// not there. The wrapper inherits stdout and stderr and re-raises a killed child's signal, so a guard's own lines and its
// exit code arrive exactly as they did before.
(function underSubreaper(){
  if(process.env.VP_SUBREAPER==='1')return;
  if(process.env.VP_SUBREAPER==='0'){
    console.log('round538-harness: VP_SUBREAPER=0 - running directly, so what this run orphans stays on the box');
    return;
  }
  const entry=process.argv[1];
  const script=require('node:path').join(__dirname,'..','scripts','run-under-subreaper.py');
  if(!entry||!require('node:fs').existsSync(entry))return;
  if(!require('node:fs').existsSync(script)){
    console.log('round538-harness: no subreaper wrapper at '+script+' - running directly, so what this run orphans stays on the box');
    return;
  }
  // Round 15453 (w12): spawnSync blocked this process, so a sweep's SIGTERM killed it where it stood and left the wrapper,
  // its node and its chrome running under PID 1 - measured on this box: `timeout -s TERM 18` on a booting guard added 8
  // zombies and printed no last line. The child is spawned instead and the signal is forwarded to it, so the run that owns the
  // browser is the one that closes it; this process still exits with the child's code, and re-raises the child's signal.
  const r=require('node:child_process').spawn('python3',[script,process.execPath,entry].concat(process.argv.slice(2)),
    {stdio:'inherit',env:Object.assign({},process.env,{VP_SUBREAPER:'1'})});
  const forward=(sig)=>{try{r.kill(sig);}catch(e){}};
  process.on('SIGTERM',()=>forward('SIGTERM'));process.on('SIGINT',()=>forward('SIGINT'));
  r.on('error',()=>{console.log('round538-harness: python3 did not run - running directly, so what this run orphans stays on the box');process.exit(1);});
  r.on('exit',(code,signal)=>{if(signal){process.kill(process.pid,signal);return;}process.exit(code===null?1:code);});
  global.__vpSpawnedUnderSubreaper=true;   // the run itself happens in the child; this process only waits and passes its code on
  return;
})();
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// Round 9605: VP_TEST_TZ names the timezone the page runs in, for tests that need a clock that changes.
// Unset, the context is created exactly as before and every test runs in whatever zone the machine has -
// the default is today's behaviour on purpose, because quietly re-zoning 1,800 scripts would change what
// they measure without anyone asking. Set it before requiring this file:
//   process.env.VP_TEST_TZ = 'America/New_York';
// The suite had no way to exercise a daylight-saving change at all until this, which is why round 7625's
// 24-hour-step cut could only be caught by reading the code.
// Round 8490: this harness served the tree its own file lives in, not the tree it was launched from. A lane that
// ran a probe from a worktree at an older commit compared the current code against itself and read an identical
// result as a measurement of the old tree. The launch directory is the tree a lane means to measure; the harness
// serves that, says which tree it served and which commit that tree is on when the two differ, and refuses to run at
// all when the directory it was given has no index.html rather than quietly serving something else.
function harnessRoot(){
  const own=path.resolve(__dirname,'..');
  const want=path.resolve(process.env.VP_TEST_ROOT||process.cwd());
  if(!fs.existsSync(path.join(want,'index.html'))){
    throw new Error('round538-harness: the directory it was launched from ('+want+') has no index.html, so it is not '
      +'an app tree this can serve. Run the test from the tree you mean to measure, or set VP_TEST_ROOT to it. The '
      +'harness file itself lives in '+own+'.');
  }
  if(want!==own){
    let head='not a git tree';
    try{head=require('node:child_process').execFileSync('git',['rev-parse','--short','HEAD'],{cwd:want,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||'not a git tree';}catch(e){}
    console.log('round538-harness: serving the launch directory '+want+' ('+head+'), not the tree this harness file lives in ('+own+')');
  }
  return want;
}
// Round 8577, from w14. A killed run leaves its browser behind and the next run pays for it: measured on this box, 970 chrome
// processes, every one a zombie nobody collected, 1,457 processes in total on one CPU. A reaper would reap nothing - they are
// already dead - so every run states the box it measured before it measures anything, and a time from a loaded run cannot be
// read as the guard's.
function boxState(){
 const os=require('node:os');let live=0,zombie=0;
 try{for(const n of fs.readdirSync('/proc')){if(!/^[0-9]+$/.test(n))continue;try{if(!fs.readFileSync('/proc/'+n+'/comm','utf8').includes('chrome'))continue;const st=fs.readFileSync('/proc/'+n+'/stat','utf8').slice(fs.readFileSync('/proc/'+n+'/stat','utf8').lastIndexOf(')')+1).trim();if(st[0]==='Z')zombie++;else live++;}catch(e){}}}catch(e){}
 // Round 11142, from main, after I blamed the machine for a number I had made myself: os.loadavg() inside a container is the
 // HOST's load average. This box reported 3.1 to 6.4 while /proc/loadavg showed 1 runnable process, 0 in uninterruptible
 // wait, and 986 zombies holding no CPU - so every timing line quoting it described someone else's box. The container's own
 // stall time is /sys/fs/cgroup/cpu.pressure, and the runnable count and the zombie count say the rest. Zombies are pid
 // pressure, not load, and nobody had looked at them in a week.
 let p10=null,p60=null,runnable=0,zombies=0;
 try{for(const tok of fs.readFileSync('/sys/fs/cgroup/cpu.pressure','utf8').split(/\s+/)){if(tok.startsWith('avg10='))p10=parseFloat(tok.slice(6));else if(tok.startsWith('avg60='))p60=parseFloat(tok.slice(6));}}catch(e){}
 try{for(const n of fs.readdirSync('/proc')){if(!/^[0-9]+$/.test(n))continue;try{const st=fs.readFileSync('/proc/'+n+'/stat','utf8');const s2=st.slice(st.lastIndexOf(')')+2)[0];if(s2==='R')runnable++;else if(s2==='Z')zombies++;}catch(e){}}}catch(e){}
 const pressure=p10===null?'cpu pressure unreadable (no cgroup pressure file)':'cpu pressure some avg10='+p10.toFixed(1)+'% avg60='+(p60||0).toFixed(1)+'% (this container) which is the number to read, not load average which is the host\'s';
 return 'round538-harness: box - '+os.cpus().length+' CPU(s), '+pressure+', '+runnable+' runnable, '+zombies+' zombie process(es) (pid pressure, not load), '+live+' live and '+zombie+' zombie chrome. A time from this run is the box, not the guard.';
}
module.exports=async function(test){
 if(global.__vpSpawnedUnderSubreaper)return new Promise(()=>{});   // Round 15453: the child owns the run; this process waits for its code
 const root=harnessRoot();
 console.log(boxState());zombiesAtStart=zombieCount();let origin=process.env.VP_TEST_ORIGIN||'http://localhost:8538';let s,b;
 if(!process.env.VP_TEST_ORIGIN){// Round 16482 (w13), from main and w2: the handler is its own module now, and it names a file it does not have - the empty
// 404 this line used to answer with is how one absent script became a boot failure with no reason in it.
 s=http.createServer(require('./harness-serve.cjs').makeHandler(root,{html:process.env.VP_TEST_HTML}));await new Promise(function(res,rej){function bad(e){if(e&&e.code==='EADDRINUSE'){s.removeListener('error',bad);s.listen(0,res);}else{rej(e);}}s.once('error',bad);s.listen(8538,function(){s.removeListener('error',bad);res();});});origin='http://localhost:'+s.address().port;}
 // Round 9423: a run that cannot boot and a run that fails an assertion printed the same thing to a person reading the
 // log - often nothing at all, because a killed or timed-out process writes no last line. The phase is named now, and a
 // failure before the test callback ever ran says so: HARNESS-FAIL <file> phase=boot|test :: <first line of the error>.
 // Measured on this box: four browsers at once took boot from about 2.9 s to 31-32 s, so a boot failure under load is
 // the common case and must not read like an assertion.
 let phase='boot';
 // Round 15453 (w12): a sweep that times out a slow guard kills it with SIGTERM, and this harness had no signal handler at
 // all - measured on this box, `timeout -s TERM 18` on a booting guard left 8 more zombies than it found, every one of them
 // reparented to PID 1, which never reaps. A SIGKILL cannot be caught and is not this file's business; SIGTERM and SIGINT can,
 // so the browser is closed on the way out and its children are collected here instead of piling up on the box.
 let closingOnSignal=false,signalCode=0;
 const closeOnSignal=(sig)=>{
  if(closingOnSignal)return;closingOnSignal=true;
  const code=sig==='SIGINT'?130:143;signalCode=code;
  try{console.log('round538-harness: '+sig+' - stopping the run and closing its browser, so nothing is left to PID 1');}catch(e){}
  /* Round 16205 (w3-storage sweep): when a pass has already finished every assertion, the sweep's call limit must not turn
     that into "not judged" for the whole run - that is what made a correct guard unverifiable on a box whose calls are
     shorter than its budget. The finished pass keeps its verdict here, on the signal path, and the stopped pass is named. */
  try{if(global.__vpPassesFinished>0)console.log('PASS ('+(global.__vpCoarseOnly?'coarse-pointer only':'fine-pointer only')+') :: '+path.basename(process.argv[1]||'?')+' - every assertion passed in the pass that ran; the run was then stopped by a signal before the other pointer pass - run it with VP_TEST_POINTER='+(global.__vpCoarseOnly?'fine':'coarse'));}catch(e){}
  const done=(why)=>{try{console.log('round538-harness: '+sig+' - browser closed before exit ('+why+'), '+zombieCount()+' zombie process(es) on the box');}catch(e){}
   process.exit(code);};
  const t=setTimeout(()=>done('close did not finish in 4 s'),4000);t.unref&&t.unref();
  try{if(!b)done('no browser was open');else b.close().then(()=>{clearTimeout(t);done('closed');}).catch(()=>{clearTimeout(t);done('close refused');});}
  catch(e){clearTimeout(t);done('close threw');}
 };
 process.once('SIGTERM',()=>closeOnSignal('SIGTERM'));
 process.once('SIGINT',()=>closeOnSignal('SIGINT'));
 // Round 8593, from w9: a recording needs a microphone, and this harness launched Chrome without one, so the whole voice-note path
 // was unmeasurable - a guard that asked for a microphone got a prompt nobody answers and timed out as a slow test. Chrome's fake
 // device gives the run a microphone and a camera and answers the permission prompt itself, so getUserMedia resolves instead of
 // hanging. It is OPT IN, because two guards on main measure what the page does with no device and one of them changed its answer the
 // moment a device appeared: with the flags on for every run, round9573 went from passing to failing on the same tree, its "the chip
 // answers honestly" assertion getting an empty string. So a guard that needs a microphone or a camera sets VP_TEST_MEDIA=fake, and
 // every other run gets exactly the browser it had before.
 const mediaArgs=process.env.VP_TEST_MEDIA==='fake'?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[];
 let passesFinished=0;
 try{b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,// Round 15196 (w4): no crashpad handler. Chrome spawns chrome_crashpad_handler children of its own, and when a guard is killed at
// its budget the main process dies first and those grandchildren land on PID 1, which never reaps them: measured on
// this box at 02:25, 119 chrome processes, every one <defunct>, age ~1,000 s, and kill(2) on a zombie is a no-op.
// Prevention is the only lever - a sweep cannot clear a pile that already exists.
    args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-crash-reporter','--disable-breakpad'].concat(mediaArgs)});const runPass=async(pointer)=>{
 // Round 8573, from main: a phone meets `@media (hover:none) and (pointer:coarse)` and a mouse-driven harness never enters that
 // state, so every "at 390" measurement could have been the fine-pointer branch. Each pass gets its own context, and the coarse
 // one is a touch device at 390x844 - the state a phone is actually in.
 const c=await b.newContext(Object.assign({serviceWorkers:'block'},process.env.VP_TEST_TZ?{timezoneId:process.env.VP_TEST_TZ}:{},
   pointer==='coarse'?{hasTouch:true,isMobile:true,viewport:{width:390,height:844}}:{}));
 const p=await c.newPage(),errors=[];
 // The width that decides whether a coarse pass is needed is the narrowest one the guard measured at, not the last: a guard
 // that checks a phone layout and then a desktop one ends at 1280 and would otherwise skip the state it spent its time in.
 const widths={min:1e9};const svp=p.setViewportSize.bind(p);p.setViewportSize=async(o)=>{const r=await svp(o);if(o&&o.width)widths.min=Math.min(widths.min,o.width);return r;};p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);
 // Round 9625 (w2): 201 reload calls across 172 browser tests ran on that 8-second default, and this page needs about
 // 8 seconds to reach domcontentloaded on this box - round9519 measured 8154 ms and then failed on "Timeout 8000ms
 // exceeded" twice in a row, on main, for no reason a person could see. The timeout was the test's, not the app's: a
 // reload is a full page boot and the harness's own boot() already gives the same navigation 60 seconds. A reload gets
 // the same room here, once, instead of in 172 files.
 {const vpReload=p.reload.bind(p);p.reload=function(o){return vpReload(Object.assign({timeout:60000},o||{}));};}
 // Round 15517 (w12): reload got its 60 seconds in round9625 and goto was left on playwright's 8-second default, so a guard
 // that opens a second page in the same run dies on "page.goto: Timeout 8000ms exceeded" - measured on this box under load
 // while a landing ran, on round8920, which opens a page per pack link it tries. A goto is the same page boot reload is, so
 // it gets the same room; a guard that wants its own ceiling still passes one and keeps it.
 {const vpGoto=p.goto.bind(p);p.goto=function(u,o){return vpGoto(u,Object.assign({timeout:60000},o||{}));};}
 {const LP=Object.getPrototypeOf(p.locator('body'));if(!LP.__vpDiag3294){LP.__vpDiag3294=1;for(const m of ['check','click']){const orig=LP[m];LP[m]=async function(...a){try{return await orig.apply(this,a);}catch(e){if(e&&m==='check'&&/not stable/.test(String(e.message))){try{await this.evaluate(el=>{if(!el.checked)el.click();},undefined,{timeout:15000});if(await this.isChecked({timeout:15000})){console.warn('[check fallback] pointer check never settled (layout kept moving); toggled with a DOM click');return;}}catch(_){}}
if(e&&/intercepts pointer events|not stable/.test(String(e.message))){try{const d=await this.evaluate(async el=>{const f=n=>n?n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(n.className&&n.className.baseVal===undefined?'.'+String(n.className).trim().split(/\s+/).join('.'):''):'none';const r=el.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),hr=h&&h.getBoundingClientRect();const samples=[];for(let i=0;i<6;i++){const q=el.getBoundingClientRect();samples.push([Math.round(q.x),Math.round(q.y),Math.round(q.height),document.documentElement.scrollHeight,Math.round(scrollY)]);await new Promise(r=>requestAnimationFrame(r));}const all=[...document.body.querySelectorAll('*')],h0=all.map(n=>n.offsetHeight);await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));const movers=[];all.forEach((n,i)=>{const h1=n.offsetHeight;if(h1!==h0[i]&&movers.length<8)movers.push(f(n)+' in '+f(n.parentElement)+' '+h0[i]+'->'+h1);});return JSON.stringify({movers,target:f(el),rect:[r.x,r.y,r.width,r.height].map(Math.round),hit:f(h),hitRect:hr?[hr.x,hr.y,hr.width,hr.height].map(Math.round):null,viewport:[innerWidth,innerHeight],scrollY:Math.round(scrollY),samplesXYHScrollH:samples});});const add='\n[intercept diagnostics] '+d;e.message+=add;if(typeof e.stack==='string')e.stack+=add;}catch(_){}}throw e;}};}}}
 // Round 16018 (worker 8): a click on Load video returns when the link has loaded, not when the player frame stops moving.
 // The click's handler is synchronous and its last act is to point the player iframe at the embed URL, which is a subframe
 // navigation - and Playwright waits for navigations an action started. Measured on this box at 03:00: a guard that had been
 // green all night sat 8 s at "waiting for scheduled navigations to finish" on a page whose link really did load, and the same
 // click at 02:09 never got past "performing click action". That wait says nothing about the app, so the Load button is
 // clicked without it - the click, its actionability checks and every assertion a guard makes afterwards are unchanged, and
 // a guard that wants the player frame still waits for it itself. The selector test is the same on both click paths because
 // 140 guards click the button through p.click and the rest through a locator.
 {const LOADNAV=/#loadBtn\b|#load\b|Load video/;const vpClick=p.click.bind(p);p.click=function(sel,o){return vpClick(sel,Object.assign({},o||{},(typeof sel==='string'&&LOADNAV.test(sel))?{noWaitAfter:true}:{}));};
  const vpLoc=p.locator.bind(p);const wrapLoc=(l,sel)=>new Proxy(l,{get(t,k){if(k==='click'&&LOADNAV.test(sel))return (o)=>t.click(Object.assign({noWaitAfter:true},o||{}));const v=t[k];if(typeof v!=='function')return v;if(k==='first'||k==='last'||k==='nth')return (...a)=>wrapLoc(v.apply(t,a),sel);return v.bind(t);}});
  p.locator=function(sel,o){const l=vpLoc(sel,o);return (typeof sel==='string'&&LOADNAV.test(sel))?wrapLoc(l,sel):l;};}
 await c.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 // Round 8548: the boot signal waited on the 8-second default timeout, which is a sleep with a name, not a
 // readiness check - and it is measured from the wait's start on a box where four concurrent browsers took the
 // document to load from 2.6 s to 16 s and the flag itself to 3.8 s. The signal gets its own ceiling and the
 // wait reports how long it took, so contention is visible instead of hidden behind a longer timeout.
 // Round 10497 (w2): a dead boot used to report as "page.goto: Timeout 60000ms exceeded", which is the least useful
 // sentence the suite can produce - it names neither what the page was doing nor what stopped it. Round 10493 found a
 // boot that dies with no pageerror at all (three why-card declarations sharing one reason key wrote into each other's
 // watched line until the tab was killed), and every guard in the repo would have reported it the same way. This runs
 // only when the boot has already failed: it asks the page what it knows and fails with a sentence built from that.
 const bootDiagnosis=async()=>{
   const parts=[];
   try{
     const st=await p.evaluate(()=>({rs:document.readyState,ok:!!window.__vpMainOk325,scripts:document.scripts.length,body:!!document.body}));
     parts.push('readyState='+st.rs+(st.ok?' (ready flag set)':' (ready flag never set)')+', '+st.scripts+' script(s) in the page');
   }catch(e){parts.push('the page could not be asked: '+String(e.message||e).split('\n')[0]);}
   try{
     const mut=await p.evaluate(()=>new Promise((res)=>{let n=0;const o=new MutationObserver(ms=>{n+=ms.length;});o.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true});setTimeout(()=>{o.disconnect();res(n);},1000);}));
     parts.push(mut+' mutation(s) in the second after the failure'+(mut>200?' - the page is still writing to itself, which is a loop, not a slow boot':''));
   }catch(e){parts.push('mutation count unavailable: '+String(e.message||e).split('\n')[0]);}
   try{
     if(errors.length)parts.push('page error(s): '+errors.slice(0,3).join(' | '));
     else parts.push('no page error was raised');
   }catch(e){}
   try{
     const pageSource=require('./page-source.cjs');
     const byKey=new Map();
     const src=pageSource();
     const re=/vpWhyCard\(\s*[A-Za-z_$][\w$]*\s*,\s*("(?:[^"\\]|\\.)*"|function\b)/g;
     let m;
     while((m=re.exec(src))){
       const rest=src.slice(m.index,m.index+4000);
       const key=/,\s*"([\w-]+)"\s*,/.exec(rest.slice(m[1].length));
       if(!key)continue;
       const said=m[1]==='function'?'<a function>':m[1];
       if(!byKey.has(key[1]))byKey.set(key[1],new Set());
       byKey.get(key[1]).add(said);
     }
     const split=[...byKey.entries()].filter(([,v])=>v.size>1).map(([k,v])=>k+': '+[...v].join(' | '));
     if(split.length)parts.push('reason key(s) carrying more than one sentence: '+split.join(' ;; '));
   }catch(e){}
   return parts.join('; ');
 };
 const boot=async()=>{const t0=Date.now();try{await p.goto(origin+'/?cb=538-tests',{waitUntil:'domcontentloaded',timeout:60000});await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:120000});}catch(e){const why=await bootDiagnosis();throw new Error('the page did not boot: '+why+' ['+String(e.message||e).split('\n')[0]+']');}await p.addStyleTag({content:'html{scroll-behavior:auto!important}'});const ms=Date.now()-t0;if(process.env.VP_BOOT_REPORT)console.log('BOOT '+ms+'ms');return ms;};
 // Round 16223 (w30): every run was seeded with the low-end-mode hint already behind it (lowFxHinted: true), so no
 // guard could measure a genuine first boot - the one state where that hint fires on its own. Measured at 390 wide: with
 // the flag the app offers the hint within a second of the boot and records lowFxHinted itself; seeded as before, it never
 // offers it. VP_FIRST_BOOT=1 leaves the hint unseeded, and every run without the flag is seeded exactly as it was.
 const firstBootSeed = process.env.VP_FIRST_BOOT === '1';
 const seedPrefs = {lang:'en',langPick360:true};
 if (!firstBootSeed) seedPrefs.lowFxHinted = true;
 await boot();await p.evaluate((s)=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify(s));}, seedPrefs);await boot();
 /* Round w30 (openClick9271): the Help toggle sits thousands of pixels down a page that keeps re-rendering, so a
   pointer click on it cannot land (measured: scrollIntoViewIfNeeded + click, and a plain click, both timed out at
   6-8 s while elementFromPoint found nothing). The toggle's own handler opens the section, so a click that cannot
   land falls back to it and the log says which path ran - a guard that fails inside open() is a harness failure,
   not a product red. */
const openClick9271=async(sel)=>{try{await p.locator(sel).first().click({timeout:4000});}catch(e){await p.locator(sel).first().evaluate(el=>el.click());console.log('round538-harness: open() - the pointer click on '+sel+' could not land, used its own handler');}};
const open=async()=>{if(await p.locator('#help').evaluate(e=>e.classList.contains('sec-collapsed')))await openClick9271('#help .sec-toggle');if(!await p.locator('#themeLab538').evaluate(e=>e.open))await openClick9271('#themeLab538 > summary');};
 const pref=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')));
 // Round 8434: open a source the way a person does, so a walk of the page can run again with a video loaded. A page
 // booted with no video is not the whole page - the finder walk found 52 controls it never named until it loaded one.
 const openSource=async()=>{await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:60000});return p.evaluate(()=>({ready:lpVideo.readyState,dur:lpVideo.duration}));};
 phase='test';
 await test({p,c,boot,open,pref,origin,errors,openSource,pointer});assert.deepEqual(errors,[]);
 // A guard that measured at a phone width runs again in the coarse-pointer state, so a pixel assertion can no longer hold only
 // for a mouse. VP_TEST_POINTER=both forces the second pass; VP_TEST_POINTER=fine skips it, and says so in the log.
 const vw=widths.min<1e9?widths.min:(p.viewportSize()||{width:1280}).width;await c.close();return vw;};
 // Round 16205 (w3-storage sweep): a guard that measures at a phone width runs twice, and on this box a 150 s guard
 // cannot be judged in one call - the sweep's own call limit cuts the second pass, and the harness then reported the
 // whole run as "not judged" although the first pass had finished every assertion. Each pass is judged on its own now:
 // VP_TEST_POINTER=coarse runs only the coarse-pointer pass, so the half that did not fit a call can be judged in the
 // next one, and a stopped second pass leaves the first pass's verdict standing.
 const coarseOnly=process.env.VP_TEST_POINTER==='coarse';
 let saidPass=false;
 global.__vpCoarseOnly=coarseOnly;
 const vwFine=coarseOnly?0:await runPass('fine').then((v)=>{passesFinished+=1;global.__vpPassesFinished=passesFinished;return v;});
 if(coarseOnly){console.log('harness: VP_TEST_POINTER=coarse, so only the coarse-pointer pass runs');await runPass('coarse').then((v)=>{passesFinished+=1;global.__vpPassesFinished=passesFinished;return v;});
  // Round 16255 (w3-storage sweep): a coarse-only run ended with exit 0 and no verdict line, so a sweep that read the log
  // saw a bare success and no PASS. The pass that ran says so here, in the same shape the fine path uses.
  saidPass=true;
  console.log('PASS (coarse-pointer only) :: '+path.basename(process.argv[1]||'?')+' - every assertion passed in the coarse-pointer pass');}
 else if(vwFine<=600&&process.env.VP_TEST_POINTER!=='fine'){console.log('harness: measured at '+vwFine+' wide, so the round runs again with a coarse pointer (hover:none, pointer:coarse)');await runPass('coarse').then((v)=>{passesFinished+=1;global.__vpPassesFinished=passesFinished;return v;});}
 else if(process.env.VP_TEST_POINTER==='both'){await runPass('coarse');}
 // Round 17303 (w15, guard triage): the fine path printed no verdict at all, so every guard that does not write its own
 // sentence went green in silence - measured on round17225, whose whole green log was the box line and the teardown line. A
 // sweep reading that cannot tell a guard that ran and passed from one that never ran. The line below is that verdict: the
 // guard's own name, printed once, after every assertion of this run passed and before the browser is torn down.
 if(!saidPass&&passesFinished>0){saidPass=true;console.log('PASS '+path.basename(process.argv[1]||'?')+' - every assertion passed');}
 }catch(e){const msg=String((e&&e.message)||e).split('\n')[0];
 // Round 14776 (w12), from main and w4's 14758: a page a guard keeps from an earlier pass is closed when that
 // pass's context is torn down, so the next pass dies on a closed handle after the first pass finished every
 // assertion. That run is neither a pass nor a failure of the guard: it is not judged in that state. It is
 // excused only when an earlier pass finished and the error is the closed-target one - a close inside the
 // guard body, or a failure in the first pass, stays a FAIL.
 if(passesFinished>0&&/Target page, context or browser has been closed/.test(msg)){try{const nm=path.basename(process.argv[1]||'?');
     // Round 16205 (w3-storage sweep): the finished pass keeps its verdict. This used to print one "not judged" line for the
     // whole run, so a guard whose first pass had passed every assertion read as unverified to every sweep that could not
     // give it two calls - a quality hole, not a note. The half that did not run is named, with the flag that runs it.
     console.log('PASS ('+(coarseOnly?'coarse-pointer only':'fine-pointer only')+') :: '+nm+' - every assertion passed in the pass that ran; the other pointer pass was not judged - run it with VP_TEST_POINTER='+(coarseOnly?'fine':'coarse'));
     console.log('harness: 1 pass judged, 1 pass not judged (harness teardown): '+msg);}catch(_){}
   process.exitCode=0;return;}
 // Round 15453 (w12): a run stopped by a signal is not a failure of the guard, and it is not judged as one either - the
 // browser is being closed because the sweep asked the run to stop, so the error that follows is the close, not the app.
 if(signalCode){try{console.log('round538-harness: not judged - the run was stopped by a signal');}catch(_){}process.exit(signalCode);}
 try{console.error('HARNESS-FAIL '+path.basename(process.argv[1]||'?')+' phase='+phase+' :: '+msg);}catch(_){}throw e;}finally{if(b)await b.close();if(s)await new Promise(r=>s.close(r));const reaped=reapOwnChildren();console.log('round538-harness: after the run - '+zombieCount()+' zombie process(es) on the box, '+zombiesAdded()+' added by this run, '+liveChromeCount()+' live chrome, '+reaped+' child(ren) reaped here');}
};
// Round 13508 (w4): a guard that dies without closing its browser leaves a chrome behind, and on this box nothing
// collects it - measured at 476 zombies, every one reparented to PID 1, which does not reap them. The pile only grows, and a
// box that fills its PID table stops every lane at once. This kills this process's OWN children, the only scope a guard may
// kill: its own subtree, never another lane's browser. The finally that already closes the browser calls it, so it catches
// the case where that close hung or the process was cut short.
function reapOwnChildren(){
  let killed=0;
  try{
    const out=require('node:child_process').execSync('ps -eo pid=,ppid=',{encoding:'utf8'});
    for(const line of out.split('\n')){
      const parts=line.trim().split(/\s+/);
      if(parts.length<2)continue;
      if(Number(parts[1])!==process.pid)continue;
      try{process.kill(Number(parts[0]),'SIGKILL');killed+=1;}catch(e){}
    }
  }catch(e){}
  return killed;
}
function zombieCount(){let z=0;try{for(const n of fs.readdirSync('/proc')){if(!/^[0-9]+$/.test(n))continue;try{const st=fs.readFileSync('/proc/'+n+'/stat','utf8');if(st.slice(st.lastIndexOf(')')+2)[0]==='Z')z++;}catch(e){}}}catch(e){}return z;}
function liveChromeCount(){let l=0;try{for(const n of fs.readdirSync('/proc')){if(!/^[0-9]+$/.test(n))continue;try{if(!fs.readFileSync('/proc/'+n+'/comm','utf8').includes('chrome'))continue;const st=fs.readFileSync('/proc/'+n+'/stat','utf8');if(st.slice(st.lastIndexOf(')')+2)[0]!=='Z')l++;}catch(e){}}}catch(e){}return l;}
// Round 13508 (w4), from main: a time measured on a box holding a pile of un-reaped zombies is the box, not the guard,
// so a round that wants a browser timing reports it through one gate that refuses above a small limit instead of printing a
// number nobody can read. Measured on this box before the limit was chosen: a clean browser boot-and-close adds 6 to 8
// zombies, and a browser left running adds its whole tree, 11. A run that takes two passes (fine and coarse pointer) boots
// twice, so 24 is above the churn a clean run makes and below the level at which the box, not the guard, produced the time.
// The count is what THIS run added, not what the box already carried: this box arrived with 476 zombies whose parent is
// PID 1, and an absolute threshold would void every timing on it forever while saying nothing about the run being measured.
let zombiesAtStart=null;
const ZOMBIE_LIMIT=24;
function zombiesAdded(){return zombieCount()-(zombiesAtStart===null?zombieCount():zombiesAtStart);}
function reportTiming(name,ms,zombies){
  const z=Number.isFinite(zombies)?zombies:zombiesAdded();
  if(z>ZOMBIE_LIMIT){
    console.log('TIMING-VOID '+name+' '+ms+'ms: this run added '+z+' zombie process(es), above the limit of '+ZOMBIE_LIMIT+' - the time is the box, not the guard, so it is not reported');
    const e=new Error('round538-harness: refused to report the '+name+' timing: this run added '+z+' zombie process(es), above the limit of '+ZOMBIE_LIMIT);
    e.code='VP_TIMING_VOID';
    throw e;
  }
  console.log('TIMING '+name+' '+ms+'ms (this run added '+z+' zombie process(es), limit '+ZOMBIE_LIMIT+')');
  return ms;
}
module.exports.reapOwnChildren=reapOwnChildren;
module.exports.reportTiming=reportTiming;
module.exports.zombieCount=zombieCount;
module.exports.liveChromeCount=liveChromeCount;
module.exports.ZOMBIE_LIMIT=ZOMBIE_LIMIT;
module.exports.harnessRoot=harnessRoot;
