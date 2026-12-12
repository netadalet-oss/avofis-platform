// Customer case workspace candidate. Inject the existing authenticated API; no second login or credentials.
const states={OPEN:"Dosya açıldı",PROCESSING:"İşlemde",NEEDS_INFO:"Ek bilgi bekleniyor",ANSWERED:"Sonuç hazır",CLOSED:"Kapalı"};
const kinds={REQUEST:"Talep",ACTION:"İşlem isteği",DOCUMENT_TEXT:"Metin evrak",MESSAGE:"Yazışma",PUBLISHED_DOCUMENT:"Yayımlanan evrak"};
const events={OPENED:"Dosya açılışı",STATUS:"Durum değişikliği",...kinds};
const tabs=[["result","Başvuru sonucu"],["details","Dosya bilgileri"],["timeline","Safahat"],["documents","Evraklar"],["requests","Talep ve işlemler"],["messages","Yazışmalar"],["payments","Ödeme bilgileri"]];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const validCaseResult=r=>!!r&&uuid.test(r.id)&&uuid.test(r.intake_id)&&Number.isSafeInteger(r.amount_cents)&&r.amount_cents>0&&r.currency==="EUR"&&typeof r.payment_reference==="string"&&r.payment_reference.length>0&&Number.isFinite(Date.parse(r.paid_at))&&Number.isFinite(Date.parse(r.opened_at))&&Object.hasOwn(states,r.status)&&(r.mode==="TEST"?/^TEST-[0-9A-F]{24}$/.test(r.number):r.mode==="LIVE"&&/^AV-[0-9A-F]{24}$/.test(r.number));
export const caseAmount=cents=>(cents/100).toLocaleString("tr-TR",{style:"currency",currency:"EUR"});
const date=s=>Number.isFinite(Date.parse(s))?new Date(s).toLocaleString("tr-TR"):"Tarih alınamadı";
const node=(tag,value,attrs={})=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value??"");for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const btn=(label,action)=>{const e=node("button",label,{type:"button"});e.addEventListener("click",action);return e;};
function info(root,label,value){const p=node("p");p.append(node("strong",label+": "),node("span",value));root.append(p);}
function textArticle(entry){const e=node("article",undefined,{class:"record"});e.append(node("h4",entry.title),node("p",(entry.sender==="ADMIN"?"AVOfis":"Siz")+" · "+(kinds[entry.kind]||"Kayıt")+" · "+date(entry.created_at)),node("p",entry.body,{style:"white-space:pre-wrap;overflow-wrap:anywhere"}));return e;}
function failClosed(root){root.replaceChildren(node("p","Dosya kaydı doğrulanamadı. Gerçek ödeme veya dosya numarası onaylanmadı.",{role:"alert"}));}
export function renderCaseResult(root,r,onFiles){
 if(!validCaseResult(r)){failClosed(root);return false;}
 root.replaceChildren(node("h2",r.mode==="TEST"?"TEST — Başvuru sonucu":"Başvuru sonucu · Dosya açıldı"));
 root.append(node("p",r.mode==="TEST"?"Bu yalnız test kaydıdır; gerçek ödeme veya dosya açılmadı.":"Ödeme sunucu tarafından doğrulandı. AVOfis dosyanız oluşturuldu. Resmî mahkeme dosyası değildir.",{role:"status"}));
 info(root,"Başvuru referansı",r.intake_id);info(root,r.mode==="TEST"?"Test dosya numarası":"AVOfis dosya numarası",r.number);
 info(root,"Ödeme tutarı",caseAmount(r.amount_cents));info(root,"Ödeme referansı",r.payment_reference);info(root,"Açılış tarihi",date(r.opened_at));
 root.append(btn("Dosyalarıma dön",onFiles));return true;
}
export function mountOfferConsent(root,offer,api,{onAccepted=()=>{}}={}){
 root.replaceChildren();
 if(!offer||offer.phase!=="FORM_READY"||!uuid.test(offer.id)||!Number.isInteger(offer.version)||!Number.isSafeInteger(offer.amount_cents)||offer.amount_cents<=0)return;
 const title=node("h3","Teklif ve form onayı"), label=node("label"), check=node("input",undefined,{type:"checkbox"}), status=node("p","",{role:"status","aria-live":"polite"});
 label.append(check,node("span"," Bu teklif tutarını, kapsamını ve kaydedilmiş form yanıtlarını onaylıyorum."));
 const send=btn("Onayla ve ödeme aşamasına geç",async()=>{
  if(!check.checked||send.disabled)return;
  send.disabled=true;check.disabled=true;status.textContent="Onay kontrol ediliyor…";
  try{const ok=await api.caseAccept(offer.id,offer.version,offer.amount_cents,true);if(ok!==true)throw Error("denied");
   status.textContent="Teklif onayınız kaydedildi. Gerçek ödeme henüz etkin değil. Kesin dosya numarası oluşturulmadı.";
   onAccepted(); // Integration may refresh state; no payment URL or client-side number.
  }catch{status.textContent="Onay kaydedilemedi. Güncel teklif ve hesabınızı kontrol edin.";check.disabled=false;send.disabled=!check.checked;}
 });
 send.disabled=true;check.addEventListener("change",()=>{send.disabled=!check.checked;});
 root.append(title,node("p","Onaylanan ücret: "+caseAmount(offer.amount_cents)),label,send,status);
}
export function mountCaseWorkspace(root,api){
 let seq=0,rows=[],current=null,tab="details",drafts=new Map(),busy=false;
 const status=node("p","",{role:"status","aria-live":"polite"}),list=node("div"),detail=node("div"),filter=node("select",undefined,{"aria-label":"Dosya durumu"}),search=node("input",undefined,{type:"search",placeholder:"Dosya numarası veya konu","aria-label":"Dosyada ara"});
 for(const [v,t] of [["ALL","Tüm dosyalar"],["OPEN","Açık dosyalar"],["CLOSED","Kapalı dosyalar"]])filter.append(node("option",t,{value:v}));
 const reload=btn("Dosyalarımı yenile",()=>void load());
 root.replaceChildren(node("h2","Dosyalarım"),node("p","Yalnız doğrulanmış ve parolalı hesabınıza ait dosyaları görüntülersiniz. Dosya numarası tek başına erişim sağlamaz."),search,filter,reload,status,list,detail);
 function renderList(){
  const q=search.value.toLocaleLowerCase("tr-TR").trim(),f=filter.value;
  const found=rows.filter(r=>(f==="ALL"||(f==="CLOSED"?r.status==="CLOSED":r.status!=="CLOSED"))&&(!q||(r.case_number+" "+r.subject).toLocaleLowerCase("tr-TR").includes(q)));
  list.replaceChildren();if(!found.length)list.append(node("p","Bu sorguda dosya bulunamadı."));
  for(const r of found){if(!uuid.test(r.id)||!Object.hasOwn(states,r.status))continue;const a=node("article",undefined,{class:"record"});a.append(node("h3",r.subject),node("p",r.case_number+" · "+(r.mode==="TEST"?"TEST · ":"")+states[r.status]),btn("Dosyayı aç",()=>void open(r.id,"result")));list.append(a);}
 }
 search.addEventListener("input",renderList);filter.addEventListener("change",renderList);
 function clear(){seq++;busy=false;drafts.clear();rows=[];current=null;tab="details";status.textContent="";list.replaceChildren();detail.replaceChildren();search.value="";filter.value="ALL";}
 async function load(){if(busy)return;const n=++seq;current=null;detail.replaceChildren();rows=[];list.replaceChildren();status.textContent="Dosyalar yükleniyor…";try{const r=await api.caseList();if(n!==seq)return;if(!Array.isArray(r))throw Error("list");rows=r;renderList();status.textContent="";}catch{if(n===seq)status.textContent="Dosyalar alınamadı. Parolalı oturumunuzla yeniden deneyin.";}}
 async function open(id,view="details"){if(!uuid.test(id)||busy)return;const n=++seq;current=null;detail.replaceChildren();status.textContent="Dosya açılıyor…";try{const r=await api.caseDetail(id);if(n!==seq)return;if(!validCaseResult(r)||r.id!==id){failClosed(detail);status.textContent="";return;}current=r;tab=view;draw();status.textContent="";}catch{if(n===seq)status.textContent="Dosyaya erişim doğrulanamadı.";}}
 function draw(){
  if(!current)return;const r=current;detail.replaceChildren(node("h2",r.number+" · "+r.subject),node("p",(r.mode==="TEST"?"TEST · ":"")+states[r.status]));
  const nav=node("nav",undefined,{"aria-label":"Kişisel dosya sekmeleri",class:"case-tabs"}),panel=node("section",undefined,{class:"panel"});
  for(const [id,label] of tabs){const a=btn(label,()=>{if(tab===id||busy)return;tab=id;draw();});a.setAttribute("aria-pressed",String(tab===id));nav.append(a);}
  detail.append(nav,panel);
  if(tab==="result"){renderCaseResult(panel,r,()=>void load());return;}
  if(tab==="details"){panel.append(node("h3","Dosya bilgileri"));info(panel,"Dosya numarası",r.number);info(panel,"Başvuru referansı",r.intake_id);info(panel,"Konu",r.subject);info(panel,"Durum",states[r.status]);info(panel,"Açılış",date(r.opened_at));if(r.closed_at)info(panel,"Kapanış",date(r.closed_at));return;}
  if(tab==="timeline"){panel.append(node("h3","İşlem safahatı"));for(const e of r.timeline||[]){const a=node("article",undefined,{class:"record"});a.append(node("strong",(events[e.event]||"İşlem")+" · "+date(e.occurred_at)),node("p",e.summary));panel.append(a);}return;}
  if(tab==="payments"){panel.append(node("h3",r.mode==="TEST"?"Test ödeme kaydı":"Ödeme bilgileri"));info(panel,"Tutar",caseAmount(r.amount_cents));info(panel,"Referans",r.payment_reference);info(panel,"Tarih",date(r.paid_at));if(r.mode==="TEST")panel.append(node("p","Gerçek tahsilat değildir."));return;}
  const options=tab==="documents"?["DOCUMENT_TEXT","PUBLISHED_DOCUMENT"]:tab==="requests"?["REQUEST","ACTION"]:["MESSAGE"];
  panel.append(node("h3",tabs.find(x=>x[0]===tab)[1]));
  for(const e of (r.submissions||[]).filter(e=>options.includes(e.kind)))panel.append(textArticle(e));
  if(tab==="documents")panel.append(node("p","Bu aday sürüm yalnız metin evrakı kabul eder. PDF, DOCX ve diğer dosya ekleri özel depolama ve tarama kabulünden sonra etkinleştirilir."));
  if(r.status==="CLOSED"){panel.append(node("p","Dosya kapalı; yeni gönderim yapılamaz."));return;}
  const allowed=options.filter(k=>k!=="PUBLISHED_DOCUMENT"),form=node("form"),kind=node("select",undefined,{"aria-label":"Gönderim türü"}),title=node("input",undefined,{"aria-label":"Konu",required:"",minlength:"3",maxlength:"180"}),body=node("textarea",undefined,{"aria-label":"İçerik",required:"",minlength:"3",maxlength:"20000",rows:"6"}),send=node("button","Dosyaya gönder",{type:"submit"});
  for(const k of allowed)kind.append(node("option",kinds[k],{value:k}));
  const key=r.id+":"+tab;
  const saved=drafts.get(key);if(saved){kind.value=saved.kind;title.value=saved.title;body.value=saved.body;}
  function draft(){const values={key,kind:kind.value,title:title.value,body:body.value};const prev=drafts.get(key);if(!prev||prev.kind!==values.kind||prev.title!==values.title||prev.body!==values.body)drafts.set(key,{...values,id:crypto.randomUUID()});}
  for(const x of [kind,title,body])x.addEventListener("input",draft);
  form.append(kind,title,body,send);
  form.addEventListener("submit",async e=>{
   e.preventDefault();if(busy||!form.reportValidity()||!allowed.includes(kind.value))return;draft();
   const d={...drafts.get(key)},n=seq;if(!confirm("Bu kayıt dosyaya iletilecek. Gönderilsin mi?"))return;
   busy=true;for(const x of [kind,title,body,send])x.disabled=true;status.textContent="Gönderim kaydediliyor…";
   try{const result=await api.caseSubmit(r.id,d.id,d.kind,d.title.trim(),d.body.trim());if(n!==seq)return;if(result!==d.id)throw Error("submission");drafts.delete(key);busy=false;await open(r.id,tab);if(seq===n+1&&current?.id===r.id)status.textContent="Gönderiminiz dosyaya kaydedildi. Alındı referansı: "+d.id;}
   catch{if(n===seq){status.textContent="Gönderim doğrulanamadı. Aynı taslakla yeniden deneyebilirsiniz.";for(const x of [kind,title,body,send])x.disabled=false;}}
   finally{if(n===seq)busy=false;}
  });
  panel.append(form);
 }
 async function openResultForApplication(id){if(!uuid.test(id)||busy)return false;const expected=seq+1;await load();if(seq!==expected)return false;const found=rows.find(r=>r.intake_id===id);if(!found){status.textContent="Ödeme ve dosya açılışı henüz doğrulanmadı.";return false;}await open(found.id,"result");return current?.id===found.id;}
 return {load,open,clear,openResultForApplication};
}
