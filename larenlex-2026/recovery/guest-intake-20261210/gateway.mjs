// Node 24, server-only. Never expose DB service credentials or CAPTCHA secret to browser.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const modules=new Set(["M01","M02","M03","M04","M05","M06","M07","M08","M09","M10","M11","M12","M13","M16","M17","M18","M19","M20","M21","M22","M24"]);
const clean=(v,n)=>typeof v==="string"&&v.length<=n?v.trim():null;
export function validate(x){
 if(!x||!UUID.test(x.id)||!modules.has(x.module)||x.consent!==true)return null;
 const email=clean(x.email,254)?.toLowerCase(),subject=clean(x.subject,180),summary=clean(x.summary,2000),captcha=clean(x.captcha,2048);
 if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!subject||subject.length<3||!summary||summary.length<10||!captcha)return null;
 return {p_id:x.id,p_email:email,p_module:x.module,p_subject:subject,p_summary:summary,captcha};
}
const respond=(status,body)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export function createGateway({enabled,dbUrl,dbKey,captchaSecret,fetchImpl=fetch}={}){
 return async req=>{
  if(req.method!=="POST")return respond(405,{error:"METHOD_NOT_ALLOWED"});
  if(enabled!=="true"||dbUrl!=="https://akigckpsktdxudumiwvm.supabase.co"||typeof dbKey!=="string"||!dbKey.startsWith("sb_secret_")||!captchaSecret)return respond(503,{error:"NOT_AVAILABLE"});
  if(req.headers.get("origin")!=="https://avofis.com")return respond(403,{error:"ORIGIN"});
  try{
   if(!req.headers.get("content-type")?.startsWith("application/json"))return respond(415,{error:"CONTENT_TYPE"});
   if(!req.body)return respond(400,{error:"INVALID"});
   const reader=req.body.getReader(),chunks=[];let total=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>16384){await reader.cancel();return respond(413,{error:"TOO_LARGE"});}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
   const d=validate(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!d)return respond(400,{error:"INVALID"});
   const challenge=await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:captchaSecret,response:d.captcha}),redirect:"error",signal:AbortSignal.timeout(8000)});
   if(!challenge.ok)return respond(503,{error:"CHALLENGE_UNAVAILABLE"});
   const verify=await challenge.json();if(verify.success!==true||verify.hostname!=="avofis.com"||verify.action!=="guest_intake")return respond(403,{error:"CHALLENGE_FAILED"});
   delete d.captcha;
   const result=await fetchImpl(dbUrl+"/rest/v1/rpc/avofis_guest_submit",{method:"POST",headers:{apikey:dbKey,"Content-Type":"application/json"},body:JSON.stringify(d),redirect:"error",signal:AbortSignal.timeout(10000)});
   if(!result.ok)return respond(result.status===429?429:503,{error:"NOT_RECORDED"});
   const id=await result.json();if(id!==d.p_id)return respond(503,{error:"UNCONFIRMED"});
   return respond(201,{id,received:true,email:"queued",payment:false});
  }catch{return respond(503,{error:"NOT_CONFIRMED"});}
 };
}
