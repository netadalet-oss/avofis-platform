"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {readAdminAccess} from "@/lib/admin-auth";
type Table="jobs"|"topics"|"media_assets"|"posts"|"applications";
type Field={key:string;label:string;max:number;min:number;options?:string[]};
type RecordRow=Record<string,string|null>;
const configs:Record<Table,{label:string;columns:string;fields:Field[]}>={
 jobs:{label:"İç ilan kayıtları",columns:"id,title,description,office_id,created_at",fields:[{key:"title",label:"İlan başlığı",min:3,max:180},{key:"description",label:"Açıklama",min:10,max:8000}]},
 topics:{label:"Forum konu kayıtları",columns:"id,title,created_by,created_at",fields:[{key:"title",label:"Konu başlığı",min:3,max:180}]},
 media_assets:{label:"Medya referansları",columns:"id,name,type,url,created_at",fields:[{key:"name",label:"Dosya adı",min:1,max:180},{key:"type",label:"Tür",min:1,max:20,options:["document","image","video","audio","other"]},{key:"url",label:"Gizli bilgi içermeyen HTTPS adresi",min:9,max:500}]},
 posts:{label:"Mevcut forum gönderileri",columns:"id,topic_id,content,created_at",fields:[]},
 applications:{label:"Kariyer başvuruları (sınırlı metadata)",columns:"id,job_id,created_at",fields:[]}
};
export function AdminContentRegister({table}:{table:Table}){
 const c=configs[table];
 const [rows,setRows]=useState<RecordRow[]>([]),[busy,setBusy]=useState(true),[error,setError]=useState(""),[status,setStatus]=useState(""),[edit,setEdit]=useState<string|null>(null),[draft,setDraft]=useState<Record<string,string>>({}),[original,setOriginal]=useState<RecordRow|null>(null),[page,setPage]=useState(0),[more,setMore]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{let active=true;setBusy(true);setError("");setRows([]);(async()=>{
  try{if((await readAdminAccess()).state!=="ready")throw Error("ACCESS");
   const {data,error}=await supabase.from(table).select(c.columns).order("created_at",{ascending:false,nullsFirst:false}).order("id").range(page*25,page*25+25);
   if(error||!data)throw Error("READ");if(active){setRows((data as unknown as RecordRow[]).slice(0,25));setMore(data.length>25);}
  }catch{if(active)setError("Kayıtlar doğrulanamadı. Oturum veya yetkiyi kontrol edin.");}finally{if(active)setBusy(false);}
 })();return()=>{active=false;};},[table,c,page,reload]);
 function start(row?:RecordRow){setOriginal(row?{...row}:null);setEdit(row?row.id:"new");setDraft(Object.fromEntries(c.fields.map(f=>[f.key,row?.[f.key]??f.options?.[0]??""])));setStatus("");setError("");}
 async function save(){
  if(!edit||busy)return;const value:Record<string,string>={};
  for(const f of c.fields){const v=(draft[f.key]??"").trim();if(v.length<f.min||v.length>f.max||(f.options&&!f.options.includes(v))){setError(f.label+" geçerli değil.");return;}value[f.key]=v;}
  if(table==="media_assets"&&!/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?(\/[A-Za-z0-9._~/%+,-]*)?$/.test(value.url)){setError("HTTPS adresi geçersiz; parola, sorgu parametresi veya özel anahtar içermemeli.");return;}
  setBusy(true);setError("");setStatus("");
  try{
   if((await readAdminAccess()).state!=="ready")throw Error("ACCESS");
   if(edit==="new"&&table==="topics"){const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw Error("ACCESS");value.created_by=user.id;}
   let q=edit==="new"?supabase.from(table).insert(value):supabase.from(table).update(value).eq("id",edit);
   if(edit!=="new"){if(!original||original.id!==edit)throw Error("STALE");for(const f of c.fields){const old=original[f.key];q=old==null?q.is(f.key,null):q.eq(f.key,old);}}
   const {data,error}=await q.select("id").single();if(error||!data?.id)throw Error("SAVE");
   setEdit(null);setOriginal(null);setDraft({});setStatus("İç kayıt kaydedildi. Kamuya yayın yapılmadı.");setPage(0);setReload(n=>n+1);
  }catch{setError("Kaydetme doğrulanamadı veya kayıt başka oturumda değişti. Vazgeçip yenileyin; kaydı kontrol etmeden tekrar oluşturmayın.");}finally{setBusy(false);}
 }
 return <article className="panel p-5 space-y-4"><h2 className="font-semibold text-xl">{c.label}</h2><p className="text-sm text-slate-400">Yalnız MFA doğrulamalı yönetici erişimi. Kamuya yayın, dosya yükleme ve silme kapalıdır.</p>
 {c.fields.length>0&&<button type="button" className="rounded border p-2" disabled={busy||edit!==null} onClick={()=>start()}>Yeni iç kayıt</button>}
 <p role="status">{status|| (busy?"İşlem sürüyor…":"")}</p>{error&&<p role="alert">{error}</p>}
 {edit!==null&&<div className="space-y-3 rounded border p-3">{c.fields.map(f=><label key={f.key} className="block">{f.label}{f.options?<select className="block w-full bg-slate-900 rounded p-2" value={draft[f.key]??""} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))} disabled={busy}>{f.options.map(o=><option key={o}>{o}</option>)}</select>:<textarea className="block w-full bg-slate-900 rounded p-2" rows={f.max>500?5:2} maxLength={f.max} value={draft[f.key]??""} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))} disabled={busy}/>}</label>)}<button className="rounded bg-blue-700 p-3 mr-3" disabled={busy} onClick={()=>void save()}>Kaydet</button><button className="rounded border p-3" disabled={busy} onClick={()=>{setEdit(null);setDraft({});}}>Vazgeç</button></div>}
 {!busy&&!error&&rows.length===0&&<p>Bu alanda henüz kayıt yok.</p>}
 <div className="grid gap-3">{rows.map(row=><div className="rounded border p-3 break-words" key={row.id}><strong>{row.title||row.name||"Kayıt "+row.id}</strong>{row.description&&<p className="whitespace-pre-wrap">{row.description}</p>}{row.content&&<p className="whitespace-pre-wrap">{row.content}</p>}{row.type&&<p>{row.type}</p>}{row.url&&<p className="text-sm">{row.url}</p>}<p className="text-xs text-slate-400">{row.created_at||"Tarih yok"}</p>{row.job_id&&<p className="text-xs">İlan: {row.job_id}</p>}{c.fields.length>0&&<button className="underline" disabled={busy||edit!==null} onClick={()=>start(row)}>Düzenle</button>}</div>)}</div>
 <div className="flex flex-wrap gap-3"><button className="rounded border p-2" disabled={busy||page===0||edit!==null} onClick={()=>setPage(p=>p-1)}>Önceki</button><span>Sayfa {page+1}</span><button className="rounded border p-2" disabled={busy||!more||edit!==null} onClick={()=>setPage(p=>p+1)}>Sonraki</button><button className="rounded border p-2" disabled={busy||edit!==null} onClick={()=>setReload(n=>n+1)}>Yenile</button></div></article>;
}
