/* Round 17668 (w3-storage): an old backup that carries no ratings, moments or notes is imported, not refused, and the
   keys the file does not carry are left alone on the device. Measured at 390x844 on the tip: a device holding a rating
   of 4 and one moment on vid00000002, importing the app's own export with ratings, moments and notes stripped, ended
   with the same rating, the same moment and the same note, and the card said "Nothing new was added to your lists -
   this library already held every row in that file." Nothing pinned it. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;
    localStorage.setItem('vp-tour.v1','1');
    if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({queue:[{id:'vid00000001',title:'Q1',t:1}],favs:[],later:[],hist:[],pls:[]}));
    if(!localStorage.getItem('vp-notes.v1'))localStorage.setItem('vp-notes.v1',JSON.stringify({vid00000002:'note F1'}));
    if(!localStorage.getItem('vp-rate.v1'))localStorage.setItem('vp-rate.v1',JSON.stringify({vid00000002:4}));
    if(!localStorage.getItem('vp-marks.v1'))localStorage.setItem('vp-marks.v1',JSON.stringify({vid00000002:[{t:5,label:'mk'}]}));});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(1300);
  const tryEval=async(fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const state=()=>tryEval(()=>{const n=JSON.parse(localStorage.getItem('vp-notes.v1')||'{}');const r=JSON.parse(localStorage.getItem('vp-rate.v1')||'{}');const m=JSON.parse(localStorage.getItem('vp-marks.v1')||'{}');
    return {notes:Object.keys(n).length,rate:r,marks:Object.keys(m).length,q:(JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map((x)=>x.title)};});
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const before=await state();
    const dlP=p.waitForEvent('download',{timeout:15000}).catch(()=>null);
    await tryEval(()=>{const b=document.getElementById('libExport');if(b)b.click();return 1;});
    const dl=await dlP;
    if(!dl){check('the backup file was written',false,'no download');throw new Error('no backup');}
    const raw=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    let removed=0;
    const strip=(o)=>{if(!o||typeof o!=='object')return;for(const k of Object.keys(o)){if(/rate|mark|moment|note/i.test(k)){delete o[k];removed++;}else if(typeof o[k]==='object')strip(o[k]);}};
    strip(raw);
    const old='/tmp/gh17668-old.json';fs.writeFileSync(old,JSON.stringify(raw));
    check('the stripped file really carries no ratings, moments or notes',removed>=3,String(removed));
    await p.setInputFiles('#libImportFile',old);
    let clicked=0;
    for(let i=0;i<40;i++){clicked=await tryEval(()=>{const d=document.getElementById('vpAskBg');if(!d||!d.offsetWidth)return 0;const b=[...d.querySelectorAll('button')].find((x)=>/import/i.test(String(x.textContent)));if(b){b.click();return 1;}return 0;});if(clicked===1)break;await p.waitForTimeout(200);}
    check('an old backup asks to be imported rather than being refused',clicked===1,String(clicked));
    let line='';
    for(const end=Date.now()+10000;Date.now()<end;){line=await tryEval(()=>String((document.getElementById('libBackupMsg')||{}).textContent||'').trim());if(line)break;await p.waitForTimeout(200);}
    check('the card answers instead of staying silent',!!line,String(line));
    check('the card does not call the old file unreadable',!/could not be read|use a backup file made by this app/i.test(String(line)),String(line));
    const after=await state();
    check('the rating the file did not carry is still on the device',JSON.stringify(after.rate)===JSON.stringify(before.rate),JSON.stringify(after.rate)+' vs '+JSON.stringify(before.rate));
    check('the moment the file did not carry is still on the device',after.marks===before.marks,after.marks+' vs '+before.marks);
    check('the note the file did not carry is still on the device',after.notes===before.notes,after.notes+' vs '+before.notes);
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
