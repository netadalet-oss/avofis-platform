import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhoneHandler} from './notice-phone-handler.mjs';
const gate='fixture_cron_secret_only_'.repeat(3),key='fixture_service_role_only_'.repeat(3),id='00000000-0000-4000-8000-000000000033';
const env={AVOFIS_NOTICE_CRON_SECRET:gate,AVOFIS_PHONE_DELIVERY_ENABLED:'true',AVOFIS_PHONE_DELIVERY_CHANNEL:'sms',SUPABASE_URL:'https://akigckpsktdxudumiwvm.supabase.co',SUPABASE_SERVICE_ROLE_KEY:key,TWILIO_ACCOUNT_SID:'AC'+'a'.repeat(32),TWILIO_API_KEY_SID:'SK'+'b'.repeat(32),TWILIO_API_KEY_SECRET:'fixture_not_a_secret_1234',TWILIO_SMS_SERVICE_SID:'MG'+'c'.repeat(32)};
const request=(secret=gate)=>new Request('https://example.invalid',{method:'POST',headers:{'x-avofis-notice-secret':secret}});
test('denied or disabled request never reaches provider',async()=>{const h=createPhoneHandler({getEnv:k=>env[k],fetchImpl:()=>assert.fail()});assert.equal((await h(request('bad'))).status,403);const off=createPhoneHandler({getEnv:k=>k==='AVOFIS_PHONE_DELIVERY_ENABLED'?'false':env[k],fetchImpl:()=>assert.fail()});assert.equal((await (await off(request())).json()).status,'disabled');});
test('withdrawn consent blocks provider call after lease',async()=>{const h=createPhoneHandler({getEnv:k=>env[k],fetchImpl:async(u)=>{if(u.endsWith('_lease'))return Response.json([{job_id:id,channel:'sms',recipient:'+31600000000'}]);if(u.endsWith('_recheck'))return Response.json(false);assert.fail();}});assert.equal((await(await h(request())).json()).status,'consent_unconfirmed');});
test('only rechecked lease sends and persists provider acceptance',async()=>{const calls=[];const h=createPhoneHandler({getEnv:k=>env[k],fetchImpl:async(u,o)=>{calls.push(u);if(u.endsWith('_lease'))return Response.json([{job_id:id,channel:'sms',recipient:'+31600000000'}]);if(u.endsWith('_recheck'))return Response.json(true);if(u.startsWith('https://api.twilio.com/'))return Response.json({sid:'SM'+'d'.repeat(32),account_sid:env.TWILIO_ACCOUNT_SID,status:'queued'});if(u.endsWith('_complete'))return Response.json(true);assert.fail();}});assert.equal((await(await h(request())).json()).status,'provider_accepted');assert.equal(calls.length,4);});

test('both channels are independently schedulable, no cross-channel dispatch',async()=>{
 const v={...env,AVOFIS_PHONE_DELIVERY_CHANNEL:'both',TWILIO_WHATSAPP_SERVICE_SID:'MG'+'e'.repeat(32),TWILIO_WHATSAPP_TEMPLATE_SID:'HX'+'f'.repeat(32)};
 const leased=[];const h=createPhoneHandler({getEnv:k=>v[k],fetchImpl:async(u,o)=>{assert(u.endsWith('_lease'));leased.push(JSON.parse(o.body).p_channel);return Response.json([]);}});
 assert.equal((await h(request())).status,400);
 for(const ch of ['sms','whatsapp']){const r=await h(new Request('https://example.invalid',{method:'POST',headers:{'x-avofis-notice-secret':gate,'x-avofis-notice-channel':ch}}));assert.deepEqual(await r.json(),{status:'idle'});}
 assert.deepEqual(leased,['sms','whatsapp']);
});
test('bad channel service identifier rejected before claiming any job',async()=>{const h=createPhoneHandler({getEnv:k=>k==='TWILIO_SMS_SERVICE_SID'?'invalid':env[k],fetchImpl:()=>assert.fail()});assert.equal((await h(request())).status,503);});
