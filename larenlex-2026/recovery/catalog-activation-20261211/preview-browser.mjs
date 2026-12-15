import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const host=process.env.CATALOG_HOST||'https://larenlex-is-platformu-kullanim-rehberi-anvcd932s.vercel.app';
assert(/^https:\/\/(?:larenlex-is-platformu-kullanim-rehberi-[a-z0-9]+\.vercel\.app|(?:www\.)?avofis\.com)$/.test(host));
const hidden=new Set(["P4/152","P4/154","P4/253","P4/254","P4/255","P4/256","P4/257","P4/258","P4/259","P4/260","P4/261","P4/262","P4/263","P4/264","P4/81","P4/82","P4/83","P4/84","P4/86","P4/87","P4/90","P3/51","P3/52","P3/53","P3/535","P3/54","P5/356","P5/357","P5/361","P5/364","P5/366","P4/294","P4/295","P4/296","P4/292","P4/293","P4/302","P4/330","P4/331","P4/332","P4/143","P4/145","P4/151","P4/140","P4/142","P4/153","P3/454","P3/460","P3/49","P3/50","P3/531","P3/533","P3/534","P3/56","P3/58","P3/64","P4/205"]);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
try {
 for(const width of [1440,393]){
 const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const response=p.waitForResponse(r=>r.url().includes('/rest/v1/ll_public_service_inventory')&&r.request().method()==='GET');
 await p.goto(host+'/hizmet-katalogu');
 const rows=await (await response).json();
 const expected=rows.filter(s=>!hidden.has(s.service_id)&&!s.service_name.trim().startsWith('<!--'));
 assert(expected.length>0);
 const cards=p.locator('#results [data-service]');
 await cards.first().waitFor({state:'attached'});
 const ids=async()=>cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.service).sort());
 assert.deepEqual(await ids(),expected.map(s=>s.service_id).sort());
 assert(await cards.evaluateAll(nodes=>nodes.every(n=>{
 const links=[...n.querySelectorAll('a')].map(a=>new URL(a.href));
 return links.some(u=>u.pathname==='/basvuru'&&u.searchParams.get('service')?.startsWith(n.dataset.service+' — '))&&links.some(u=>u.pathname==='/formlar'&&u.searchParams.get('service')===n.dataset.service);
 })));
 const parents=p.locator('#category-parent option:not([value=""])');
 assert.equal(await parents.count(),5);
 const seen=[];
 for(let i=0;i<5;i++){
 await p.selectOption('#category-parent',String(i));
 const groups=await p.locator('#category option:not([value=""])').evaluateAll(ns=>ns.map(n=>n.value));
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
 await p.fill('#query','P4/205');assert(!(await ids()).includes('P4/205'));
 assert.deepEqual(errors,[]);
 console.log({width,visible:expected.length,groups:seen.length});
 await ctx.close();
 }
}finally{await browser.close()}
