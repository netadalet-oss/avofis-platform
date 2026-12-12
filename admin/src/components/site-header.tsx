"use client";
import Link from "next/link";
import {useRouter,usePathname} from "next/navigation";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {primary,sections} from "@/lib/admin-sections";

const groups=[
 {title:"Yönetim merkezi",paths:["/","/dashboard"]},
 {title:"Müşteri ve iş işlemleri",paths:["/cases","/guest-intake","/notifications","/careers"]},
 {title:"İçerik ve kaynaklar",paths:["/cms","/menus","/media","/forum","/statutes"]},
 {title:"Yetki ve sistem",paths:["/users","/roles","/audit","/analytics","/settings"]}
];
const items=[...primary.map(x=>({href:x.href,label:x.label})),...sections.map(x=>({href:"/"+x.id,label:x.title}))];
const labels:Record<string,string>={"/":"Ana sayfa","/dashboard":"Yönetim özeti","/cases":"Başvuru işlem masası","/cms":"İçerik yönetimi","/audit":"Denetim izi","/settings":"Sistem ve hazırlık"};
export function SiteHeader(){
 const router=useRouter(),path=usePathname(),[open,setOpen]=useState(false);
 const login=path==="/login"||path==="/auth/login";
 useEffect(()=>{setOpen(false);},[path]);
 useEffect(()=>{const handle=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);},[]);
 if(login)return <header className="w-full border-b border-white/10 bg-black/20"><div className="container-shell px-6 py-4"><p className="text-sm text-slate-400">AVOfis / LarenLex</p><p className="text-lg font-semibold">Yönetici girişi</p></div></header>;
 const title=labels[path]??items.find(x=>x.href===path)?.label??"Yönetim paneli";
 return <div className="admin-workspace-nav" data-open={open?"true":"false"}>
  <header className="admin-topbar"><Link href="/" className="admin-brand"><span className="admin-monogram" aria-hidden="true">AV</span><span><strong>AVOfis</strong><small>LarenLex · Yönetim</small></span></Link><span className="admin-current-title">{title}</span><button type="button" className="admin-menu-toggle" aria-controls="admin-sidebar" aria-expanded={open} onClick={()=>setOpen(!open)}>☰ Menü</button></header>
  <aside className="admin-sidebar" id="admin-sidebar"><p className="admin-sidebar-title">Yönetici çalışma alanı</p><nav aria-label="Yönetim menüsü">{groups.map(group=><div key={group.title}><p className="admin-menu-group">{group.title}</p>{group.paths.map(href=>{const item=items.find(x=>x.href===href);if(!item)return null;return <Link key={href} href={href} aria-current={path===href?"page":undefined} onClick={()=>setOpen(false)}>{labels[href]??item.label}</Link>;})}</div>)}</nav><div className="admin-sidebar-end"><p>Yetkili yönetici · MFA</p><button type="button" onClick={async()=>{await supabase.auth.signOut();router.replace("/auth/login");}}>Çıkış yap</button></div></aside>
 </div>;
}
