import {createHmac,timingSafeEqual} from 'node:crypto';
export const config={api:{bodyParser:false}};
function bank(e){
 const iban=(e.AV_IBAN||'').replace(/\s/g,'').toUpperCase();
 if(!/^NL\d{2}[A-Z]{4}\d{10}$/.test(iban)||!e.AV_BENEFICIARY?.trim())return null;
 const digits=(iban.slice(4)+iban.slice(0,4)).replace(/[A-Z]/g,c=>String(c.charCodeAt(0)-55));
 return BigInt(digits)%97n===1n?{iban,name:e.AV_BENEFICIARY}:null;
}
export function signed(raw,header,key){
 const parts=String(header).split(','),t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!key||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return false;
 const mac=createHmac('sha256',key).update(t+'.').update(raw).digest();
 return parts.some(x=>/^v1=[a-f0-9]{64}$/.test(x)&&timingSafeEqual(mac,Buffer.from(x.slice(3),'hex')));
}
async function request(url,headers,body){
 const r=await fetch(url,{headers,method:'POST',body,redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('upstream');
 return r.json();
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const out=(code,x)=>res.status(code).json(x);
 if(req.method!=='POST')return out(405,{});
 const e=process.env,live=e.AV_MODE==='live';
 if(!['live','test'].includes(e.AV_MODE)||live&&e.VERCEL_ENV!=='production'||!live&&e.VERCEL_ENV==='production'||!e.AV_SUPABASE_URL?.startsWith('https://')||!e.AV_ANON_KEY)return out(503,{});
 const hook=!!req.headers['stripe-signature'];
 const rpc=(fn,body,token,key=e.AV_ANON_KEY)=>request(e.AV_SUPABASE_URL+'/rest/v1/rpc/'+fn,{apikey:key,Authorization:token,'Content-Type':'application/json'},JSON.stringify(body));
 try{
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>131072)return out(413,{});chunks.push(Buffer.from(chunk))}const raw=Buffer.concat(chunks).toString('utf8');
  const ideal=!!(e.AV_STRIPE_KEY?.startsWith(live?'sk_live_':'sk_test_')&&e.AV_WEBHOOK_SECRET&&e.AV_SERVICE_KEY);
  if(hook){
   if(!ideal||!signed(raw,req.headers['stripe-signature'],e.AV_WEBHOOK_SECRET))return out(400,{});
   const event=JSON.parse(raw),s=event.data.object;
   if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)||s.metadata?.source!=='avofis-ideal-v1')return out(200,{ignored:true});
   if(event.livemode!==live||s.livemode!==live||s.mode!=='payment'||s.currency!=='eur'||!s.payment_intent||s.payment_method_types?.length!==1||s.payment_method_types[0]!=='ideal')return out(400,{});
   if(s.payment_status!=='paid')return out(200,{pending:true});
   await rpc('av_settle',{p_ref:s.client_reference_id,p_cents:s.amount_total,p_currency:s.currency,p_entry:s.payment_intent,p_method:'ideal'},'Bearer '+e.AV_SERVICE_KEY,e.AV_SERVICE_KEY);
   return out(200,{received:true});
  }
  const token=req.headers.authorization;
  if(!/^Bearer [\w.-]+$/.test(token))return out(401,{});
  const {id,version,cents,method}=JSON.parse(raw);
  const account=bank(e);
  if(!['iban','ideal','status'].includes(method)||method==='iban'&&!account||method==='ideal'&&(!ideal||cents<50))return out(400,{});
  const b=await rpc('av_collection',{p_id:id,p_version:version,p_cents:cents,p_method:method},token);
  if(!b)return out(200,{});
  if(b.case_no)return out(200,{number:b.case_no});
  if(b.method==='iban')return out(200,{account,ref:b.ref});
  if(method==='status')return out(200,{ideal:ideal&&b.cents>=50,iban:!!account&&!b.method});
  const base='https://avofis.com/dosyalarim';
  const params=new URLSearchParams({mode:'payment','allowed_payment_method_types[0]':'ideal','metadata[source]':'avofis-ideal-v1',client_reference_id:b.ref,'line_items[0][price_data][currency]':'eur','line_items[0][price_data][unit_amount]':String(b.cents),'line_items[0][price_data][product_data][name]':'AVOfis','line_items[0][quantity]':'1',success_url:base,cancel_url:base});
  const s=await request('https://api.stripe.com/v1/checkout/sessions',{Authorization:'Bearer '+e.AV_STRIPE_KEY,'Idempotency-Key':'av-'+b.ref,'Content-Type':'application/x-www-form-urlencoded'},params);
  if(s.livemode!==live||s.amount_total!==b.cents||s.currency!=='eur'||!s.url?.startsWith('https://checkout.stripe.com/'))throw Error();
  return out(200,{url:s.url});
 }catch{return out(hook?500:409,{})}
}