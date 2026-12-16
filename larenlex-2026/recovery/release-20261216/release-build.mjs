import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync('public/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync('public/'+f,s);
const rules=JSON.parse(fs.readFileSync('publication.json','utf8'));
const records=[];
for(const [id,r] of Object.entries(rules)){
 assert(/^P\d+\/\d+$/.test(id)&&['internal','service','component'].includes(r.status));
 if(r.status==='internal')continue;
 assert(r.name.trim()&&!/<!--|KAYIP KART|revizyon kartı|AVOfis konumu|v\d{2}\)/i.test(r.name),id);
 if(r.status==='component')assert.equal(rules[r.parent]?.status,'service');
 records.push({service_id:id,service_name:r.name,group_id:r.group,parent:r.parent});
}
assert.equal(new Set(records.map(x=>x.service_id)).size,records.length);
write('services.json',JSON.stringify(records));
function patch(file,from,to){
 const s=read(file);assert(s.includes(from),file+' missing '+from.slice(0,40));
 write(file,s.replace(from,()=>to));
}
function span(file,a,b,v){
 const s=read(file),i=s.indexOf(a),j=s.indexOf(b,i+1);
 assert(i>=0&&j>i,file+' '+a);write(file,s.slice(0,i)+v+s.slice(j));
}
span('dual-home.mjs','const hiddenIds=',"for(const branch of document.querySelectorAll('[data-service-group]')",`
let serviceInventory;
function loadInventory(){
 return serviceInventory??=fetch('/services.json',{cache:'no-store'}).then(async r=>{
 if(!r.ok)throw Error('catalog');
 const rows=await r.json();return rows.filter(x=>!x.parent);
 }).catch(e=>{serviceInventory=null;throw e});
}
`);
span('catalog.mjs','// Internal','let services=', '');
span('catalog.mjs','const hierarchy=',"const category=",`
const hierarchy=[
 ['Türkiye – Avrupa Hukuku',['sinir','gumruk']],
 ['Yargı ve İnsan Hakları',['vergi','veri']],
 ['Özel Hukuk ve Ticaret',['borc','sozlesme','ticaret','banka','tuketici']],
 ['Danışmanlık ve Uyuşmazlık Çözümü',['uyusmazlik','aile','konut']],
 ['Yaşam ve Uluslararası Hareketlilik',['oturum','egitim','ulasim','calisma','sosyal']]
];
`);
patch('catalog.mjs',"parent.add(new Option('Tüm hizmet grupları',''));",'');
patch('catalog.mjs',"category.replaceChildren(new Option('Tüm alt kategoriler',''));","category.replaceChildren();");
patch('catalog.mjs','label.before(mainLabel,parent);',"label.before(mainLabel,parent);parent.size=5;category.size=5;");
span('catalog.mjs','  if(new URL(URL_BASE)',"  if(!r.ok)", "  const r=await fetch('/services.json',{cache:'no-store'});\n");
patch('catalog.mjs','Number(r.headers.get("content-range")?.split("/")[1])!==list.length||','');
span('catalog.mjs','  services=list.filter','if(!services.length)',"  services=list.filter(s=>!s.parent);for(const s of services)s.parts=list.filter(p=>p.parent===s.service_id);");
patch('catalog.mjs',"item.append(actions);content.append(item);",`
item.append(actions);
if(s.parts.length){
 const d=node('details');d.append(node('summary','İlgili belge ve işlemler ('+s.parts.length+')'));
 const pages=node('div');for(const part of s.parts)pages.append(link(part.service_name,'/formlar?'+new URLSearchParams({service:part.service_id})));
 boundChoices(pages,5,(a,b)=>rangeGroup(a,b));d.append(pages);item.append(d);
}
content.append(item);
`);
patch('catalog.mjs',"normalize(s.service_id+' '+s.service_name+' '+names.get(s.group_id))","normalize([s.service_id,s.service_name,names.get(s.group_id),...s.parts.flatMap(p=>[p.service_id,p.service_name])].join(' '))");
patch('catalog.mjs',"if(!items.length)continue;", "if(!items.length)continue;");
patch('catalog.mjs',"if(g||q)for(const e", "if(g||q||parent.value!=='')for(const e");
span('workbench.mjs','if(services.length!==554)', 'refreshSearch();msg(',`
const res=await fetch('/services.json',{cache:'no-store'});if(!res.ok)throw Error('catalog');
const catalog=await res.json(),byId=new Map(services.map(s=>[s.service_id,s]));
if(!services.length||byId.size!==services.length||!catalog.every(x=>byId.has(x.service_id)))throw Error('incomplete');
services=catalog.map(x=>({...byId.get(x.service_id),...x}));`);
patch('workbench.mjs',"const filtered=services.filter(s=>","const filtered=services.filter(s=>!s.parent).filter(s=>");
patch('workbench.mjs',"$('service').value=selected;await loadService(selected);","ensureService(selected);await loadService(selected);");
patch('workbench.mjs',"$('service').value=d.service;await loadService", "ensureService(d.service);await loadService");
patch('workbench.mjs',"function refreshSearch()",`
function ensureService(id){
 const sel=$('service'),s=services.find(x=>x.service_id===id);
 if(!s)return;
 if(![...sel.options].some(o=>o.value===id)){if(sel.options.length>=5)sel.remove(sel.options.length-1);sel.add(new Option(s.service_name,id));}
 sel.value=id;
}
let offset=0;
function refreshSearch(paging=false)`);
patch('workbench.mjs',"options($('service'),rows,'Hizmet seçin ('+filtered.length+')');if(current)$('service').value=old;",`
if(paging!==true)offset=0;
const available=rows.filter(([id])=>id!==old),size=current?3:4;
if(offset>=available.length)offset=0;
options($('service'),available.slice(offset,offset+size),'Hizmet seçin ('+filtered.length+')');
if(current)ensureService(old);
let bar=$('service-pages');
if(!bar){bar=document.createElement('div');bar.id='service-pages';$('service').after(bar);}
bar.replaceChildren();
for(const [label,step] of [['Önceki',-1],['Sonraki',1]]){
 const b=document.createElement('button');b.type='button';b.textContent=label;
 b.disabled=step<0?offset===0:offset+size>=available.length;
 b.onclick=()=>{offset+=step*size;refreshSearch(true)};bar.append(b);
}
bar.hidden=available.length<=size;
`);
const front=read('professional-front.mjs'),cut=front.indexOf('const listing=document.getElementById("aw-listings")');assert(cut>0);write('professional-front.mjs',front.slice(0,cut));
for(const f of ['discovery.css','discovery.mjs'])fs.copyFileSync(f,'public/'+f);
for(const f of ['index.html','catalog.html','workbench.html'])patch(f,'</head>','<link rel="stylesheet" href="/discovery.css"></head>');
patch('index.html','</body>','<script type="module" src="/discovery.mjs"></script></body>');
patch('index.html','LarenLex · Hukuk ofisi','LarenLex · Hukuki hizmetler');
patch('index.html','LarenLex hukuk ofisi','LarenLex');
patch('index.html','Türkiye’de yaşayanların Avrupa’daki, Avrupa’da yaşayanların Türkiye’deki hukuki iş ve işlemleri için LarenLex; dava ve resmî işlem takibi, özel hukuk ilişkileri, sözleşmeler, ticari işler ve uyuşmazlık çözümü alanlarında hukuki değerlendirme ve danışmanlık sunmayı amaçlar.','Türkiye veya Avrupa ile bağlantılı bir hukuki konuda hizmet arayın, ilgili belgeleri inceleyin ve ön başvurunuzu hazırlayın.');
patch('index.html','Avrupa İnsan Hakları Mahkemesi başvuruları, işçi ve işveren uyuşmazlıkları, gayrimenkul, eğitim, çalışma, turizm, göç ve vize konularında ihtiyaçlarınızı ilgili hizmet başlığından iletebilirsiniz.','Başvuru, resmî işlem başlatmaz ve süreleri durdurmaz. Temsil gerektiren işler için ülke ve meslek yetkisi ayrıca doğrulanmalıdır.');
console.log('Public catalog',records.filter(r=>!r.parent).length,'services',records.filter(r=>r.parent).length,'components');
