import {createServer} from 'node:http';
import {PaymentError} from './service.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX=1024*1024;
const productionAuthHosts=new Set(['lsqfczxxziavhspngbwd.supabase.co','akigckpsktdxudumiwvm.supabase.co']);
export function sandboxAuth({baseUrl,publicKey,fetchImpl=fetch}){
 const u=new URL(baseUrl);
 if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||productionAuthHosts.has(u.hostname)||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error('ISOLATED_AUTH_REQUIRED');
 if(typeof publicKey!=='string'||!publicKey.startsWith('sb_publishable_'))throw Error('PUBLISHABLE_KEY_REQUIRED');
 return async token=>{
  if(typeof token!=='string'||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
  try{
   const r=await fetchImpl(u.origin+'/auth/v1/user',{headers:{apikey:publicKey,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!r.ok)return null;
   const user=await r.json();
   if(!UUID.test(user.id||'')||user.is_anonymous!==false||typeof user.email_confirmed_at!=='string'||!user.email_confirmed_at)return null;
   return {verified:true,anonymous:false,subject:user.id};
  }catch{return null;}
 };
}
export async function assertSandboxAccount(stripe,expectedAccount){
 if(typeof expectedAccount!=='string'||!/^acct_[A-Za-z0-9]+$/.test(expectedAccount))throw Error('EXPECTED_STRIPE_ACCOUNT_REQUIRED');
 const a=await stripe.accounts.retrieve();
 if(a.id!==expectedAccount||a.country!=='NL'||a.default_currency!=='eur')throw Error('STRIPE_ACCOUNT_MISMATCH');
 return {id:a.id,country:a.country,currency:a.default_currency};
}
class HttpError extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}}
async function rawBody(req,max=MAX){
 const n=req.headers['content-length'];
 if(n!==undefined&&(!/^\d+$/.test(n)||Number(n)>max)){req.resume();throw new HttpError(413,'BODY_TOO_LARGE');}
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>max)throw new HttpError(413,'BODY_TOO_LARGE');chunks.push(chunk);}
 return Buffer.concat(chunks,size);
}
function send(res,status,value,extra={}){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra});
 res.end(JSON.stringify(value));
}
function errorResponse(res,e){
 if(e instanceof HttpError)return send(res,e.status,{error:e.code});
 if(e instanceof PaymentError){
  const map={DENIED:401,NOT_FOUND:404,NOT_APPROVED:409,RECONCILIATION_REQUIRED:409,INVALID_SIGNATURE:400,INVALID_WEBHOOK:400,INVALID_EVENT:400,LIVE_EVENT_DENIED:400};
  return send(res,map[e.code]||503,{error:map[e.code]?e.code:'PAYMENT_TEMPORARILY_UNAVAILABLE'});
 }
 return send(res,503,{error:'PAYMENT_TEMPORARILY_UNAVAILABLE'});
}
export function createPaymentHttpServer({service,verifyBearer,checkoutEnabled=false}){
 const server=createServer(async(req,res)=>{
  try{
   // No ambient cookie authorization, CORS or client-provided owner/price.
   const url=new URL(req.url,'http://localhost');
   if(url.search||url.hash)throw new HttpError(400,'QUERY_NOT_ALLOWED');
   if(url.pathname==='/api/payments/webhook'){
    if(req.method!=='POST')throw new HttpError(405,'METHOD_NOT_ALLOWED');
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new HttpError(415,'JSON_REQUIRED');
    const raw=await rawBody(req);
    return send(res,200,await service.webhook(raw,req.headers['stripe-signature']));
   }
   const m=/^\/api\/payments\/orders\/([0-9a-f-]+)(\/(?:checkout|reconcile))?$/i.exec(url.pathname);
   if(!m||!UUID.test(m[1]))throw new HttpError(404,'NOT_FOUND');
   if(m[2]?req.method!=='POST':req.method!=='GET')throw new HttpError(405,'METHOD_NOT_ALLOWED');
   const auth=/^Bearer ([A-Za-z0-9._-]+)$/.exec(req.headers.authorization||'');
   const principal=auth?await verifyBearer(auth[1]):null;
   if(!principal||principal.verified!==true||principal.anonymous!==false)throw new HttpError(401,'DENIED');
   if(m[2]){
    if(m[2].toLowerCase()==='/checkout'&&!checkoutEnabled)throw new HttpError(503,'SANDBOX_CHECKOUT_DISABLED');
    const raw=await rawBody(req,2048);
    if(raw.length&&raw.toString('utf8').trim()!=='{}')throw new HttpError(400,'ORDER_ID_ONLY');
    return send(res,200,await (m[2].toLowerCase()==='/reconcile'?service.reconcile(principal,m[1]):service.start(principal,m[1])));
   }
   return send(res,200,await service.get(principal,m[1]));
  }catch(e){if(!res.headersSent&&!res.destroyed)errorResponse(res,e);}
 });
 server.requestTimeout=20000;server.headersTimeout=10000;
 return server;
}
