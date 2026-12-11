import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host=process.env.CATALOG_HOST||'https://larenlex-is-platformu-kullanim-rehberi-36557fu7x.vercel.app';
assert(['https://larenlex-is-platformu-kullanim-rehberi-36557fu7x.vercel.app','https://avofis.com','https://www.avofis.com'].includes(host));
const expected={calisma:22,oturum:18,sosyal:32,vergi:32,konut:30,tuketici:39,banka:30,borc:17,aile:26,ticaret:30,sinir:96,sozlesme:35,ulasim:42,egitim:27,gumruk:11,veri:11,uyusmazlik:56};
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:393,height:873}]]){
 const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(30000);
 assert.equal((await p.goto(host+'/',{waitUntil:'domcontentloaded'})).status(),200);
 await p.locator('#avofis-operation-nav a[href="/hizmet-katalogu"]').click();
 await p.waitForFunction(()=>document.querySelectorAll('#results article').length===554);
 const ids=await p.locator('#results article').evaluateAll(nodes=>nodes.map(n=>n.dataset.service));assert.equal(new Set(ids).size,554);assert.equal(await p.locator('#results article a').count(),1108);
 assert.equal(await p.locator('#category option').count(),18);
 for(const [group,count] of Object.entries(expected)){
  await p.locator('#category').selectOption(group);await p.waitForFunction(n=>document.querySelectorAll('#results article').length===n,count);
 }
 await p.locator('#reset').click();await p.locator('#query').fill('P1/100');await p.waitForFunction(()=>Array.from(document.querySelectorAll('#results article')).some(e=>e.dataset.service==='P1/100'));
 await p.locator('[data-service="P1/100"] a').first().click();
 await p.waitForFunction(()=>document.querySelector('#service')?.value.startsWith('P1/100 — '));
 assert.equal(await p.locator('#submit-panel').isVisible(),false);
 await p.goto(host+'/hizmet-katalogu?group=sinir');await p.waitForFunction(()=>document.querySelectorAll('#results article').length===96);
 const first=await p.locator('#results article').first().getAttribute('data-service');await p.locator('#results article').first().locator('a').last().click();
 await p.waitForFunction(id=>document.querySelector('#service')?.value===id&&document.querySelectorAll('#form option').length>1,first);
 assert.equal(await p.locator('#save').isDisabled(),true);
 await p.goto(host+'/');await p.locator('button[data-go="services"]').first().click();await p.waitForURL(u=>u.pathname==='/hizmet-katalogu');
 await p.waitForFunction(()=>document.querySelectorAll('#results article').length===554);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');
 await p.goto(host+'/');const cross=p.locator('button[data-section="nl_eu_tr"]:visible').first();await cross.click();await p.locator('a[href="/hizmet-katalogu?group=sinir"]:visible').first().click();await p.waitForFunction(()=>document.querySelectorAll('#results article').length===96);
 console.log(JSON.stringify({name,groups:17,services:554,serviceLinks:1108,crossBorder:96,deepLinkForm:true,authenticatedSubmissionRequired:true,productionWrites:0}));
 await ctx.close();
 }
}finally{await browser.close();}
