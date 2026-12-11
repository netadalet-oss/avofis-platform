import {config} from './guest-config.mjs';
let access=null,user=null,busy=false;
const $=id=>document.getElementById(id);
const status=s=>$('status').textContent=s;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const validClaim=(number,code)=>/^AV-[0-9A-F]{24}$/.test(number)&&/^[0-9a-f]{64}$/.test(code);
export function createTrackingApi({url,key},fetchImpl=fetch){
 let token=null,uid=null;
 if(url!=='https://akigckpsktdxudumiwvm.supabase.co'||!key.startsWith('sb_publishable_'))throw Error('CONFIG_REQUIRED');
 async function request(path,{method='GET',body,auth=false}={}){
  if(auth&&!token)throw Error('LOGIN_REQUIRED');
  const headers={apikey:key,Accept:'application/json'};if(auth)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';
  const r=await fetchImpl(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('FAILED');if(r.status===204)return null;return r.json();
 }
 async function verify(){try{const u=await request('/auth/v1/user',{auth:true});if(!UUID.test(u.id)||!u.email_confirmed_at||u.is_anonymous===true||(uid&&uid!==u.id))throw Error('VERIFIED_EMAIL_REQUIRED');uid=u.id;return uid;}catch(e){token=null;uid=null;throw e;}}
 async function login(email,password){token=null;uid=null;const r=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});if(typeof r.access_token!=='string')throw Error('LOGIN_FAILED');token=r.access_token;return verify();}
 async function signup(email,password){token=null;uid=null;await request('/auth/v1/signup',{method:'POST',body:{email,password}});}
 async function logout(){try{if(token)await request('/auth/v1/logout',{method:'POST',auth:true});}finally{token=null;uid=null;}}
 async function claim(number,code){await verify();if(!validClaim(number,code))return false;return (await request('/rest/v1/rpc/avofis_guest_claim',{method:'POST',auth:true,body:{p_case:number,p_code:code}}))===true;}
 async function list(){await verify();const rows=await request('/rest/v1/rpc/avofis_guest_my_cases',{method:'POST',auth:true,body:{}});if(!Array.isArray(rows))throw Error('INVALID_LIST');return rows;}
 return {login,signup,logout,claim,list,hasSession:()=>!!uid};
}
function mount(){
 let api;try{api=createTrackingApi(config);}catch{status('Takip bağlantısı henüz etkin değil.');return;}
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 const toggle=on=>{$('auth').hidden=on;$('member').hidden=!on;if(!on){$('records').replaceChildren();$('claim-form').reset();}};
 const task=async fn=>{if(busy)return;busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;status('');try{await fn();}catch{if(!api.hasSession())toggle(false);status('İşlem doğrulanamadı. Bilgilerinizi ve e-posta doğrulamanızı kontrol edin.');}finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false;}};
 const list=async()=>{const rows=await api.list();$('records').replaceChildren();if(!rows.length){const p=document.createElement('p');p.textContent='Bağlı dosya bulunmuyor.';$('records').append(p);}for(const r of rows){const a=document.createElement('article');a.className='record';const h=document.createElement('h3');h.textContent=r.case_number;const p=document.createElement('p');p.textContent=r.subject;const s=document.createElement('p');s.textContent='Takip hesabınıza bağlandı.';a.append(h,p,s);$('records').append(a);}};
 $('auth-form').addEventListener('submit',e=>{e.preventDefault();void task(async()=>{await api.login($('email').value.trim(),$('password').value);$('password').value='';toggle(true);await list();status('Giriş yapıldı.');});});
 $('signup').addEventListener('click',()=>{if(!$('auth-form').reportValidity())return;void task(async()=>{await api.signup($('email').value.trim(),$('password').value);$('password').value='';status('Ücretsiz üyelik talebi alındı. E-posta doğrulaması gerekirse bağlantıyı açıp giriş yapın.');});});
 $('claim-form').addEventListener('submit',e=>{e.preventDefault();void task(async()=>{const n=$('case-number').value.trim().toUpperCase(),c=$('claim-code').value.trim();if(!await api.claim(n,c)){status('Dosya numarası veya kod geçersiz, süresi dolmuş ya da e-posta eşleşmiyor.');return;}$('claim-form').reset();status('Dosya hesabınıza bağlandı.');try{await list();}catch{status('Dosya bağlandı. Listeyi yeniden açabilirsiniz.');}});});
 $('refresh').addEventListener('click',()=>void task(list));$('logout').addEventListener('click',()=>void task(async()=>{try{await api.logout();}finally{toggle(false);status('Çıkış yapıldı.');}}));
}
if(typeof document!=='undefined')mount();
