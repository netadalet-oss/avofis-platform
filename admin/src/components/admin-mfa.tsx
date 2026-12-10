"use client";
import {useEffect,useRef,useState} from "react";
import {supabase} from "@/lib/supabase";
import {readAdminAccess} from "@/lib/admin-auth";
import {adminOrigin,deviceMfaAvailable,verifiedFactors,safeTotpUri} from "@/lib/admin-device-mfa";
type Factor={id:string;friendly_name?:string;status:string};
type Enrollment={id:string;qr_code:string;secret:string;uri:string|null};
export function AdminMfa({onVerified,onSignOut}:{onVerified:()=>void;onSignOut:()=>void}){
 const [factors,setFactors]=useState<Factor[]>([]),[devices,setDevices]=useState<Factor[]>([]),[deviceEnabled,setDeviceEnabled]=useState(false),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState(""),[selectedDevice,setSelectedDevice]=useState(""),[enrollment,setEnrollment]=useState<Enrollment|null>(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[hint,setHint]=useState("");
 const lock=useRef(false),active=useRef(false),abort=useRef<AbortController|null>(null);
 useEffect(()=>{active.current=true;setDeviceEnabled(deviceMfaAvailable(process.env.NEXT_PUBLIC_ADMIN_WEBAUTHN_MFA,window.location.origin,window.isSecureContext,typeof PublicKeyCredential!=="undefined"&&!!navigator.credentials));(async()=>{try{const {data,error}=await supabase.auth.mfa.listFactors();if(error)throw error;const list=verifiedFactors(data.all,"totp"),dev=verifiedFactors(data.all,"webauthn");if(active.current){setFactors(list);setDevices(dev);setSelected(list[0]?.id||"");setSelectedDevice(dev[0]?.id||"");setLoaded(true);}}catch{if(active.current)setError("Doğrulama yöntemleri alınamadı. Oturumu yeniden açın.");}})();return()=>{active.current=false;abort.current?.abort();};},[]);
 function begin(){if(lock.current)return false;lock.current=true;setBusy(true);setError("");setHint("");return true;}
 function end(){lock.current=false;if(active.current)setBusy(false);}
 async function finish(){if((await readAdminAccess()).state!=="ready")throw Error("assurance");if(active.current){setCode("");setEnrollment(null);onVerified();}}
 async function enroll(){if(!loaded||factors.length||enrollment||!begin())return;try{
  if((await readAdminAccess()).state!=="mfa")throw Error("access");
  const {data,error}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"AVOfis "+new Date().toISOString().slice(0,19)});
  if(error||!data)throw Error("enroll");if(active.current){setEnrollment({id:data.id,qr_code:data.totp.qr_code,secret:data.totp.secret,uri:safeTotpUri(data.totp.uri,data.totp.secret)});setSelected(data.id);}
 }catch{if(active.current)setError("MFA kaydı başlatılamadı. Hesap güvenlik ayarlarını kontrol edin.");}finally{end();}}
 async function verify(e:React.FormEvent){e.preventDefault();if(!selected||!/^\d{6}$/.test(code)||!begin())return;try{
  const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:selected,code});if(error)throw Error("verify");await finish();
 }catch{if(active.current){setCode("");setError("Kod doğrulanamadı. Güncel kodla yeniden deneyin.");}}finally{end();}}
 async function device(){if(!deviceEnabled||!loaded||enrollment||!begin())return;const controller=new AbortController();abort.current=controller;try{
  if((await readAdminAccess()).state!=="mfa")throw Error("access");
  // Only provider-verified AAL2 is accepted. Never synthesize assurance or bypass RLS.
  const webauthn={rpId:"admin.avofis.com",rpOrigins:[adminOrigin],signal:controller.signal};
  const api=supabase.auth.mfa.webauthn;
  // Never delete/replace an existing factor; use a unique friendly name for new enrollment.
  const result=selectedDevice?await api.authenticate({factorId:selectedDevice,webauthn},{userVerification:"required"} as Parameters<typeof api.authenticate>[1]):await api.register({friendlyName:"AVOfis cihaz "+crypto.randomUUID(),webauthn},{authenticatorSelection:{userVerification:"required",authenticatorAttachment:"platform"}});
  if(result.error||!result.data)throw Error("provider");await finish();
 }catch{if(active.current)setError("Cihaz doğrulaması tamamlanamadı. Sağlayıcı desteği, cihaz veya kayıt kontrolü gerekiyor. Mevcut güvenlik kodu yöntemi kullanılabilir.");}finally{abort.current=null;end();}}
 async function copySecret(){if(!enrollment||!navigator.clipboard)return;try{await navigator.clipboard.writeText(enrollment.secret);setHint("Kurulum anahtarı kopyalandı. Yalnız cihazınızın güvenli parola yöneticisine yapıştırın.");}catch{setHint("Kopyalanamadı. Elle kurulum anahtarını kullanın.");}}
 const inputClass="w-full rounded-xl border border-white/20 bg-slate-950 px-4 py-3";
 return <main className="container-shell py-16"><section className="mx-auto max-w-lg space-y-5 rounded-2xl border border-white/10 bg-white/5 p-8">
 <h1 className="text-2xl font-semibold">Yönetici güvenliği · MFA</h1><p>Yönetim alanı ikinci faktör doğrulaması gerektirir.</p>
 {!loaded&&<p role="status">Doğrulama yöntemleri yükleniyor…</p>}
 {loaded&&deviceEnabled&&!enrollment&&<div className="space-y-3 rounded-xl border border-white/10 p-4"><h2 className="font-semibold">Cihazla doğrulama</h2><p className="text-sm">Telefonunuzun veya bilgisayarınızın ekran kilidini kullanın.</p>{devices.length>1&&<label>Cihaz<select className={inputClass} value={selectedDevice} onChange={e=>setSelectedDevice(e.target.value)}>{devices.map(f=><option key={f.id} value={f.id}>{f.friendly_name||"Cihaz"}</option>)}</select></label>}<button type="button" className="rounded-xl bg-blue-700 p-3" disabled={busy} onClick={()=>void device()}>{devices.length?"Cihazla doğrula":"Cihazı bağla"}</button></div>}
 {loaded&&!deviceEnabled&&<p className="text-sm text-slate-300">Doğrudan parmak izi/PIN ile ikinci faktör, sağlayıcı kabulü tamamlanıncaya kadar kapalıdır. Telefonunuzun doğrulama kodu destekleyen yerleşik parola yöneticisini veya doğrulama uygulamasını kullanabilirsiniz.</p>}
 {loaded&&!factors.length&&!enrollment&&<button type="button" className="rounded-xl bg-blue-700 p-3" disabled={busy} onClick={()=>void enroll()}>Güvenlik kodu kurulumunu aç</button>}
 {enrollment&&<div className="space-y-3"><p>Bu QR kodunu doğrulama kodu destekleyen parola yöneticinize veya doğrulama uygulamanıza ekleyin. Anahtarı paylaşmayın.</p>{enrollment.qr_code.startsWith("data:image/svg+xml")&&<img alt="MFA kayıt QR kodu" src={enrollment.qr_code} width={220} height={220} className="bg-white"/>}{enrollment.uri&&<a href={enrollment.uri} className="block rounded-xl border p-3">Telefondaki parola / doğrulama uygulamasında aç</a>}<p className="text-sm text-slate-300">Bağlantı açılmazsa cihazın parola yöneticisindeki doğrulama kodu ekleme bölümünü kullanın (destek cihazınıza göre değişir).</p><details><summary>Elle kurulum anahtarı</summary><code className="break-all select-all">{enrollment.secret}</code><button type="button" className="block underline mt-2" onClick={()=>void copySecret()}>Kurulum anahtarını kopyala</button></details></div>}
 {factors.length>1&&<label>Doğrulama yöntemi<select className={inputClass} value={selected} onChange={e=>setSelected(e.target.value)}>{factors.map(f=><option key={f.id} value={f.id}>{f.friendly_name||"Doğrulama uygulaması"}</option>)}</select></label>}
 {selected&&<form onSubmit={verify} className="space-y-3"><label htmlFor="mfa-code">6 haneli güvenlik kodu</label><input id="mfa-code" className={inputClass} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} maxLength={6} required/><button className="rounded-xl bg-emerald-700 p-3" disabled={busy||code.length!==6}>Doğrula ve devam et</button></form>}
 {hint&&<p role="status">{hint}</p>}{error&&<p role="alert" className="text-red-300">{error}</p>}
 <button type="button" className="underline" disabled={busy} onClick={()=>{setEnrollment(null);setCode("");onSignOut();}}>Çıkış yap</button>
 </section></main>;
}
