// Server-only adapter. No message is sent without an explicitly enabled configuration.
export function resendAdapter({enabled=false,key,from,fetchImpl=fetch}={}){
 if(enabled!==true)return null;
 if(typeof key!=='string'||!key.startsWith('re_')||typeof from!=='string'||!/^([A-Za-z0-9._-]+)@avofis\.com$/i.test(from))throw Error('EMAIL_PROVIDER_CONFIGURATION_REQUIRED');
 return async({to,subject,text,idempotencyKey})=>{
  if(typeof to!=='string'||to.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||typeof subject!=='string'||subject.length<1||subject.length>200||typeof text!=='string'||!text.trim()||text.length>6000||!/^avofis-offer-[0-9a-f-]{36}$/i.test(idempotencyKey))throw Error('INVALID_NOTICE');
  const r=await fetchImpl('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':idempotencyKey},body:JSON.stringify({from,to:[to],subject,text}),redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('EMAIL_PROVIDER_REJECTED');
  const result=await r.json();if(typeof result?.id!=='string'||result.id.length<1||result.id.length>180)throw Error('EMAIL_PROVIDER_UNCONFIRMED');
  return {id:result.id};
 };
}
