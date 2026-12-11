"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
import {readAdminAccess} from "@/lib/admin-auth";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
type Event={id:string;occurred_at:string;actor_id:string|null;actor_kind:string;target_table:string;target_id:string;action:string;before_sha256:string|null;after_sha256:string};
const PAGE=30;
export default function AuditPage(){
 const [rows,setRows]=useState<Event[]>([]),[count,setCount]=useState<number|null>(null),[page,setPage]=useState(0),[filter,setFilter]=useState("all"),[source,setSource]=useState("cms"),[error,setError]=useState(""),[busy,setBusy]=useState(true),[reload,setReload]=useState(0);
 useEffect(()=>{let active=true;(async()=>{setBusy(true);setError("");setRows([]);setCount(null);try{
  if((await readAdminAccess()).state!=="ready")throw Error("access");
  let query=supabase.from(source==="cms"?"avofis_cms_audit":"avofis_admin_content_audit").select("id,occurred_at,actor_id,target_table,target_id,action,before_sha256,after_sha256"+(source==="cms"?",actor_kind":""),{count:"exact"}).order("occurred_at",{ascending:false}).order("id",{ascending:false});
  if(filter!=="all")query=query.eq("target_table",filter);
  const {data,error,count}=await query.range(page*PAGE,page*PAGE+PAGE-1);
  if(error||count===null)throw Error("query");
  if(active){setRows((data as unknown as Event[]).map(r=>({...r,actor_kind:source==="cms"?r.actor_kind:"ACCOUNT"})));setCount(count);}
 }catch{if(active)setError("Denetim kayıtları doğrulanamadı. Oturum ve erişim yetkisini kontrol edin.");}finally{if(active)setBusy(false);}})();return()=>{active=false;};},[page,filter,reload,source]);
 return <main><SiteHeader/><section className="container-shell py-12 space-y-6"><Link href="/dashboard" className="underline">← Yönetim özeti</Link>
 <h1 className="text-3xl font-semibold">Yönetim denetim izi</h1><p className="text-slate-300">İçerik metni kopyalanmaz. Yalnız gerçek veritabanı değişikliklerinin önceki ve sonraki SHA-256 değerleri tutulur. Eski geçmiş geriye dönük üretilmez.</p>
 <div className="flex flex-wrap gap-3"><label>Denetim alanı <select className="rounded border bg-slate-950 p-2" value={source} onChange={e=>{setPage(0);setFilter("all");setSource(e.target.value);}}><option value="cms">CMS</option><option value="content">İç içerik kayıtları</option></select></label><label>Kaynak <select className="rounded border bg-slate-950 p-2" value={filter} onChange={e=>{setPage(0);setFilter(e.target.value);}}><option value="all">Tümü</option>{source==="cms"?<><option value="pages">Sayfalar</option><option value="site_settings">Site ayarları</option></>:<><option value="jobs">Kariyer</option><option value="topics">Forum konuları</option><option value="media_assets">Medya</option></>}</select></label><button className="rounded border p-2" disabled={busy} onClick={()=>setReload(v=>v+1)}>Yenile</button></div>
 {busy?<p role="status">Kayıtlar yükleniyor…</p>:error?<p role="alert" className="text-red-300">{error}</p>:<><p>Toplam doğrulanmış kayıt: {count}</p>{!rows.length&&<p>Bu kapsamda henüz değişiklik kaydı yok.</p>}
 <div className="space-y-3">{rows.map(r=><article key={r.id} className="panel p-4"><div className="flex flex-wrap gap-2 justify-between"><strong>{({pages:"Sayfa",site_settings:"Site ayarı",jobs:"İlan",topics:"Forum konusu",media_assets:"Medya"} as Record<string,string>)[r.target_table]||r.target_table} · {r.action==="INSERT"?"Oluşturma":"Güncelleme"}</strong><time dateTime={r.occurred_at}>{new Date(r.occurred_at).toLocaleString("tr-TR")}</time></div><p className="mt-2 text-sm">İşlem: {r.actor_kind==="ACCOUNT"?"Doğrulanmış hesap":"Sistem"}{r.actor_id?" · "+r.actor_id.slice(0,8)+"…":""} · Kayıt {r.target_id.slice(0,8)}…</p><details className="mt-2"><summary>Hash kanıtı</summary><p className="break-all font-mono text-xs">Önce: {r.before_sha256??"Yeni kayıt"}</p><p className="break-all font-mono text-xs">Sonra: {r.after_sha256}</p></details></article>)}</div>
 <div className="flex gap-4"><button className="rounded border p-2" disabled={page===0} onClick={()=>setPage(v=>v-1)}>Önceki</button><button className="rounded border p-2" disabled={count===null||(page+1)*PAGE>=count} onClick={()=>setPage(v=>v+1)}>Sonraki</button></div></>}</section><SiteFooter/></main>;
}
