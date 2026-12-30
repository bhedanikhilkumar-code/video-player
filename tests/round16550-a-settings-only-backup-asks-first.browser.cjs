/* Round (w6): a backup file that carries only settings skips the import dialog, so picking it switches the app's language
   and reloads it with no confirm step, while every other import promises "Nothing changes until you confirm." The dialog
   now appears for such a file and names the settings it would replace. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const only='/tmp/setonly-w6.json';
const rows='/tmp/setrows-w6.json';
const base={app:'video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},
  lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},
  ratings:{},dlHistory:[],bin:[],unreadable:false};
fs.writeFileSync(only, JSON.stringify(Object.assign({},base,{settings:{prefs:{lang:'hi'}}})));
fs.writeFileSync(rows, JSON.stringify(Object.assign({},base,{queue:[{id:'imp1abcdefg',title:'Imported queue row'}]})));
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async()=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'own1abcdefg',title:'My own row'}]}));});
    const p=await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const lang=(p)=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').lang||'';}catch(e){return 'x';}});
  const dlgText=(p)=>p.evaluate(()=>{const d=document.getElementById('vpAskBg'); return d&&!d.hidden?d.textContent.replace(/\s+/g,' ').trim():'';});
  const clickIn=(p,re)=>p.evaluate((src)=>{const d=document.getElementById('vpAskBg'); if(!d)return false;
    const b=[...d.querySelectorAll('button')].find(x=>new RegExp(src).test((x.textContent||'').trim())); if(!b)return false; b.click(); return true;},re.source);
  const waitDlg=(p)=>p.waitForFunction(()=>{const d=document.getElementById('vpAskBg');return !!(d&&!d.hidden);},null,{timeout:8000}).then(()=>true).catch(()=>false);
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,240)); fail++; } };
  try{
    // A: a settings-only file asks first, and Cancel changes nothing
    {
      const {ctx,p}=await mk();
      await p.setInputFiles('#libImportFile',only);
      const asked=await waitDlg(p);
      const d=asked?await dlgText(p):'';
      const lNow=await lang(p);
      check('a settings-only file asks before it changes anything', asked, 'no dialog appeared; language is '+lNow);
      check('the dialog names the settings it would replace', /replaces this device's settings/.test(d), d);
      check('the language is still English while the question is up', lNow==='en', 'lang '+lNow);
      const cancelled=asked?await clickIn(p,/^Cancel$/):false;
      await p.waitForTimeout(2500);
      const lAfter=await lang(p);
      check('Cancel leaves the language alone', lAfter==='en', 'lang '+lAfter+' cancelled='+cancelled);
      await ctx.close();
    }
    // B: confirming applies them, and the line says what happened
    {
      const {ctx,p}=await mk();
      await p.setInputFiles('#libImportFile',only);
      const asked=await waitDlg(p);
      const ok=asked?await clickIn(p,/^Import$/):false;
      await p.waitForTimeout(3500);
      await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000}).catch(()=>{});
      await p.waitForTimeout(1200);
      const l=await lang(p);
      const line=await p.evaluate(()=>((document.getElementById('libBackupMsg')||{}).innerText||'').replace(/\s+/g,' ').trim());
      check('confirming the settings file applies it', ok && l==='hi', 'lang '+l+' clicked='+ok);
      check('the result line still says what the import did', line.length>0, line);
      await ctx.close();
    }
    // C: a rows-only file is unchanged and makes no claim about settings
    {
      const {ctx,p}=await mk();
      await p.setInputFiles('#libImportFile',rows);
      const asked=await waitDlg(p);
      const d=asked?await dlgText(p):'';
      check('a rows-only file still asks', asked && /Queue \+1/.test(d), d);
      check('a rows-only file says nothing about settings', !/replaces this device's settings/.test(d), d);
      const ok=asked?await clickIn(p,/^Import$/):false;
      await p.waitForTimeout(2200);
      const q=await p.evaluate(()=>{try{return (JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map(r=>r.title);}catch(e){return [];}});
      check('the row still lands', ok && q.join('|')==='My own row|Imported queue row', q.join('|'));
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
