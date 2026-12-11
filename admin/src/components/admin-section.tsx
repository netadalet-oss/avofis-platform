"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
import {readAdminAccess} from "@/lib/admin-auth";
import {supabase} from "@/lib/supabase";
import {getSection,type SectionId} from "@/lib/admin-sections";
import {AdminContentRegister} from "@/components/admin-content-register";
const tableLabels:Record<string,string>={profiles:"Profiller",media_assets:"Medya kayıtları",topics:"Forum konuları",posts:"Forum gönderileri",jobs:"İlanlar",applications:"Kariyer başvuruları",pages:"CMS sayfaları",site_settings:"Site ayarları",avofis_cms_audit:"CMS denetim olayları",avofis_intake:"Hizmet başvuruları"};
export function AdminSection({id}:{id:SectionId}){
 const section=getSection(id);
 const [counts,setCounts]=useState<Record<string,number|null>>({}),[role,setRole]=useState(""),[busy,setBusy]=useState(true),[message,setMessage]=useState(""),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;setBusy(true);setCounts({});setRole("");setMessage("");(async()=>{
  try{
   if((await readAdminAccess()).state!=="ready")throw Error("ACCESS");
   if(id==="users"||id==="roles"){
    const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw Error("ACCESS");
    const {data,error:profileError}=await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
    if(profileError||!data)throw Error("ACCESS");
    if(active)setRole(data.role==="super_admin"?"Üst yönetici":data.role==="admin"?"Yönetici":"Doğrulanamadı");
   }
   const rows=await Promise.all(section.tables.map(async table=>{const {count,error}=await supabase.from(table).select("id",{head:true,count:"exact"});return [table,error?null:count] as const;}));
   if(active)setCounts(Object.fromEntries(rows));
  }catch{if(active)setMessage("Yetkili kayıt sorgusu tamamlanamadı. Oturum ve erişim izinlerini kontrol edin.");}finally{if(active)setBusy(false);}
 })();return()=>{active=false;};},[id,section,refresh]);
 return <main><SiteHeader/><section className="container-shell py-10 space-y-5"><Link href="/" className="underline">Yönetim merkezine dön</Link><h1 className="text-3xl font-semibold">{section.title}</h1><p>{section.description}</p><p role="status">{busy?"Yetki doğrulanıyor…":message}</p>{role&&<article className="panel p-5"><h2>Kendi hesabınız</h2><p>{role} · MFA doğrulandı</p></article>}{section.tables.length>0&&<><p className="text-sm text-slate-400">Yalnız mevcut RLS ve erişim izinleriyle görülebilen kayıtlar; sıfır, sistemde hiç kayıt bulunmadığı anlamına gelmez.</p><div className="grid gap-3 md:grid-cols-3">{section.tables.map(table=><article className="panel p-5" key={table}><p>{tableLabels[table]}</p><p className="text-2xl font-semibold">{busy?"…":counts[table]??"Doğrulanamadı"}</p></article>)}</div><button className="rounded border p-3" disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Yenile</button></>}<div className="flex flex-wrap gap-3">{section.links.map(link=><Link className="rounded bg-blue-700 p-3" key={link.href} href={link.href}>{link.label}</Link>)}<Link className="rounded border p-3" href={"/settings#"+section.field}>İlgili hazırlık bilgilerini aç ve kaydet</Link></div>{id==="media"&&<AdminContentRegister table="media_assets"/>}{id==="forum"&&<><AdminContentRegister table="topics"/><AdminContentRegister table="posts"/></>}{id==="careers"&&<><AdminContentRegister table="jobs"/><AdminContentRegister table="applications"/></>}<p className="text-sm text-slate-400">Bu ekran mevcut yetki sınırlarını değiştirmez. Henüz kabul edilmemiş işlemler etkinleştirilmez.</p></section><SiteFooter/></main>;
}
