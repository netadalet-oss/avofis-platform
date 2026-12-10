"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {readAdminAccess} from "@/lib/admin-auth";
type Factor={id:string;friendly_name?:string;status:string};
type Enrollment={id:string;qr_code:string;secret:string};
export function AdminMfa({onVerified,onSignOut}:{onVerified:()=>void;onSignOut:()=>void}){
 const [factors,setFactors]=useState<Factor[]>([]),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState(""),[enrollment,setEnrollment]=useState<Enrollment|null>(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;(async()=>{try{const {data,error}=await supabase.auth.mfa.listFactors();if(error)throw error;const list=data.totp.filter(f=>f.status==="verified");if(active){setFactors(list);setSelected(list[0]?.id||"");setLoaded(true);}}catch{if(active)setError("Doğrulama yöntemleri alınamadı. Oturumu yeniden açın.");}})();return()=>{active=false;};},[]);
 async function enroll(){if(busy||!loaded||factors.length||enrollment)return;setBusy(true);setError("");try{
  const access=await readAdminAccess();if(access.state!=="mfa")throw Error("access");
  const {data,error}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"AVOfis "+new Date().toISOString().slice(0,19)});
  if(error||!data)throw Error("enroll");setEnrollment({id:data.id,qr_code:data.totp.qr_code,secret:data.totp.secret});setSelected(data.id);
 }catch{setError("MFA kaydı başlatılamadı. Hesap güvenlik ayarlarını kontrol edin.");}finally{setBusy(false);}}
 async function verify(e:React.FormEvent){e.preventDefault();if(busy||!selected||!/^\d{6}$/.test(code))return;setBusy(true);setError("");try{
  const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:selected,code});if(error)throw Error("verify");
  const access=await readAdminAccess();if(access.state!=="ready")throw Error("assurance");
  setCode("");setEnrollment(null);onVerified();
 }catch{setCode("");setError("Kod doğrulanamadı. Güncel kodla yeniden deneyin.");}finally{setBusy(false);}}
 const inputClass="w-full rounded-xl border border-white/20 bg-slate-950 px-4 py-3";
 return <main className="container-shell py-16"><section className="mx-auto max-w-lg space-y-5 rounded-2xl border border-white/10 bg-white/5 p-8">
 <h1 className="text-2xl font-semibold">Yönetici güvenliği · MFA</h1><p>Yönetim alanını açmak için doğrulama uygulamanızdaki altı haneli kod gereklidir.</p>
 {!loaded&&<p role="status">Doğrulama yöntemleri yükleniyor…</p>}
 {loaded&&!factors.length&&!enrollment&&<button type="button" className="rounded-xl bg-blue-700 p-3" disabled={busy} onClick={enroll}>Doğrulama uygulamasını bağla</button>}
 {enrollment&&<div className="space-y-3"><p>Telefonunuzdaki doğrulama uygulamasına bu QR kodunu ekleyin. Bu bilgileri paylaşmayın.</p>{enrollment.qr_code.startsWith("data:image/svg+xml")&&<img alt="MFA kayıt QR kodu" src={enrollment.qr_code} width={220} height={220} className="bg-white"/>}<details><summary>Elle kurulum anahtarı</summary><code className="break-all select-all">{enrollment.secret}</code></details></div>}
 {factors.length>1&&<label>Doğrulama yöntemi<select className={inputClass} value={selected} onChange={e=>setSelected(e.target.value)}>{factors.map(f=><option key={f.id} value={f.id}>{f.friendly_name||"Doğrulama uygulaması"}</option>)}</select></label>}
 {selected&&<form onSubmit={verify} className="space-y-3"><label htmlFor="mfa-code">6 haneli kod</label><input id="mfa-code" className={inputClass} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} maxLength={6} required/><button className="rounded-xl bg-emerald-700 p-3" disabled={busy||code.length!==6}>Doğrula ve devam et</button></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <button type="button" className="underline" disabled={busy} onClick={()=>{setEnrollment(null);setCode("");onSignOut();}}>Çıkış yap</button>
 </section></main>;
}
