import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=process.env.MENU_OUT;await fs.mkdir(dir,{recursive:true});
const b=await chromium.launch({headless:true});
try{
 const ctx=await b.newContext({viewport:{width:1440,height:1000}});
 await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const p=await ctx.newPage();const response=await p.goto('https://avofis.com/',{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
 const html=await response.text();
 // Do not preserve an accidental published credential.
 assert(!/(?:sb_secret_|sk_live_|whsec_)[A-Za-z0-9_-]{12,}|postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/i.test(html),'Potential credential marker: no artifact');
 await fs.writeFile(dir+'/public-index-response.html',html);
 const items=await p.evaluate(()=>Array.from(document.querySelectorAll('a,button,[role="button"],[onclick],[aria-disabled],summary,nav [tabindex]')).map(e=>({tag:e.tagName,id:e.id,text:(e.innerText||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,200),href:e.getAttribute('href'),onclick:e.getAttribute('onclick')?.slice(0,160)??null,disabled:e.hasAttribute('disabled')||e.getAttribute('aria-disabled')==='true',visible:!!(e.getClientRects().length),className:typeof e.className==='string'?e.className.slice(0,120):''})));
 const headings=await p.evaluate(()=>Array.from(document.querySelectorAll('h1,h2,h3,h4')).map(e=>({id:e.id,text:e.textContent.trim().slice(0,180)})));
 const doc={scope:'Anonymous public rendered DOM only; not original source; no authenticated/private reads',sha256:createHash('sha256').update(html).digest('hex'),htmlBytes:Buffer.byteLength(html),items,headings};
 await fs.writeFile(dir+'/public-menu-inventory.json',JSON.stringify(doc,null,2));
 console.log(JSON.stringify({htmlBytes:doc.htmlBytes,items:items.length,visible:items.filter(x=>x.visible).length,disabled:items.filter(x=>x.disabled).length,headings:headings.length}));
 await ctx.close();
}finally{await b.close();}
