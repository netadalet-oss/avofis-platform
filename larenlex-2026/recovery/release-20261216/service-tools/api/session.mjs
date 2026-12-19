import {config as settings} from '../customer-config.mjs'
const name='__Host-avofis'
const cookie=(key,value)=>name+key+'='+encodeURIComponent(value)+'; Path=/; Secure; HttpOnly; SameSite=Lax'+(value?'':'; Max-Age=0')
export default async function session(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0')
 res.setHeader('X-Content-Type-Options','nosniff')
 const end=(code,obj={})=>res.status(code).json(obj)
 if(req.method!=='POST'||req.headers.origin!=='https://'+req.headers.host||req.headers['x-av-session']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return end(403)
 const clear=()=>res.setHeader('Set-Cookie',[cookie('A',''),cookie('R','')])
 try{
  const {action,refresh}=typeof req.body==='string'?JSON.parse(req.body):req.body||{}
  if(action==='clear'){clear();return end(200)}
  if(!['save','read'].includes(action))return end(400)
  const read=k=>decodeURIComponent((req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(name+k+'='))?.split('=')[1]||'')
  const call=(path,token,body)=>fetch(settings.url+'/auth/v1/'+path,{method:body?'POST':'GET',headers:{apikey:settings.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(9000)})
  let token=action==='read'?read('A'):'',rt=action==='read'?read('R'):refresh
  if(typeof rt!=='string'||!rt||rt.length>2048)return end(401)
  let r=token?await call('user',token):null
  if(!r||[401,403].includes(r.status)){
   const rotated=await call('token?grant_type=refresh_token',null,{refresh_token:rt})
   if(!rotated.ok){if([400,401,403].includes(rotated.status)){clear();return end(401)}return end(503)}
   const data=await rotated.json()
   token=data.access_token;rt=data.refresh_token
   if(!token||!rt)return end(503)
   res.setHeader('Set-Cookie',[cookie('A',token),cookie('R',rt)])
   r=await call('user',token)
  }
  if(!r.ok)return end(503)
  const u=await r.json()
  if(!u.id||u.is_anonymous!==false||!(u.email_confirmed_at||u.phone_confirmed_at)){clear();return end(401)}
  return end(200,{access:token,id:u.id,email:u.email_confirmed_at?u.email:'',phone:u.phone_confirmed_at?u.phone:''})
 }catch{return end(503)}
}