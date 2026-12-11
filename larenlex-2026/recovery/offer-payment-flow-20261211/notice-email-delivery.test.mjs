import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailDelivery} from './notice-email-delivery.mjs';
const id='00000000-0000-4000-8000-000000000033';
test('disabled delivery does not query queue',async()=>assert.deepEqual(await createEmailDelivery({rpc:()=>assert.fail()})(),{status:'disabled'}));
test('only email-specific service RPC and provider are called',async()=>{const methods=[];const run=createEmailDelivery({enabled:true,key:'re_fixture',from:'notice@avofis.com',rpc:async(n,p)=>{methods.push(n);return n.endsWith('_lease')?[{job_id:id,channel:'email',recipient:'fixture@example.invalid',subject:'Fixture',body:'Fixture'}]:true;},fetchImpl:async()=>Response.json({id:'fixture-provider'})});assert.equal((await run()).status,'provider_accepted');assert.deepEqual(methods,['avofis_offer_email_notice_lease','avofis_offer_email_notice_complete']);});
test('refuses unexpected phone result without sending',async()=>{const run=createEmailDelivery({enabled:true,key:'re_fixture',from:'notice@avofis.com',rpc:async()=>[{job_id:id,channel:'sms',recipient:'+31600000000',subject:'Fixture',body:'Fixture'}],fetchImpl:()=>assert.fail()});await assert.rejects(run(),/CHANNEL_MISMATCH/);});
