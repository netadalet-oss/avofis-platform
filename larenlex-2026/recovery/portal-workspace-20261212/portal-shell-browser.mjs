import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host=process.env.PORTAL_HOST||'https://larenlex-is-platformu-kullanim-rehberi-ouo7u0huv.vercel.app';
assert(/^https:\/\/larenlex-is-platformu-kullanim-rehberi-[a-z0-9]+\.vercel\.app$/.test(host)||['https://avofis.com','https://www.avofis.com'].includes(host));
const dual=process.env.DUAL_HOME==='yes';
const browser=await chromium.launch({headless:true});
const uid='00000000-0000-4000-8000-000000000033';
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:393,height:873}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});
  let signed=false, writes=0, preference='none';
  await ctx.route('https://*.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url()),cors={'Access-Control-Allow-Origin':host,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':req.headers()['access-control-request-headers']||'apikey,authorization,content-type,accept,prefer'};
   const json=x=>route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify(x)});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   if(u.hostname!=='akigckpsktdxudumiwvm.supabase.co')return json([]);
   if(u.pathname==='/auth/v1/settings')return json({external:{email:true,google:false,phone:false},disable_signup:false});
   if(u.pathname==='/auth/v1/token'){signed=true;return json({access_token:'synthetic-only'});}
   if(u.pathname==='/auth/v1/user')return json({id:uid,email:'fixture@example.invalid',email_confirmed_at:'2026-12-11T00:00:00Z',is_anonymous:false});
   if(u.pathname==='/auth/v1/logout'){signed=false;return route.fulfill({status:204,headers:cors});}
   if(req.method()==='POST'&&u.pathname==='/rest/v1/avofis_intake'){writes++;return route.abort();}
   if(u.pathname.endsWith('/avofis_my_offer_status'))return json([]);
   if(u.pathname.endsWith('/avofis_phone_notice_my_preference'))return json(preference);
   if(u.pathname==='/rest/v1/avofis_intake')return json([]);
   return json([]);
  });
  const page=await ctx.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const visible=async(sel,want)=>{await page.locator(sel).waitFor({state:want?'visible':'hidden'});assert.equal(await page.locator(sel).isVisible(),want,sel);};
  const go=async path=>{const r=await page.goto(host+path,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200,path);await page.locator('#av-content').waitFor();await page.locator(dual&&path==='/'?'#tab-larenlex[aria-current=page]':'.av-nav [aria-current=page]').waitFor({state:'attached'});};
  const nav=async view=>{if(name==='mobile')await page.locator('#av-menu-toggle').click();await page.locator('.av-nav [data-av-view="'+view+'"]').click();await page.locator('.av-nav [data-av-view="'+view+'"][aria-current=page]').waitFor({state:'attached'});if(name==='mobile')assert.equal(await page.locator('#av-menu-toggle').getAttribute('aria-expanded'),'false');};
  await go('/');
  if(dual){
   assert.equal(await page.locator('[data-home-panel]:visible h1').count(),1);
   assert(await page.locator('#hukuk-konulari .front-priority-grid details').count()>0);
   assert.deepEqual(await page.locator('.dual-nav a[href*="admin.avofis.com"]').evaluateAll(links=>links.map(a=>[a.href,a.textContent.trim()])),[['https://admin.avofis.com/','Yetkili hukukçu / yönetici']]);
   await page.click('#tab-avwork');await visible('#home-avwork',true);await visible('#home-larenlex',false);
   assert.equal(await page.locator('[data-example-job]').count(),12);
   await page.click('#tab-larenlex');await visible('#home-larenlex',true);
  }else{
  assert.equal(await page.locator('main h1').count(),1);
  assert.equal(await page.locator('.av-card').count(),6);
  }
  assert.equal(await page.locator('iframe').count(),0);
  assert.equal(await page.locator('.av-nav a[href*="admin.avofis.com"]').count(),0);
  assert.equal(await page.locator('a[href="https://admin.avofis.com/"]').count(),1);
  assert(await page.locator('a[href="/portal-rehberi.html"]').count());
  if(name==='desktop'){const s=await page.locator('.av-sidebar').boundingBox(),m=await page.locator('#av-content').boundingBox();assert(s&&m&&m.x>=s.x+s.width&&m.width>850);}
  else{await visible('.av-sidebar',false);await page.locator('#av-menu-toggle').click();await visible('.av-sidebar',true);await page.keyboard.press('Escape');await visible('.av-sidebar',false);}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'horizontal overflow at home');
  await go('/profesyonel');
  const doc=await page.evaluate(()=>{window.__shellDoc='professional';return window.__shellDoc});
  await nav('opportunities');await visible('section[data-av-views=opportunities]',true);await visible('section[data-av-views=overview]',false);
  assert.equal(await page.evaluate(()=>window.__shellDoc),doc,'role navigation reloaded document');
  await nav('profile');await visible('section[data-av-views=profile]',true);await page.goBack();await visible('section[data-av-views=opportunities]',true);
  assert.equal(await page.locator('.av-nav a[href*="admin"]').count(),0);
  await go('/isveren');await nav('find');await visible('section[data-av-views=find]',true);await visible('section[data-av-views=request]',false);
  await nav('tracking');await visible('section[data-av-views=tracking]',true);
  await go('/basvuru?module=M04');if(dual){await visible('#intake-start',true);await visible('#auth-form',false);assert(await page.locator('#submit').isDisabled());}else await visible('#auth-form',true);await visible('#submit-panel',false);await visible('#offer-panel',false);
  await nav('offers');await visible('#auth-form',true);await visible('#offer-panel',false);
  await page.locator('#email').fill('fixture@example.invalid');await page.locator('#password').fill('Abc123');await page.locator('#login').click();
  await visible('#offer-panel',true);await visible('#submit-panel',false);await visible('#list-panel',false);
  assert(signed);assert.equal(await page.locator('#google-login').evaluate(x=>x.disabled),true);
  await page.evaluate(()=>window.__shellDoc='customer');
  await nav('applications');await visible('#list-panel',true);await visible('#offer-panel',false);
  await nav('new');if(dual){await page.click('#intake-start');assert(await page.locator('#submit').isDisabled());}await visible('#submit-panel',true);await page.locator('#subject').fill('Synthetic unsent draft');
  await nav('account');await visible('#password-change',true);await visible('#case-form',false);
  await nav('files');await visible('#case-form',true);await visible('#password-change',false);
  await nav('new');assert.equal(await page.locator('#subject').inputValue(),'Synthetic unsent draft');
  assert.equal(await page.evaluate(()=>window.__shellDoc),'customer','customer navigation lost session');
  if(dual)await nav('account');await page.locator('#logout').click();await visible('#submit-panel',false);await visible('#auth-form',true);assert(!signed);assert.equal(writes,0);
  // Separate document workbench; exercise navigation without any real personal database calls.
  await go('/formlar');await visible('[data-av-views=select]',true);await visible('[data-av-views=draft]',false);
  await page.evaluate(()=>window.__shellDoc='forms');await nav('draft');await visible('#preview',true);await visible('[data-av-views=select]',false);
  await nav('revision');await visible('#drafts',true);await visible('#preview',false);
  assert.equal(await page.evaluate(()=>window.__shellDoc),'forms');
  await go('/hizmet-katalogu');await visible('#query',true);assert.equal(await page.locator('#av-content h1').count(),1);
  await go('/hizmet-merkezi');await visible('#service-topics',true);
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log('PASS '+name+' role navigation, customer authentication gate and preserved session, isolated form steps, responsive width, zero real writes');
  await ctx.close();
 }
}finally{await browser.close();}
