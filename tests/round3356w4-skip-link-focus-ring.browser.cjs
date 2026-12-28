const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const lum=c=>{const v=c.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2];};
const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);};
const rgb=s=>{const m=String(s).match(/[\d.]+/g);return m?m.slice(0,3).map(Number):null;};
// The ring sits 2px outside the link's border, so what it has to stand out from is
// whatever paints behind the link there: the first solid ancestor background.
const ring=()=>p.evaluate(()=>{
 const a=document.getElementById('skipLink');
 if(!a)return null;
 a.focus();
 const s=getComputedStyle(a);
 const bgOf=e=>{let n=e;while(n){const c=(String(getComputedStyle(n).backgroundColor).match(/[\d.]+/g)||[]).map(Number);
  if(c.length>=3&&(c.length<4||c[3]>0.9))return c.slice(0,3);n=n.parentElement;}return [255,255,255];};
 const r=a.getBoundingClientRect();
 return {style:s.outlineStyle,width:parseFloat(s.outlineWidth),color:s.outlineColor,
  bg:bgOf(a.parentElement||document.body),focused:document.activeElement===a,
  onScreen:r.top>=0&&r.top<60&&r.width>40&&r.height>20};
});
const check=async(tag,theme,min)=>{
 if(theme)await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 await p.waitForTimeout(250);
 const r=await ring();
 assert.ok(r,'the skip link is on the page');
 assert.equal(r.focused,true,'the skip link takes focus ('+tag+')');
 assert.ok(r.onScreen,'the focused skip link slides into view ('+tag+')');
 assert.notEqual(r.style,'none','the focused skip link draws a focus ring ('+tag+')');
 assert.ok(r.width>=2,'the focus ring is at least 2px thick ('+r.width+'px, '+tag+')');
 const fg=rgb(r.color);
 assert.ok(fg,'the ring colour parses ('+r.color+')');
 const cr=ratio(fg,r.bg);
 assert.ok(cr>=min,'the skip link focus ring stands out from what is behind it: '+cr.toFixed(2)+':1, needs '+min+':1 ('+tag+', ring '+fg.join(',')+' on '+r.bg.join(',')+')');
 return cr;
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(400);
await p.evaluate(()=>{const a=document.activeElement;if(a&&a.blur)a.blur();document.documentElement.setAttribute('data-theme','light');window.scrollTo(0,0);});
await p.waitForTimeout(200);
// First thing a keyboard user meets: one Tab from the top of the page.
await p.keyboard.press('Tab');
const first=await p.evaluate(()=>document.activeElement?document.activeElement.id:'');
assert.equal(first,'skipLink','the skip link is the first stop on the keyboard tab order');
const light=await check('light theme',null,3);
const dark=await check('dark theme','dark',3);
// The ring follows the accent colour like every other focus ring in the app.
await p.evaluate(()=>{document.documentElement.setAttribute('data-theme','light');document.documentElement.setAttribute('data-accent','blue');});
await p.waitForTimeout(300);
const accented=await ring();
const accentRing=await p.evaluate(()=>{const b=document.getElementById('palBtn');if(!b)return null;b.focus();return getComputedStyle(b).outlineColor;});
await p.evaluate(()=>document.documentElement.removeAttribute('data-accent'));
assert.ok(accentRing,'another control still draws a focus ring with an accent picked');
assert.equal(rgb(accented.color).join(','),rgb(accentRing).join(','),'the skip link ring uses the same accent as the rest of the app (skip '+accented.color+' vs '+accentRing+')');
await p.evaluate(()=>document.documentElement.removeAttribute('data-theme'));
assert.deepEqual(errors,[]);
console.log('PASS skip link focus ring is visible on both themes (light '+light.toFixed(2)+':1, dark '+dark.toFixed(2)+':1)');
});
