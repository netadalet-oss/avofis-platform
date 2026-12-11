// Test-mode server-side payment orchestration. Never mount as an anonymous public API.
const S='llx_payment_sandbox';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENTS=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired','checkout.session.updated']);
const terminal=new Set(['PAID','EXPIRED']);
export class PaymentError extends Error{constructor(code){super(code);this.code=code;}}
const fail=code=>{throw new PaymentError(code);};
function requireOwner(principal,id){if(!principal||principal.verified!==true||principal.anonymous===true||!UUID.test(principal.subject)||!UUID.test(id))fail('DENIED');return principal.subject;}
function safeUrl(s){if(typeof s!=='string')return null;try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='checkout.stripe.com'&&!u.username&&!u.password?s:null;}catch{return null;}}
function view(row){return {id:row.id,status:row.status,amountCents:row.amount_cents,currency:row.currency,checkoutUrl:row.status==='OPEN'?safeUrl(row.stripe_url):null};}
export function createPaymentService({pool,stripe,webhookSecret,origin,mode,testCasesEnabled=false}){
 if(mode!=='sandbox'||typeof webhookSecret!=='string'||!webhookSecret.startsWith('whsec_')||origin!=='https://avofis.com')fail('SANDBOX_CONFIGURATION_REQUIRED');
 async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const value=await fn(c);await c.query('COMMIT');return value;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
 async function lock(c,id){const r=await c.query('SELECT * FROM '+S+'.orders WHERE id=$1 FOR UPDATE',[id]);if(r.rowCount!==1)fail('NOT_FOUND');return r.rows[0];}
 function owned(row,subject){if(row.owner_id!==subject)fail('NOT_FOUND');}
 function checkSession(row,s){
   if(!s||s.livemode!==false||s.mode!=='payment'||s.client_reference_id!==row.id||s.metadata?.llx_order_id!==row.id||s.currency!==row.currency||s.amount_total!==row.amount_cents||typeof s.id!=='string'||!s.id.startsWith('cs_test_'))fail('SESSION_MISMATCH');
   if(row.stripe_session_id&&row.stripe_session_id!==s.id)fail('SESSION_MISMATCH');
 }
 function derive(row,s){
   if(s.payment_status==='paid')return 'PAID';
   if(row.status==='PAID')return 'PAID';
   if(s.status==='expired')return 'EXPIRED';
   if(row.status==='EXPIRED')return 'EXPIRED';
   if(s.status==='complete')return 'PENDING';
   if(s.status==='open')return row.status==='PENDING'?'PENDING':'OPEN';
   fail('UNKNOWN_PROVIDER_STATUS');
 }
 async function persist(c,row,s){
   checkSession(row,s);const status=derive(row,s);
   const url=safeUrl(s.url);
   if(status==='OPEN'&&!url)fail('INVALID_CHECKOUT_URL');
   const r=await c.query('UPDATE '+S+'.orders SET status=$2,stripe_session_id=$3,stripe_url=$4 WHERE id=$1 RETURNING *',[row.id,status,s.id,url]);return r.rows[0];
 }
 async function get(principal,id){const subject=requireOwner(principal,id);return tx(async c=>{const row=await lock(c,id);owned(row,subject);const result=view(row);if(testCasesEnabled===true){result.testCaseNumber=(await c.query('SELECT '+S+'.read_test_case($1,$2) AS number',[id,subject])).rows[0]?.number??null;}return result;});}
 async function start(principal,id){
   const subject=requireOwner(principal,id);
   // Persist exact operation parameters BEFORE any provider request. Never take amounts from browser JSON.
   const prepared=await tx(async c=>{
     let row=await lock(c,id);owned(row,subject);
     if(terminal.has(row.status)||row.stripe_session_id)return {done:true,row};
     if(!row.approved_at||row.tax_policy!=='SYNTHETIC_GROSS_ONLY')fail('NOT_APPROVED');
     if(!row.checkout_params){
       const params={mode:'payment',ui_mode:'hosted_page',adaptive_pricing:{enabled:false},integration_identifier:'avofis_sandbox_qvmdkrxp',line_items:[{price_data:{currency:row.currency,unit_amount:row.amount_cents,product_data:{name:'LarenLex — sandbox test service'}},quantity:1}],client_reference_id:row.id,metadata:{llx_order_id:row.id},success_url:origin+'/formlar',cancel_url:origin+'/formlar',automatic_tax:{enabled:false}};
       const r=await c.query('UPDATE '+S+'.orders SET status=\'STARTING\',checkout_params=$2,started_at=clock_timestamp() WHERE id=$1 RETURNING *',[id,JSON.stringify(params)]);row=r.rows[0];
     }
     // Stripe may prune idempotency keys after 24 hours. Never blindly recreate unknown old requests.
     if(Date.now()-new Date(row.started_at).getTime()>23*3600000)fail('RECONCILIATION_REQUIRED');
     return {done:false,row};
   });
   if(prepared.done)return view(prepared.row);
   // A concurrent retry uses exactly the same persisted parameters and stable provider key.
   const s=await stripe.checkout.sessions.create(prepared.row.checkout_params,{idempotencyKey:'llx-sandbox-order-'+id});
   return tx(async c=>{const row=await lock(c,id);owned(row,subject);checkSession(row,s);
      // A webhook may have committed before the create response. Retrieve current truth under lock.
      const current=await stripe.checkout.sessions.retrieve(s.id);return view(await persist(c,row,current));});
 }
 // Recovery is never allowed to create a Checkout session, attach a client-supplied ID,
 // or interpret a browser redirect as a paid result. The authenticated owner can refresh
 // only an already linked session; a signed webhook remains the normal fulfillment path.
 async function reconcile(principal,id){
   const subject=requireOwner(principal,id);
   return tx(async c=>{
     const row=await lock(c,id);owned(row,subject);
     if(!row.stripe_session_id||!row.checkout_params||!row.started_at)fail('RECONCILIATION_REQUIRED');
     const current=await stripe.checkout.sessions.retrieve(row.stripe_session_id);
     const updated=await persist(c,row,current);
     if(updated.status!==row.status)await c.query('INSERT INTO '+S+'.reconciliations(order_id,actor_id,previous_status,resulting_status,stripe_session_id) VALUES($1,$2,$3,$4,$5)',[row.id,subject,row.status,updated.status,updated.stripe_session_id]);
     return view(updated);
   });
 }
 async function webhook(raw,signature){
   if(!Buffer.isBuffer(raw)||raw.length>1024*1024||typeof signature!=='string')fail('INVALID_WEBHOOK');
   let event;try{event=stripe.webhooks.constructEvent(raw,signature,webhookSecret);}catch{fail('INVALID_SIGNATURE');}
   if(event.livemode!==false)fail('LIVE_EVENT_DENIED');
   if(!EVENTS.has(event.type))return {ignored:true};
   const obj=event.data?.object;const id=obj?.client_reference_id;
   if(!UUID.test(id||'')||obj.metadata?.llx_order_id!==id||typeof event.id!=='string')fail('INVALID_EVENT');
   return tx(async c=>{
     const row=await lock(c,id);
     if(!row.checkout_params||!row.started_at)fail('ORDER_NOT_READY');
     const prior=await c.query('SELECT order_id FROM '+S+'.events WHERE event_id=$1',[event.id]);
     if(prior.rowCount){if(prior.rows[0].order_id!==id)fail('EVENT_MISMATCH');return {duplicate:true};}
     const current=await stripe.checkout.sessions.retrieve(obj.id);
     const updated=await persist(c,row,current);
     await c.query('INSERT INTO '+S+'.events(event_id,order_id) VALUES($1,$2)',[event.id,id]);
     // The verified SDK signature, exact order binding and fresh provider readback all passed above.
     // A delayed unpaid event after a recovered PAID state must not fulfill a new test case.
     if(testCasesEnabled===true&&['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&current.status==='complete'&&current.payment_status==='paid'&&updated.status==='PAID'){
       await c.query('SELECT '+S+'.fulfill_test_case($1,$2,$3)',[row.id,event.id,current.id]);
     }
     return {processed:true,status:updated.status};
   });
 }
 return {get,start,reconcile,webhook};
}
