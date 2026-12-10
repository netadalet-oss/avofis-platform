import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
const LIMIT=1024*1024;
const types=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired','payment_intent.succeeded']);
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function verify(raw,header,secret,now=Math.floor(Date.now()/1000)){
 if(!Buffer.isBuffer(raw)||raw.length>LIMIT||typeof header!=='string'||header.length>4096||typeof secret!=='string'||!secret.startsWith('whsec_'))return false;
 const parts=header.split(',').map(p=>p.trim());const times=parts.filter(p=>p.startsWith('t='));
 if(times.length!==1||!/^t=[0-9]{1,12}$/.test(times[0]))return false;
 const t=Number(times[0].slice(2));
 if(!Number.isSafeInteger(t)||Math.abs(now-t)>300)return false;
 const expected=createHmac('sha256',secret).update(String(t)+'.').update(raw).digest();
 return parts.filter(p=>/^v1=[0-9a-f]{64}$/i.test(p)).some(p=>timingSafeEqual(expected,Buffer.from(p.slice(3),'hex')));
}
async function rawBytes(req){
 const n=req.headers.get('content-length');if(n!==null&&(!/^\d+$/.test(n)||Number(n)>LIMIT))return null;
 if(!req.body)return Buffer.alloc(0);
 const reader=req.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMIT){await reader.cancel();return null;}chunks.push(Buffer.from(value));}return Buffer.concat(chunks,total);}finally{reader.releaseLock();}
}
export function normalize(raw){
 const e=JSON.parse(raw.toString('utf8'));
 if(e?.livemode!==false||e.object!=='event'||!/^evt_[A-Za-z0-9]+$/.test(e.id||'')||!Number.isSafeInteger(e.created)||e.created<=0)throw Error('INVALID_EVENT');
 if(!types.has(e.type))return null;
 const o=e.data?.object;
 if(o?.livemode!==false||!(/^(cs_test_|pi_)[A-Za-z0-9_]+$/.test(o.id||'')))throw Error('INVALID_OBJECT');
 if(e.type.startsWith('checkout.')&&(o.object!=='checkout.session'||!o.id.startsWith('cs_test_')))throw Error('INVALID_OBJECT');
 if(e.type==='payment_intent.succeeded'&&(o.object!=='payment_intent'||!o.id.startsWith('pi_')))throw Error('INVALID_OBJECT');
 return [e.id,e.type,o.id,String(e.created),createHash('sha256').update(raw).digest('hex')];
}
export async function insertReceipt(connection,values,fetchImpl=fetch){
 const u=new URL(connection);
 if(!['postgres:','postgresql:'].includes(u.protocol)||decodeURIComponent(u.username)!=='llx_payment_app'||u.pathname!=='/avofis_payment_sandbox'||!/^ep-[a-z0-9-]+(?:-pooler)?\.[a-z0-9.-]+\.neon\.tech$/.test(u.hostname)||!u.password)throw Error('ISOLATED_DB_REQUIRED');
 const endpoint='https://'+u.hostname.replace(/^[^.]+\./,'api.')+'/sql';
 const query='INSERT INTO llx_payment_sandbox.webhook_receipts(event_id,event_type,object_id,event_created,payload_sha256) VALUES($1,$2,$3,$4::bigint,$5) ON CONFLICT(event_id) DO NOTHING';
 const r=await fetchImpl(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Neon-Connection-String':connection,'Neon-Raw-Text-Output':'true','Neon-Array-Mode':'true'},body:JSON.stringify({query,params:values}),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('RECEIPT_PERSISTENCE_FAILED');
 const j=await r.json();if(j.command!=='INSERT'||![0,1].includes(j.rowCount))throw Error('RECEIPT_PERSISTENCE_UNCONFIRMED');
 return j.rowCount;
}
export function createHandler({secret,connection,store=insertReceipt}={}){
 return {async fetch(req){
 const path=new URL(req.url).pathname;
 if(path==='/health'&&req.method==='GET')return reply(200,{mode:'sandbox-receipt-only',configured:typeof secret==='string'&&secret.startsWith('whsec_')&&!!connection,fulfillment:false});
 if(path!=='/webhook')return reply(404,{error:'NOT_FOUND'});
 if(req.method!=='POST')return reply(405,{error:'METHOD_NOT_ALLOWED'});
 if(!secret||!connection)return reply(503,{error:'NOT_CONFIGURED'});
 try{
 const raw=await rawBytes(req);if(!raw)return reply(413,{error:'BODY_TOO_LARGE'});
 if(!verify(raw,req.headers.get('stripe-signature'),secret))return reply(400,{error:'INVALID_SIGNATURE'});
 let values;try{values=normalize(raw);}catch{return reply(400,{error:'INVALID_EVENT'});}
 if(!values)return reply(200,{ignored:true});
 const count=await store(connection,values);return reply(200,{received:true,duplicate:count===0,fulfillment:false});
 }catch{return reply(503,{error:'RECEIPT_UNAVAILABLE'});}
 }};
}
export default createHandler({secret:process.env.STRIPE_WEBHOOK_SECRET,connection:process.env.LLX_RECEIPT_DB});
