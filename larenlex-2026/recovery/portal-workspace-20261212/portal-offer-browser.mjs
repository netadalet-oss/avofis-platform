import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const host=process.env.OFFER_HOST||'https://larenlex-is-platformu-kullanim-rehberi-360k16yct.vercel.app';
assert(['https://larenlex-is-platformu-kullanim-rehberi-360k16yct.vercel.app','https://avofis.com','https://www.avofis.com'].includes(host));
const browser=await chromium.launch({headless:true});
const uid='00000000-0000-4000-8000-000000000033',rid='00000000-0000-4000-8000-000000000044',code='USR-'+'A'.repeat(24);
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:393,height:873}]]){
 const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});
 let phase='OFFERED',answers=null,submitted=0,messages=[],signed=false,preference='none';
 const cors={'Access-Control-Allow-Origin':host,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'apikey,authorization,content-type,accept,prefer'};
 await ctx.route('https://*.supabase.co/**',async route=>{
 const req=route.request(),u=new URL(req.url()),json=x=>route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify(x)});
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...cors,'Access-Control-Allow-Headers':req.headers()['access-control-request-headers']||cors['Access-Control-Allow-Headers']}});
 if(u.hostname!=='akigckpsktdxudumiwvm.supabase.co')return route.abort();
 if(u.pathname==='/auth/v1/settings')return json({external:{email:true},disable_signup:false});
 if(u.pathname==='/auth/v1/token'){signed=true;return json({access_token:'synthetic-only'});}
 if(u.pathname==='/auth/v1/user'){assert(signed);return json({id:uid,phone:'+31600000000',phone_confirmed_at:'2026-12-11T00:00:00Z',is_anonymous:false});}
 if(u.pathname==='/auth/v1/logout'){signed=false;return route.fulfill({status:204,headers:cors});}
 assert(signed);
 if(u.pathname==='/rest/v1/avofis_intake'&&req.method()==='GET')return json([]);
 if(u.pathname==='/rest/v1/avofis_intake'&&req.method()==='POST'){submitted++;return json([{...req.postDataJSON(),state:'RECEIVED'}]);}
 if(u.pathname.endsWith('/avofis_phone_notice_my_preference'))return json(preference);
 if(u.pathname.endsWith('/avofis_phone_notice_preference')){const b=req.postDataJSON();assert(['none','sms','whatsapp'].includes(b.p_channel));preference=b.p_channel;return json(true);}
 if(u.pathname.endsWith('/avofis_my_offer_status'))return json([{intake_id:rid,subject:'Synthetic offer',phase,rejection_reason:''},{intake_id:'00000000-0000-4000-8000-000000000045',subject:'Synthetic refusal',phase:'REJECTED',rejection_reason:'Outside scope'}]);
 if(u.pathname.endsWith('/avofis_offer_open')){const b=req.postDataJSON();return json(b.p_code===code?{id:rid,phase,version:1,decision:'Synthetic approved scope',amount_cents:1234,fields:['Name','Information'],answers,messages,test_number:null}:null);}
 if(u.pathname.endsWith('/avofis_offer_form')){const b=req.postDataJSON();assert.equal(b.p_code,code);assert.equal(b.p_version,1);assert.deepEqual(b.p_answers,['Fixture name','Fixture info']);answers=b.p_answers;phase='FORM_READY';return json(true);}
 if(u.pathname.endsWith('/avofis_offer_message')){const b=req.postDataJSON();assert.deepEqual(Object.keys(b).sort(),['p_body','p_code']);assert.equal(b.p_code,code);messages.push({sender:'CUSTOMER',body:b.p_body});return json(true);}
 return route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(20000);const nav=async view=>{if(name==='mobile')await p.locator('#av-menu-toggle').click();await p.locator('.av-nav [data-av-view="'+view+'"]').click();await p.locator('.av-nav [data-av-view="'+view+'"][aria-current=page]').waitFor({state:'attached'});};await p.goto(host+'/basvuru?module=M04',{waitUntil:'domcontentloaded'});
 assert.equal(await p.locator('#otp-channel option[value="sms"]').count(),1);
 assert.equal(await p.locator('#otp-channel option[value="sms"]').evaluate(option=>option.disabled),true);
 assert.equal(await p.locator('#notice-preference option[value="sms"]').count(),1);
 assert.equal(await p.locator('#google-login').evaluate(button=>button.disabled),true);
 assert.equal(await p.locator('#submit-panel').isVisible(),false);
 assert.equal(await p.locator('#otp-channel option[value="whatsapp"]').count(),1);
 assert.equal(await p.locator('#otp-channel option[value="whatsapp"]').evaluate(option=>option.disabled),true);
 assert.equal(await p.locator('#whatsapp-business-link').isVisible(),false);
 await p.getByText('AVOfis WhatsApp Business hesabının resmi sohbet bağlantısı henüz tanımlanmadı.',{exact:false}).waitFor();
 assert.equal(await p.locator('#offer-panel').isVisible(),false);await p.locator('#email').fill('+31600000000');await p.locator('#password').fill('Abc123');await p.locator('#login').click();await p.locator('#account').waitFor();await nav('offers');await p.getByText('Outside scope',{exact:false}).waitFor();await nav('account');await p.locator('#notice-preference-panel').waitFor();await p.locator('#notice-preference-status').getByText('Kayıtlı tercih: Telefon bildirimi yok',{exact:true}).waitFor();await p.locator('#notice-preference').selectOption('whatsapp');await p.getByRole('button',{name:'İletişim tercihini kaydet'}).click();await p.getByText('Tercihiniz kaydedildi.',{exact:false}).waitFor();assert.equal(preference,'whatsapp');
 await p.locator('#notice-preference').selectOption('sms');const savedSms=p.waitForResponse(r=>r.url().endsWith('/avofis_phone_notice_preference')&&r.request().method()==='POST'&&r.request().postDataJSON().p_channel==='sms');await p.getByRole('button',{name:'İletişim tercihini kaydet'}).click();assert.equal((await savedSms).status(),200);await p.getByText('Tercihiniz kaydedildi.',{exact:false}).waitFor();assert.equal(preference,'sms');
 await nav('new');await p.locator('#subject').fill('Synthetic request');await p.locator('#request').fill('Synthetic request details, never sent to real provider');await p.locator('#ack').check();await p.locator('#submit').click();await p.locator('#welcome').waitFor();assert.equal(submitted,1);assert.match(await p.locator('#welcome').textContent(),/hoş geldiniz/i);
 await nav('offers');await p.locator('#user-code').fill(code);await p.locator('#offer-open button').click();await p.getByRole('heading',{name:'Kişiye özel teklif'}).waitFor();
 assert.equal(await p.locator('#offer-message-form select').count(),0);
 await p.getByText('Buradan ek mesaj gönderebilir, ek bilgi alabilir veya soru sorabilirsiniz.',{exact:true}).waitFor();
 await p.locator('#offer-message').fill('Fixture additional message');await p.locator('#offer-message-form button').click();await p.getByText('Fixture additional message',{exact:true}).waitFor();
 await p.locator('#offer-form textarea').nth(0).fill('Fixture name');await p.locator('#offer-form textarea').nth(1).fill('Fixture info');await p.locator('#offer-form button').click();
 await p.getByText('Formunuz hazır. Gerçek ödeme şu anda kullanılamıyor.',{exact:false}).waitFor();assert.equal(phase,'FORM_READY');assert.equal(messages.length,1);assert.equal(await p.getByText('TEST — İşlem tamamlandı',{exact:true}).count(),0);
 await nav('account');await p.locator('#notice-preference').selectOption('none');await p.getByRole('button',{name:'İletişim tercihini kaydet'}).click();await p.getByText('Tercihiniz kaydedildi.',{exact:false}).waitFor();assert.equal(preference,'none');
 await p.locator('#logout').click();await p.locator('#auth-form').waitFor();assert.equal(await p.locator('#offer-panel').isVisible(),false);assert.equal(await p.locator('#offer-detail').innerText(),'');assert.equal(await p.locator('#notice-preference-panel').isVisible(),false);
 console.log(JSON.stringify({name,welcome:true,rejection:true,personalizedForm:true,uncategorizedMessage:true,unansweredMessageDoesNotBlock:true,noCaseBeforePayment:true,multiChannelChoice:true,verifiedFirstApplication:true,unconfiguredChatHidden:true,phonePreferenceSaved:true,phonePreferenceWithdrawn:true,realWrites:0}));
 await ctx.close();
 }
}finally{await browser.close();}
