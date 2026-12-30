/* Round (w6): the Copy backup line said only that a copy happened, so the screen never matched what was on the clipboard -
   the download line beside it counts the same file. The line names the rows and the settings it carries, and the clipboard
   text itself must stay exactly what the app built. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async(lib)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript((L)=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify(L));},lib);
    const p=await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const copy=async(p)=>{
    await p.evaluate(()=>{const b=document.getElementById('libCopyBackup'); if(b)b.click();});
    await p.waitForTimeout(1300);
    const line=await p.evaluate(()=>((document.getElementById('libBackupMsg')||{}).innerText||'').replace(/\s+/g,' ').trim());
    let txt='';
    try{ txt=await p.evaluate(async()=>await navigator.clipboard.readText()); }catch(e){ txt=''; }
    let d=null; try{ d=JSON.parse(txt); }catch(e){}
    return {line,d,txt};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,240)); fail++; } };
  try{
    // A: an empty library
    {
      const {ctx,p}=await mk({hist:[],favs:[],later:[],queue:[]});
      const r=await copy(p);
      check('the copy still reports that it copied', /Backup copied - paste it anywhere to keep it safe\./.test(r.line), r.line);
      check('an empty library reads as empty, not as a filled one', /0 queued, 0 favourites, 0 playlists/.test(r.line), r.line);
      check('the line still says the file carries settings', /Settings included\./.test(r.line), r.line);
      check('the clipboard still holds this app\'s backup', !!r.d && typeof r.d.app==='string' && r.d.app.indexOf('video-player')>=0 && Array.isArray(r.d.queue), (r.d&&r.d.app)||r.txt.slice(0,60));
      check('the clipboard matches the counts on the line', !!r.d && r.d.queue.length===0 && Object.keys(r.d.favourites||{}).length===0, r.d?JSON.stringify(r.d.queue):'');
      await ctx.close();
    }
    // B: one queue row and one favourite - the line follows the file
    {
      const {ctx,p}=await mk({hist:[],favs:[{id:'fav1abcdefg',title:'A favourite'}],later:[],queue:[{id:'own1abcdefg',title:'My own row'}]});
      const r=await copy(p);
      check('one row and one favourite are named as they are', /1 queued, 1 favourite, 0 playlists/.test(r.line), r.line);
      check('the clipboard holds the same one row', !!r.d && r.d.queue.length===1 && (r.d.queue[0]||{}).id==='own1abcdefg', r.d?JSON.stringify(r.d.queue):'');
      check('the clipboard holds the same one favourite', !!r.d && Object.keys(r.d.favourites||{}).length===1, r.d?JSON.stringify(r.d.favourites):'');
      check('the settings sentence is there because the file carries them', /Settings included\./.test(r.line) && !!r.d && !!r.d.settings, r.line);
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
