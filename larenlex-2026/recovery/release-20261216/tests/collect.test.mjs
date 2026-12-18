import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Readable} from 'node:stream';
import handler from '../api/collect.mjs';
Object.assign(process.env,{AV_MODE:'test',VERCEL_ENV:'preview',AV_SUPABASE_URL:'https://test.invalid',AV_SERVICE_KEY:'stub',AV_ANON_KEY:'anon',AV_STRIPE_KEY:'sk_test_example',AV_WEBHOOK_SECRET:'secret',AV_IBAN:'NL91ABNA0417164300',AV_BENEFICIARY:'Synthetic'});
const calls=[];
global.fetch=async(url,params)=>{calls.push(url);return {ok:true,json:async()=>url.includes('stripe.com')?{amount_total:50,livemode:false,currency:'eur',url:'https://checkout.stripe.com/test'}:{ref:'ref',cents:50,method:JSON.parse(params.body).p_method}}};
async function run(payload,headers){
 const raw=JSON.stringify(payload);
 const req=Object.assign(Readable.from([Buffer.from(raw)]),{method:'POST',headers});
 return handler(req,{setHeader(){},status(code){return {json:data=>({code,data})}}});
}
const auth={authorization:'Bearer test'};
assert.equal((await run({method:'ideal',cents:50},{})).code,401);
assert.equal((await run({method:'ideal',cents:49},auth)).code,400);
assert.equal((await run({method:'ideal',cents:50},auth)).data.url,'https://checkout.stripe.com/test');
assert.equal((await run({method:'iban',cents:50},auth)).data.account.name,'Synthetic');
const event={type:'checkout.session.completed',livemode:false,data:{object:{mode:'payment',metadata:{source:'avofis-ideal-v1'},payment_intent:'pi_test',payment_method_types:['ideal'],payment_status:'paid',livemode:false,currency:'eur',amount_total:50,client_reference_id:'ref'}}};
function sign(t=Math.floor(Date.now()/1000)){return {'stripe-signature':'t='+t+',v1='+createHmac('sha256','secret').update(t+'.'+JSON.stringify(event)).digest('hex')}}
const before=calls.length;
assert.equal((await run(event,sign(1))).code,400);
assert.equal((await run(event,{'stripe-signature':'bad'})).code,400);
event.data.object.payment_status='unpaid';
assert.equal((await run(event,sign())).data.pending,true);
assert.equal(calls.length,before);
event.data.object.payment_status='paid';
assert.equal((await run(event,sign())).data.received,true);
assert(calls.at(-1).endsWith('/av_settle'));
console.log('PASS');
