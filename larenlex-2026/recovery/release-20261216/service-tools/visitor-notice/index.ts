const env=(k:string)=>Deno.env.get(k)
Deno.serve(async req=>{
 const getEnv=env,gate=req.headers.get('x-avofis-notice-secret')
 if(!gate)return new Response(null,{status:403})
 const url=new URL(env('SUPABASE_URL')||'');
   const key=env('SUPABASE_SERVICE_ROLE_KEY');
   if(url.origin!=='https://akigckpsktdxudumiwvm.supabase.co'||url.pathname!=='/'||url.search||url.hash||url.username||url.password||typeof key!=='string'||key.length<40)return new Response(null,{status:503});
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(gate))),b=>b.toString(16).padStart(2,'0')).join('');
   const verified=await fetch(url.origin+'/rest/v1/rpc/avofis_scheduler_gate',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_digest:digest}),redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!verified.ok||await verified.json()!==true)return new Response('denied',{status:403})
 const probe=(await req.json()).probe
 let push=false
 try{
 const webpush=(await import('npm:web-push@3.6.7')).default
 async function delivery(body:object){
 const r=await fetch(url.origin+'/rest/v1/rpc/av_device_delivery',{method:'POST',headers:{apikey:key!,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok)throw Error('delivery')
 return r.json()
 }
 const {keys,batch}=await delivery(probe?{p_init:webpush.generateVAPIDKeys()}:{})
 if(keys){
 webpush.setVapidDetails('https://avofis.com/',keys.publicKey,keys.privateKey)
 push=true
 if(!probe)await Promise.all(batch.map(async(m:any)=>{
 try{
 await webpush.sendNotification(m.subscription,JSON.stringify({thread:m.thread}),{TTL:1800,urgency:'high',timeout:8000})
 await delivery({p_id:m.id,p_ack:m.sent})
 }catch(e){if([404,410].includes(e.statusCode))await delivery({p_id:m.id,p_drop:true})}
 }))
 }
 }catch{push=false}
 const sender=env('AVOFIS_NOTICE_FROM'),api=env('AVOFIS_RESEND_API_KEY')
 if(!key||!sender||!api||env('AVOFIS_EMAIL_DELIVERY_ENABLED')!=='true')return new Response(JSON.stringify({push,sender:!!sender,provider:!!api,enabled:env('AVOFIS_EMAIL_DELIVERY_ENABLED')==='true'}),{status:push?200:503})
 if(probe)return new Response('ready')
 async function call(p_done:string|null){
 const r=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/av_mail_visitor',{method:'POST',headers:{apikey:key!,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_done})})
 if(!r.ok)throw Error('queue')
 return r.json()
 }
 for(let i=0;i<8;i++){
 const m=await call(null);if(!m)break
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+api,'Content-Type':'application/json','Idempotency-Key':'visitor-'+m.id},body:JSON.stringify({from:sender,to:[m.email],subject:m.kind==='chat'?'AVOfis · Yeni sohbet mesajı':'AVOfis · Ziyaretçi mesajı',text:'AVOfis yönetim panelinden yanıtlayın.\nhttps://avofis.com/yonetim/dosyalar\n\nZiyaretçinin beyan ettiği iletişim bilgisi (doğrulanmadı)\n'+(m.contact||'Belirtilmedi')+'\n\nZiyaretçi mesajı\n'+m.body})})
 if(!r.ok||!(await r.json()).id)return new Response('pending',{status:502})
 await call(m.id);await new Promise(r=>setTimeout(r,600))
 }
 return new Response('ok')
})