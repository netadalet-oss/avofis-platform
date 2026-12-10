import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import Stripe from 'stripe';
import {createPaymentService} from './service.mjs';
const pool=new pg.Pool({connectionString:process.env.LLX_TEST_DB});
const sdk=new Stripe('sk_test_fixture_not_real');
const secret='whsec_synthetic_fixture_only';
const owner={verified:true,anonymous:false,subject:'00000000-0000-4000-8000-000000000001'};
const other={...owner,subject:'00000000-0000-4000-8000-000000000002'};
const one='00000000-0000-4000-8000-000000000011',two='00000000-0000-4000-8000-000000000012',three='00000000-0000-4000-8000-000000000013';
const sessionMap=new Map(),keys=new Map();
let calls=0,failFirst=false,early=false,service;
const provider={webhooks:sdk.webhooks,checkout:{sessions:{
 async create(params,opts){
  calls++;assert.equal(params.line_items[0].price_data.unit_amount,1234);assert.equal(params.line_items[0].price_data.currency,'eur');
  assert.equal(params.metadata.llx_order_id,params.client_reference_id);
  let s=keys.get(opts.idempotencyKey);if(s){assert.deepEqual(s.params,params);return {...s.session};}
  const session={id:'cs_test_'+params.client_reference_id,livemode:false,mode:'payment',client_reference_id:params.client_reference_id,metadata:params.metadata,currency:'eur',amount_total:1234,payment_status:'unpaid',status:'open',url:'https://checkout.stripe.com/c/pay/cs_test_fixture'};
  keys.set(opts.idempotencyKey,{params,session});sessionMap.set(session.id,session);
  if(early){early=false;session.status='complete';session.payment_status='paid';await send('evt_early',session);}
  if(failFirst){failFirst=false;throw Error('simulated lost create response');}
  return {...session};
 },
 async retrieve(id){if(!sessionMap.has(id))throw Error('unknown session');return {...sessionMap.get(id)};}
}}};
function signed(id,s,type='checkout.session.completed',live=false){const raw=Buffer.from(JSON.stringify({id,type,livemode:live,data:{object:s}}));const signature=sdk.webhooks.generateTestHeaderString({payload:raw.toString(),secret});return {raw,signature};}
async function send(id,s,type,live){const {raw,signature}=signed(id,s,type,live);return service.webhook(raw,signature);}
test('isolated PostgreSQL + Stripe SDK signature and durable checkout contracts',async t=>{
 await pool.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));
 for(const id of [one,two,three])await pool.query("INSERT INTO llx_payment_sandbox.orders(id,owner_id,amount_cents,currency,approved_at,tax_policy) VALUES($1,$2,1234,'eur',now(),'SYNTHETIC_GROSS_ONLY')",[id,owner.subject]);
 service=createPaymentService({pool,stripe:provider,webhookSecret:secret,origin:'https://avofis.com',mode:'sandbox'});
 try{
 await t.test('reject live configuration',()=>assert.throws(()=>createPaymentService({pool,stripe:provider,webhookSecret:secret,origin:'https://avofis.com',mode:'live'}),/SANDBOX/));
 await t.test('anonymous and cross-owner denial',async()=>{await assert.rejects(service.start(other,one),/NOT_FOUND/);await assert.rejects(service.get(null,one),/DENIED/);assert.equal(calls,0);});
 await t.test('durable operation before provider, recover lost response',async()=>{failFirst=true;await assert.rejects(service.start(owner,one),/lost create/);let r=await pool.query('SELECT status,checkout_params FROM llx_payment_sandbox.orders WHERE id=$1',[one]);assert.equal(r.rows[0].status,'STARTING');assert.equal(r.rows[0].checkout_params.line_items[0].price_data.unit_amount,1234);let v=await service.start(owner,one);assert.equal(v.status,'OPEN');assert.equal(keys.size,1);});
 await t.test('repeat successful checkout returns existing session',async()=>{let n=calls;assert.equal((await service.start(owner,one)).status,'OPEN');assert.equal(calls,n);});
 await t.test('forged signature and live event denied',async()=>{const s=sessionMap.get('cs_test_'+one),p=signed('evt_forged',s);await assert.rejects(service.webhook(p.raw,'bad'),/INVALID_SIGNATURE/);await assert.rejects(send('evt_live',s,undefined,true),/LIVE_EVENT_DENIED/);});
 await t.test('session mismatch fails closed and not processed',async()=>{const s=sessionMap.get('cs_test_'+one);s.amount_total=1;await assert.rejects(send('evt_bad_amount',s),/SESSION_MISMATCH/);s.amount_total=1234;assert.equal((await pool.query("SELECT count(*)::int n FROM llx_payment_sandbox.events WHERE event_id='evt_bad_amount'")).rows[0].n,0);});
 await t.test('unpaid complete does not become paid',async()=>{const s=sessionMap.get('cs_test_'+one);s.status='complete';assert.equal((await send('evt_pending',s)).status,'PENDING');});
 await t.test('verified paid and duplicate event',async()=>{const s=sessionMap.get('cs_test_'+one);s.payment_status='paid';assert.equal((await send('evt_paid',s)).status,'PAID');assert.equal((await send('evt_paid',s)).duplicate,true);assert.equal((await service.get(owner,one)).status,'PAID');});
 await t.test('old nonfinal event cannot regress paid state',async()=>{const s=sessionMap.get('cs_test_'+one);s.status='open';s.payment_status='unpaid';assert.equal((await send('evt_old',s)).status,'PAID');});
 await t.test('webhook before provider response is saved',async()=>{early=true;assert.equal((await service.start(owner,two)).status,'PAID');assert.equal((await pool.query("SELECT count(*)::int n FROM llx_payment_sandbox.events WHERE event_id='evt_early'")).rows[0].n,1);});
 await t.test('expired checkout cannot silently create new charge',async()=>{await service.start(owner,three);const s=sessionMap.get('cs_test_'+three);s.status='expired';assert.equal((await send('evt_expired',s,'checkout.session.expired')).status,'EXPIRED');let n=calls;assert.equal((await service.start(owner,three)).status,'EXPIRED');assert.equal(calls,n);});
 }finally{await pool.end();}
});
