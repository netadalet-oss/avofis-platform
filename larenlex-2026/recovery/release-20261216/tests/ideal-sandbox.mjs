// Sandbox-only checkout smoke test. Run once to create, then pass the returned session ID to verify.
import assert from 'node:assert/strict';
const key=process.env.STRIPE_TEST_KEY;
assert(key?.startsWith('sk_test_'),'Sandbox key required');
const id=process.argv[2];
if(id) assert(/^cs_test_[a-zA-Z0-9]+$/.test(id));
const ref='AVOFIS-NL-TEST-50-IDEAL';
const body=new URLSearchParams({
 mode:'payment','allowed_payment_method_types[0]':'ideal','automatic_tax[enabled]':'false',
 client_reference_id:ref,'line_items[0][quantity]':'1','line_items[0][price_data][currency]':'eur',
 'line_items[0][price_data][unit_amount]':'50','line_items[0][price_data][product_data][name]':'AVOfis – iDEAL sandbox KOR',
 success_url:'https://avofis.com/',cancel_url:'https://avofis.com/'
});
const response=await fetch('https://api.stripe.com/v1/checkout/sessions'+(id?'/'+id:''),{headers:{Authorization:'Bearer '+key},method:id?'GET':'POST',body:id?undefined:body});
assert(response.ok,'Stripe HTTP '+response.status);
const s=await response.json();
assert(s.livemode===false && s.client_reference_id===ref && s.currency==='eur' && s.amount_total===50 && s.payment_method_types.includes('ideal'));
if(id){assert(s.status==='complete' && s.payment_status==='paid');console.log('Sandbox paid: EUR 0.50');}
else console.log(s.id,s.url);
