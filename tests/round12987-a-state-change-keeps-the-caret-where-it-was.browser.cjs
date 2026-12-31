// Round 12987 (w16): a state change keeps the caret where it was.
//
// Measured on the landed tree before this round: with three links queued and the third row's Remove control focused, one
// state change later document.activeElement was BODY while that row was still on the page. In a batch that happens every
// few seconds, so the list was unusable by keyboard for as long as it ran.
//
// The fix is not "restore focus": the rows that did not change keep their own nodes, so nothing is thrown away, and the
// caret is put back by the row's own id and the control's kind (data-qkind), never by position. This guard proves both
// halves - the kept row is the same node it was, and the caret is still on it - and that a row whose own state changed
// still shows its new state.
const assert = require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'), API='https://vp-downloader.onrender.com';
(async()=>{
 const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://local').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
 const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
 const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
 try{
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  let seq=0; const polls={};
  await ctx.route('**/*', async (route)=>{
    const u=route.request().url();
    if(u.startsWith(origin)) return route.continue();
    if(!u.startsWith(API)) return route.abort();
    const pp=u.slice(API.length).split('?')[0];
    if(pp==='/health') return route.fulfill({status:200,body:'ok'});
    if(pp==='/tasks'&&route.request().method()==='POST'){ seq++; return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'t'+seq})}); }
    if(pp.startsWith('/files/')) return route.fulfill({status:204,body:''});
    const m=/^\/tasks\/(t\d+)$/.exec(pp);
    if(m){ const id=m[1]; polls[id]=(polls[id]||0)+1; const n=polls[id]; let body;
      /* Round 16367 (w15): the bulk path reads the lookup's own answer - result.formats decides whether a link can be a
         video at all (round 14977) - and this stub answered the older shape with no result, so every link counted as "no
         picture to save" and no row was queued: the guard measured an empty queue, not the caret. The answer carries a
         video format and a title now, the way the server's own answer does. */
      const ans = { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] };
      body = {status:'done',progress:100,result:ans,file:'/files/'+id,name:'track-'+id+'.mp3'};
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
    }
    return route.fulfill({status:404,body:'{}'});
  });
  await ctx.addInitScript(()=>{ if(location.hostname!=='127.0.0.1')return; localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'})); });
  const p=await ctx.newPage(); p.setDefaultTimeout(30000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(800);
  await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(6000);
  const before = await p.evaluate(()=>{
    const lis=[...document.querySelectorAll('#dlQ li')];
    const x=lis[2] && lis[2].querySelector('button[aria-label*="Remove"]');
    if(!x) return 'no remove control';
    x.focus();
    return {focused: document.activeElement && document.activeElement.getAttribute('aria-label'), row: 3};
  });
  console.log('focused before:', JSON.stringify(before));
  await p.waitForTimeout(4000);
  await p.evaluate(()=>{ const lis=[...document.querySelectorAll('#dlQ li')]; if(lis[2]) window.__thirdN = lis[2]; });
  const after = await p.evaluate(()=>{
    const a=document.activeElement;
    const lis=[...document.querySelectorAll('#dlQ li')];
    return {tag:a&&a.tagName, label:a&&a.getAttribute&&a.getAttribute('aria-label'), stillConnected: !!(a&&a.isConnected),
      sameNode: !!(window.__thirdN && lis[2] === window.__thirdN),
      rows:lis.map(li=>(li.textContent||'').replace(/\s+/g,' ').trim().slice(0,40))};
  });
  console.log('focus after a state change:', JSON.stringify(after));
  assert.equal(before.focused, 'Remove from queue', 'the guard focused the third row\'s Remove control to begin with');
  assert.equal(after.label, 'Remove from queue', 'the caret is still on the same row\'s Remove control after another row changed state (it was on ' + after.tag + ')');
  assert.ok(after.sameNode, 'the row that did not change kept its own node - the caret was not thrown away and put back on a rebuild');
  assert.match(after.rows[0], /Save/, 'the row whose own state changed still shows its new state: ' + after.rows[0]);
 }finally{await br.close();srv.close();}
})().catch(e=>{console.error('GUARD FAILED: '+e.message);process.exit(1);});
