import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const host=process.env.CATALOG_HOST||'https://larenlex-is-platformu-kullanim-rehberi-ljas3n89j.vercel.app';
assert(/^https:\/\/(?:larenlex-is-platformu-kullanim-rehberi-[a-z0-9]+\.vercel\.app|(?:www\.)?avofis\.com)$/.test(host));
const rules=JSON.parse(fs.readFileSync('publication.json','utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
try {
 for(const width of [1440,393]){
 const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const response=p.waitForResponse(r=>r.url().includes('/services.json')&&r.request().method()==='GET');
 await p.goto(host+'/hizmet-katalogu');
 const rows=await (await response).json();
 const expected=Object.entries(rules).filter(([,r])=>r.status==='service').map(([service_id,r])=>({service_id,group_id:r.group,service_name:r.name}));
 assert.deepEqual(rows.map(x=>x.service_id).sort(),Object.keys(rules).filter(i=>rules[i].status!=='internal').sort());
 for(const row of rows){assert.equal(row.service_name,rules[row.service_id].name);assert.equal(row.parent,rules[row.service_id].parent);}
 assert(expected.length>0);
 const cards=p.locator('#results [data-service]');
 await cards.first().waitFor({state:'attached'});
 const ids=async()=>cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.service).sort());
 assert.deepEqual(await ids(),expected.map(s=>s.service_id).sort());
 assert(await cards.evaluateAll(nodes=>nodes.every(n=>{
 const links=[...n.querySelectorAll('a')].map(a=>new URL(a.href));
 return links.some(u=>u.pathname==='/basvuru'&&u.searchParams.get('service')?.startsWith(n.dataset.service+' — '))&&links.some(u=>u.pathname==='/formlar'&&u.searchParams.get('service')===n.dataset.service);
 })));
 assert.equal(await p.locator('#results > .ll-topic').count(),5);
 assert.equal(await p.locator('#results .nav-bounded-group').count(),0);
 await p.locator('.ll-topic > summary').first().click();
 await p.locator('.ll-topic[open] .catalog-category > summary').first().click();
 const firstPage=await p.locator('[data-service]:visible').first().getAttribute('data-service');
 await p.locator('.catalog-category[open] > .catalog-category-items > .ll-pager button').last().click();
 assert.notEqual(await p.locator('[data-service]:visible').first().getAttribute('data-service'),firstPage);
 await p.fill('#query','Kusur dağılımı ve ekspertiz');
 assert.deepEqual(await ids(),['P5/221']);
 assert.match(await p.locator('[data-service] h3').first().innerText(),/Kaza sonrası/);
 await p.click('#reset');
 const mainTitles=await p.locator('#results > .ll-topic > summary').allTextContents();
 assert.deepEqual(mainTitles,await p.locator('#category-parent option').allTextContents());
 const parents=p.locator('#category-parent option');
 assert.equal(await parents.count(),5);
 const seen=[];
 for(let i=0;i<5;i++){
 await p.selectOption('#category-parent',String(i));
 const groups=await p.locator('#category option').evaluateAll(ns=>ns.map(n=>n.value));
 assert(groups.length>0&&groups.length<=5);
 for(const group of groups){
 seen.push(group);await p.selectOption('#category',group);
 assert.deepEqual(await ids(),expected.filter(s=>s.group_id===group).map(s=>s.service_id).sort());
 }
 }
 assert.deepEqual(seen.sort(),[...new Set(rows.map(s=>s.group_id))].sort());
 await p.click('#reset');await p.fill('#query','P1/100');
 assert((await ids()).includes('P1/100'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await p.fill('#query','P4/205');assert.deepEqual(await ids(),['P4/205']);
 assert.match(await cards.first().innerText(),/BKR/);
 await p.fill('#query','P4/294');assert.deepEqual(await ids(),['P4/292']);
 await p.fill('#query','P1/16');assert(!(await ids()).includes('P1/16'));
 await p.fill('#query','AİHM');assert(await p.locator('#results a[href*="insanhaklari"]').count());
 assert(await p.locator('.public-groups > *').count()<=5);
 await p.goto(host+'/formlar?service=P4%2F254');
 await p.waitForFunction(()=>document.querySelector('#service')?.value==='P4/254'&&document.querySelectorAll('#form option').length>1);
 assert(await p.locator('#service option').count()<=5);
 await p.goto(host+'/#larenlex');
 await p.locator('.ll-finder input').first().waitFor();
 assert.equal(await p.title(),'AVOfis · LarenLex ve AvWork');
 assert.equal(await p.locator('link[rel="canonical"]').getAttribute('href'),'https://avofis.com/');
 assert.equal(await p.locator('meta[name=description]').getAttribute('content'),await p.locator('meta[property="og:description"]').getAttribute('content'));
 assert.equal(await p.locator('.ll-area').count(),5);assert.equal(await p.locator('a[href="mailto:netadalet@gmail.com"]').count(),2);
 assert.deepEqual(await p.locator('.desk-categories > details > summary strong').allTextContents(),mainTitles);
 for(const id of ['#home-larenlex','#home-avwork']) assert.doesNotMatch(await p.locator(id).textContent(),/netadalet@gmail|künye/i);
 assert.match(await p.locator('#ll-intro').innerText(),/AvWork/);
 assert.match(await p.locator('#ll-process').innerText(),/ön başvurunuzu gönderin/);
 assert.doesNotMatch(await p.locator('#ll-process').innerText(),/ödeme|ücret/i);
 const overview=p.locator('#home-larenlex > section');
 assert.deepEqual(await overview.evaluateAll(ns=>ns.map(n=>n.id)),['ll-intro','hukuk-konulari','ll-process','ll-agenda','ll-imprint']);
 const bounds=await overview.evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()));
 assert(bounds.every((b,i)=>b.height>0&&(!i||b.top>=bounds[i-1].bottom-1)));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 for(const item of await p.locator('.desk-categories > details').all()){
 await item.locator(':scope > summary').click();assert.equal(await p.locator('.desk-categories > details[open]').count(),1);
 assert(await item.locator('a:visible').count()>0);await item.locator(':scope > summary').click();
 }
 await p.locator('#ll-sources summary').click();assert.equal(await p.locator('#ll-sources a:visible').count(),4);
 console.log('overview',width,bounds.map(b=>Math.round(b.height)));
 await p.locator('.ll-finder input').first().fill('P4/254');await p.locator('.ll-finder button').first().click();
 await p.waitForURL(u=>u.pathname==='/hizmet-katalogu');
 await cards.first().waitFor({state:'attached'});assert.deepEqual(await ids(),['P4/254']);
 await p.goto(host+'/#avwork');
 await p.locator('#aw-market-query').waitFor();
 const count=()=>p.locator('[data-example-job]:visible').count();
 assert.equal(await count(),12);
 const save=p.locator('.aw-save').first();await save.click();
 await p.reload();await p.locator('.aw-tools button').last().click();
 assert.equal(await count(),1);
 await p.locator('[data-example-job]:visible .aw-save').click();assert.equal(await count(),0);
 await p.locator('.aw-tools button').first().click();
 await p.selectOption('.aw-tools select','az');
 const titles=await p.locator('[data-example-job] h3').allTextContents();
 assert.deepEqual(titles,[...titles].sort((a,b)=>a.localeCompare(b,'tr')));
 if(width<721)await p.click('.aw-filter-toggle');

 for(const key of ['family','level','place','mode','duration']){
 const field=p.locator('#aw-'+key);assert(await field.locator('option').count()<=5);
 await field.selectOption({index:1});const n=await count();assert(n>0&&n<12,key);await field.selectOption('');
 }
 await p.fill('#aw-market-query','kronolojisi');assert.equal(await count(),1);
 await p.click('#aw-listing-reset');assert.equal(await count(),12);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'AvWork overflow');
  const links=p.locator('[data-example-job] a[href*="topic="]');
 assert.equal(await links.count(),12);
 const href=await p.locator('[data-example-topic="contract"] a[href*="topic="]').getAttribute('href');
 await p.locator('[data-example-topic="contract"] details summary').click();
 await p.locator('[data-example-topic="contract"] a[href*="topic="]').click();
 const frame=p.frameLocator('#intake-frame');
 await frame.locator('#aw-brief').waitFor();
 assert.match(await frame.locator('#subject').inputValue(),/Ticari sözleşme/);
 await p.goto(host+href);
 await p.locator('#intake-start').click();
 await p.waitForSelector('#aw-brief');
 assert.match(await p.inputValue('#subject'),/Ticari sözleşme/);
 await p.fill('#request','Sentetik kapsam kontrolü');
 await p.selectOption('#aw-mode',{label:'Uzaktan'});
 await p.click('#aw-apply');
 await p.selectOption('#aw-mode',{label:'Yerinde'});
 await p.click('#aw-apply');
 const draft=await p.inputValue('#request');
 assert(draft.includes('Sentetik kapsam kontrolü')&&draft.includes('Yerinde')&&!draft.includes('Uzaktan'));
 assert.equal(draft.split('Beklenen çıktı').length,2);
 assert(await p.isDisabled('#submit'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'brief overflow');
 await p.goto(host+'/basvuru?module=M04');
 assert.equal(await p.locator('#aw-brief').count(),0);
 assert.deepEqual(errors,[]);
 console.log({width,visible:expected.length,groups:seen.length});
 await ctx.close();
 }
}finally{await browser.close()}
