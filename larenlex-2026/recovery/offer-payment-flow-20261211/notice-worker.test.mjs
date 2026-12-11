import test from 'node:test';
import assert from 'node:assert/strict';
import {createNoticeWorker} from './notice-worker.mjs';
const id='00000000-0000-4000-8000-000000000033';
const job={job_id:id,channel:'email',recipient:'fixture@example.invalid',subject:'Welcome',body:'Synthetic notification'};
test('disabled worker does not lease or send',async()=>{const r=await createNoticeWorker({enabled:'false',rpc:()=>assert.fail()})();assert.equal(r.status,'disabled');});
test('email preferred and acceptance recorded only with actual provider id',async()=>{const calls=[];const rpc=async(n,p)=>{calls.push([n,p]);return n.endsWith('_lease')?[job]:true};const r=await createNoticeWorker({enabled:'true',rpc,providers:{email:async x=>{assert.equal(x.to,job.recipient);assert.equal(x.idempotencyKey,'avofis-offer-'+id);return {id:'fixture-provider-id'};}}})();assert.deepEqual(r,{status:'provider_accepted',channel:'email'});assert.equal(calls[1][1].p_lease,calls[0][1].p_lease);});
test('verified phone can use configured WhatsApp route, never change recipient',async()=>{const r=await createNoticeWorker({enabled:'true',phoneChannel:'whatsapp',rpc:async n=>n.endsWith('_lease')?[{...job,channel:'sms',recipient:'+31600000000'}]:true,providers:{whatsapp:async x=>{assert.equal(x.to,'+31600000000');return {id:'fixture-only'};}}})();assert.equal(r.channel,'whatsapp');});
test('failure never acknowledged as delivered',async()=>{let calls=0;await assert.rejects(createNoticeWorker({enabled:'true',rpc:async()=>{calls++;return [job]},providers:{email:async()=>({})}})(),/PROVIDER_UNCONFIRMED/);assert.equal(calls,1);});
