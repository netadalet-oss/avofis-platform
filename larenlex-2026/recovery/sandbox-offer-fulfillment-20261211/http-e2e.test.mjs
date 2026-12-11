import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import Stripe from 'stripe';
import pg from 'pg';
import {createPaymentService} from './service.mjs';
import {createPaymentHttpServer} from './http.mjs';
const a='00000000-0000-4000-8000-000000000101',b='00000000-0000-4000-8000-000000000102',id='00000000-0000-4000-8000-000000000111';
const secret='whsec_isolated_e2e_fixture';
const sdk=new Stripe('sk_test_fixture_not_real');
test('real HTTP + restricted PostgreSQL + Stripe SDK signed event, mock provider',async t=>{
 const admin=new pg.Pool({connectionString:process.env.LLX_HTTP_TEST_DB});
 const runtime=new pg.Pool({connectionString:process.env.LLX_HTTP_RUNTIME_DB});
 let server;
 try{
  await admin.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('./restricted-runtime-grants.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('./offer-fulfillment.sql',import.meta.url),'utf8'));
  await admin.query("INSERT INTO llx_payment_sandbox.orders(id,owner_id,amount_cents,currency,approved_at,tax_policy) VALUES($1,$2,1234,'eur',now(),'SYNTHETIC_GROSS_ONLY')",[id,a]);
  await admin.query("INSERT INTO llx_payment_sandbox.offer_links(order_id,synthetic_offer_id,owner_id,offer_version,amount_cents,currency) VALUES($1,'00000000-0000-4000-8000-000000000199',$2,1,1234,'eur')",[id,a]);
  const role=(await runtime.query('SELECT current_user AS role,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user')).rows[0];
  assert.equal(role.role,'llx_payment_runtime');for(const k of ['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb'])assert.equal(role[k],false);
  let providerCalls=0,session;
  const stripe={webhooks:sdk.webhooks,checkout:{sessions:{create:async(params,options)=>{
   providerCalls++;assert.equal(options.idempotencyKey,'llx-sandbox-order-'+id);assert.equal(params.line_items[0].price_data.unit_amount,1234);
   session={id:'cs_test_e2e_fixture',livemode:false,mode:'payment',client_reference_id:id,metadata:{llx_order_id:id},currency:'eur',amount_total:1234,payment_status:'unpaid',status:'open',url:'https://checkout.stripe.com/c/pay/cs_test_e2e_fixture'};return {...session};
  },retrieve:async key=>{assert.equal(key,session.id);return {...session};}}}};
  const service=createPaymentService({pool:runtime,stripe,webhookSecret:secret,origin:'https://avofis.com',mode:'sandbox',testCasesEnabled:true});
  const verifyBearer=async token=>token==='owner'||token==='other'?{verified:true,anonymous:false,subject:token==='owner'?a:b}:null;
  server=createPaymentHttpServer({service,verifyBearer,checkoutEnabled:true});server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port,order=origin+'/api/payments/orders/'+id,auth={Authorization:'Bearer owner'};
  const webhook=async (eventId,valid=true,type='checkout.session.completed')=>{
   const payload=JSON.stringify({id:eventId,type,livemode:false,data:{object:{...session}}},null,2)+'\n';
   const sig=valid?sdk.webhooks.generateTestHeaderString({payload,secret}):'bad';
   return fetch(origin+'/api/payments/webhook',{method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':sig},body:payload});
  };
  await t.test('runtime cannot insert order, modify approved amount, or delete audit',async()=>{
   await assert.rejects(runtime.query("INSERT INTO llx_payment_sandbox.orders(id,owner_id,amount_cents,currency,approved_at,tax_policy) VALUES(gen_random_uuid(),$1,1,'eur',now(),'SYNTHETIC_GROSS_ONLY')",[a]),e=>e.code==='42501');
   await assert.rejects(runtime.query('UPDATE llx_payment_sandbox.orders SET amount_cents=1 WHERE id=$1',[id]),e=>e.code==='42501');
   await assert.rejects(runtime.query('DELETE FROM llx_payment_sandbox.events'),e=>e.code==='42501');
  });
  await t.test('cross-owner and unauthenticated checkout rejected',async()=>{
   assert.equal((await fetch(order+'/checkout',{method:'POST'})).status,401);
   assert.equal((await fetch(order+'/checkout',{method:'POST',headers:{Authorization:'Bearer other'}})).status,404);
   assert.equal(providerCalls,0);
  });
  await t.test('reconcile without linked session fails and does not create new charge',async()=>{
   const r=await fetch(order+'/reconcile',{method:'POST',headers:auth});assert.equal(r.status,409);assert.equal(providerCalls,0);
  });
  await t.test('actual HTTP checkout persists approved amount and reuses result',async()=>{
   const r=await fetch(order+'/checkout',{method:'POST',headers:auth,body:'{}'});assert.equal(r.status,200);const v=await r.json();assert.equal(v.status,'OPEN');assert.equal(v.amountCents,1234);
   assert.equal((await fetch(order+'/checkout',{method:'POST',headers:auth})).status,200);assert.equal(providerCalls,1);
   const p=(await admin.query('SELECT * FROM llx_payment_sandbox.orders WHERE id=$1',[id])).rows[0];assert.equal(p.stripe_session_id,session.id);assert.equal(p.checkout_params.line_items[0].price_data.unit_amount,1234);
  });
  await t.test('invalid signature changes no persisted record',async()=>{
   assert.equal((await webhook('evt_bad_signature',false)).status,400);assert.equal((await admin.query('SELECT count(*)::int n FROM llx_payment_sandbox.events')).rows[0].n,0);
  });
  await t.test('provider readback repairs lost webhook state, without creating or trusting input',async()=>{
   assert.equal((await fetch(order+'/reconcile',{method:'POST',headers:{Authorization:'Bearer other'}})).status,404);
   assert.equal((await fetch(order+'/reconcile',{method:'POST',headers:auth,body:JSON.stringify({stripe_session_id:'cs_test_fake'})})).status,400);
   session.status='complete';
   let r=await fetch(order+'/reconcile',{method:'POST',headers:auth});assert.equal(r.status,200);assert.equal((await r.json()).status,'PENDING');
   // Older open provider response cannot regress a completed but pending payment.
   session.status='open';r=await fetch(order+'/reconcile',{method:'POST',headers:auth});assert.equal((await r.json()).status,'PENDING');
   session.status='complete';session.payment_status='paid';
   r=await fetch(order+'/reconcile',{method:'POST',headers:auth});assert.equal((await r.json()).status,'PAID');
   assert.equal(providerCalls,1);
   assert.equal((await (await fetch(order,{headers:auth})).json()).testCaseNumber,null,'reconciliation alone cannot issue number');
   const audit=(await admin.query('SELECT previous_status,resulting_status FROM llx_payment_sandbox.reconciliations ORDER BY recorded_at')).rows;
   assert.deepEqual(audit,[{previous_status:'OPEN',resulting_status:'PENDING'},{previous_status:'PENDING',resulting_status:'PAID'}]);
   await assert.rejects(runtime.query('DELETE FROM llx_payment_sandbox.reconciliations'),e=>e.code==='42501');
  });
  await t.test('signed delayed events after reconciliation cannot regress paid state',async()=>{
   session.status='complete';session.payment_status='unpaid';
   let r=await webhook('evt_pending');assert.equal(r.status,200);assert.equal((await r.json()).status,'PAID');assert.equal((await (await fetch(order,{headers:auth})).json()).testCaseNumber,null,'signed unpaid event cannot fulfill even after recovered PAID');
   session.payment_status='paid';r=await webhook('evt_paid');assert.equal(r.status,200);assert.equal((await r.json()).status,'PAID');
   r=await webhook('evt_paid');assert.equal((await r.json()).duplicate,true);
   const v=await (await fetch(order,{headers:auth})).json();assert.equal(v.status,'PAID');assert.equal(v.checkoutUrl,null);
   assert.equal((await admin.query('SELECT count(*)::int n FROM llx_payment_sandbox.events')).rows[0].n,2);assert.match(v.testCaseNumber,/^TEST-[0-9A-F]{24}$/);assert.equal((await admin.query('SELECT count(*)::int n FROM llx_payment_sandbox.test_cases')).rows[0].n,1);assert.equal((await fetch(order,{headers:{Authorization:'Bearer other'}})).status,404);assert.equal((await (await fetch(order,{headers:auth})).json()).testCaseNumber,v.testCaseNumber);
  });
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  await runtime.end();await admin.end();
 }
});
