"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {readAdminAccess} from "@/lib/admin-auth";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
const queries=[["pages","CMS sayfaları"],["site_settings","Site ayarları"],["avofis_cms_audit","CMS denetim olayları"]] as const;
export default function Dashboard(){
 const [counts,setCounts]=useState<Record<string,number|null>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(true),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let live=true;(async()=>{setBusy(true);setError("");setCounts({});try{if((await readAdminAccess()).state!=="ready")throw Error("access");const results=await Promise.all(queries.map(async ([table])=>{const {count,error}=await supabase.from(table).select("id",{count:"exact",head:true});return [table,error?null:count] as const;}));if(live)setCounts(Object.fromEntries(results));}catch{if(live)setError("Yönetim verisi doğrulanamadı.");}finally{if(live)setBusy(false);}})();return()=>{live=false;};},[refresh]);
 return <main><SiteHeader/><section className="container-shell py-12 space-y-6"><h1 className="text-3xl font-semibold">Yönetim özeti</h1><p>Canlı AVOfis veritabanından yalnız yönetici + MFA yetkisiyle alınan sayılar.</p><button className="rounded border p-2" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Yenile</button>{error&&<p role="alert">{error}</p>}<div className="grid gap-4 md:grid-cols-3">{queries.map(([table,title])=><article key={table} className="panel p-6"><p>{title}</p><p className="text-3xl font-semibold mt-3">{busy?"…":counts[table]??"Doğrulanamadı"}</p></article>)}</div><div className="flex flex-wrap gap-4"><Link className="rounded bg-blue-700 p-3" href="/cases">Başvuru işlem masası</Link><Link className="rounded border p-3" href="/cms">CMS düzenle</Link><Link className="rounded border p-3" href="/audit">Denetim izini aç</Link><Link className="rounded border p-3" href="/settings">Hazırlık merkezi</Link><a className="rounded border p-3" href="https://avofis.com/" target="_blank" rel="noopener noreferrer">Kamu portalı</a></div><p className="text-sm text-slate-400">Kurum gönderimi, ödeme, müşteri dosyası ve diğer iş modülleri ayrıca teknik kabul gerektirir.</p></section><SiteFooter/></main>;
}
