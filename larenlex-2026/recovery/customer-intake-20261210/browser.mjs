import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host='https://larenlex-is-platformu-kullanim-rehberi-n9piccaiy.vercel.app';
const admin='https://admin.avofis.com/cases';
const browser=await chromium.launch({headless:true});
const id='00000000-0000-4000-8000-000000000002';
const fixtureEmail='synthetic@example.invalid';
try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900}});
 const page=await ctx.newPage();let writes=0,records=[];
 // All AVOfis Auth and private API requests intercepted: never write live customer data.
 await ctx.route('https://akigckpsktdxudumiwvm.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),cors={'Access-Control-Allow-Origin':host,'Access-Control-Allow-Headers':'apikey,authorization,content-type,prefer','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  const json=async data=>route.fulfill({status:200,contentType:'application/json',headers:cors,body:JSON.stringify(data)});
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(u.pathname==='/auth/v1/token'&&req.method()==='POST')return json({access_token:'synthetic_browser_token'});
  if(u.pathname==='/auth/v1/user')return json({id,email:fixtureEmail,email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false});
  if(u.pathname==='/rest/v1/avofis_intake'&&req.method()==='POST'){writes++;const d=req.postDataJSON();assert.equal(d.owner_id,id);assert.equal(d.module_code,'M18');assert.deepEqual(Object.keys(d).sort(),['id','owner_id','module_code','country','service_reference','subject','request_text'].sort());const row={...d,state:'RECEIVED',customer_message:'',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};records=[row];return json(records);}
  if(u.pathname==='/rest/v1/avofis_intake'&&req.method()==='GET'){assert.equal(u.searchParams.get('owner_id'),'eq.'+id);return json(records);}
  if(u.pathname==='/auth/v1/logout')return json({});
  return route.abort();
 });
 await page.goto(host+'/basvuru',{waitUntil:'domcontentloaded'});
 await page.locator('#topics a').first().waitFor();
 assert.equal(await page.locator('#topics a').count(),21);
 assert.equal(await page.locator('#submit-panel').isVisible(),false);
 for(const code of ['M14','M15','M23','M25'])assert.equal(await page.locator('#topics a[href*="module='+code+'"]').count(),0);
 await page.locator('#topics a[href*="module=M18"]').click();
 await page.locator('#module').waitFor({state:'attached'});
 await page.waitForFunction(()=>document.querySelector('#module').value==='M18');
 assert.equal(await page.locator('h1').textContent(),'Sınır ötesi işlem ve temsil');
 await page.locator('#email').fill(fixtureEmail);
 await page.locator('#password').fill('SyntheticOnly_123456');
 await page.locator('#login').click();
 await page.locator('#submit-panel').waitFor({state:'visible'});
 await page.locator('#country').selectOption('NL');
 await page.locator('#subject').fill('Synthetic acceptance only');
 await page.locator('#request').fill('Synthetic browser test; no actual client information.');
 await page.locator('#ack').check();
 await page.locator('#submit').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Başvurunuz alındı.'));
 assert.equal(writes,1);
 assert.equal(await page.locator('#records article').count(),1);
 assert.equal(await page.locator('#records').getByText('Synthetic acceptance only',{exact:true}).count(),1);
 assert.equal(await page.locator('#records').getByText('Alındı',{exact:true}).count(),1);
 await page.locator('#logout').click();
 await page.locator('#auth-form').waitFor({state:'visible'});
 assert.equal(await page.locator('#records article').count(),0);
 assert.equal(await page.locator('#list-panel').isVisible(),false);
 await page.goto(host+'/formlar',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#metrics,#serviceStats').count(),0);
 await page.waitForFunction(()=>document.querySelector('#service').options.length>550,{timeout:30000});
 console.log('PASS desktop: all 21 topics, private topics omitted, synthetic login/submission/receipt/tracking/logout, public form library with no metric DOM');
 await ctx.close();
 const mobile=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const p=await mobile.newPage();await p.goto(host+'/dosyalarim',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('h1').textContent==='Başvurularım');
 assert.equal(await p.locator('#submit-panel').isVisible(),false);assert.equal(await p.locator('#list-panel').isVisible(),false);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
 await p.goto(admin,{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);assert.equal(await p.getByText('İç işlem notu (müşteriye görünmez)').count(),0);
 console.log('PASS mobile: signed-out tracking layout, admin editor inaccessible');
 await mobile.close();
}finally{await browser.close();}
