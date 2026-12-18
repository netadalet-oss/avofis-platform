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
 records.push({service_id:id,service_name:r.name,alias:r.alias,group_id:r.group,parent:r.parent});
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
 ['Türkiye–Avrupa belge ve gümrük işlemleri',['sinir','gumruk']],
 ['Dava takibi, itiraz ve AİHM başvuruları',['vergi','veri','uyusmazlik']],
 ['Sözleşme hazırlama ve alacak takibi',['borc','sozlesme','ticaret','banka','tuketici']],
 ['Aile, miras ve konut danışmanlığı',['aile','konut']],
 ['Oturum, çalışma ve sosyal yardım başvuruları',['oturum','egitim','ulasim','calisma','sosyal']]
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
patch('catalog.mjs',"normalize(s.service_id+' '+s.service_name+' '+names.get(s.group_id))","normalize([s.service_id,s.service_name,s.alias,names.get(s.group_id),...s.parts.flatMap(p=>[p.service_id,p.service_name])].join(' '))");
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
patch('index.html','LarenLex · Hukuk ofisi','LarenLex · Hukuki hizmetler');
patch('index.html','LarenLex hukuk ofisi','LarenLex');
patch('index.html','Türkiye’de yaşayanların Avrupa’daki, Avrupa’da yaşayanların Türkiye’deki hukuki iş ve işlemleri için LarenLex; dava ve resmî işlem takibi, özel hukuk ilişkileri, sözleşmeler, ticari işler ve uyuşmazlık çözümü alanlarında hukuki değerlendirme ve danışmanlık sunmayı amaçlar.','Türkiye veya Avrupa ile bağlantılı bir hukuki konuda hizmet arayın, ilgili belgeleri inceleyin ve ön başvurunuzu hazırlayın.');
patch('index.html','Avrupa İnsan Hakları Mahkemesi başvuruları, işçi ve işveren uyuşmazlıkları, gayrimenkul, eğitim, çalışma, turizm, göç ve vize konularında ihtiyaçlarınızı ilgili hizmet başlığından iletebilirsiniz.','Başvuru, resmî işlem başlatmaz ve süreleri durdurmaz. Temsil gerektiren işler için ülke ve meslek yetkisi ayrıca doğrulanmalıdır.');
console.log('Public catalog',records.filter(r=>!r.parent).length,'services',records.filter(r=>r.parent).length,'components');
// Keep the full set of public destinations in named groups.
for(const f of fs.readdirSync('public').filter(x=>x.endsWith('.html'))){
 const before=read(f);
 const after=before.replace(/<nav class="av-tabs" aria-label="İşlem sekmeleri">([\s\S]*?)<\/nav>/g,(html,inside)=>{
 const links=inside.match(/<a [^>]+>.*?<\/a>/g)||[];
 if(links.length<=5)return html;
 assert(links.length===10&&!inside.includes('data-av-view'),f);
 return '<nav class="av-tabs public-groups" aria-label="İşlem sekmeleri">'+links.slice(0,2).join('')+
 [['Hizmetler',2,4],['Başvuru ve belgeler',4,7],['AvWork',7,10]].map(([label,a,b])=>'<details><summary>'+label+'</summary><div>'+links.slice(a,b).join('')+'</div></details>').join('')+'</nav>';
 });
 if(before!==after)write(f,after);
}
fs.appendFileSync('public/av-portal.css','\n.public-groups{display:flex!important;gap:8px;flex-wrap:wrap;align-items:flex-start}.public-groups details{min-width:0;max-width:100%}.public-groups summary{padding:10px 12px;font-weight:600;background:#edf2f7;color:#153a55;cursor:pointer;border-radius:6px}.public-groups details div{display:grid;gap:4px;padding-block:6px}.public-groups a{white-space:normal!important}\n');
patch('index.html','Ödeme ve dosya açılışı, ilgili işlemlerin koşullarına göre yürütülür; süreç bilgileri kişisel işlem alanında takip edilir.','Çevrimiçi ödeme ve ödemeye bağlı yeni dosya açılışı henüz etkin değildir. Mevcut işlemlerinizi kişisel alanınızdan takip edebilirsiniz.');
patch('index.html','İş birliği nasıl yürütülür?','Planlanan iş birliği süreci');
patch('index.html','AvWork, işverenler ile bağımsız hukuk profesyonelleri arasında hukuki araştırma, belge hazırlama ve uzmanlık odaklı iş birliği için tasarlanmıştır.','Araştırma, sözleşme incelemesi ve belge hazırlama alanlarında örnek işleri keşfedin. İşverenler kendi ihtiyaçları için ön talep iletebilir.');
patch('index.html','İş kapsamı, ücret, süre ve teslim koşulları sözleşmeyle belirlenir; kişisel iletişim bilgileri ilanlarda yayımlanmaz.','İlanlar örnektir. Doğrudan eşleştirme, sözleşme ve ödeme henüz etkin değildir.');
patch('catalog.mjs',".toLocaleLowerCase('tr-TR').trim()",".toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replaceAll('ı','i').trim()");
patch('catalog.mjs',"if(!frag.childNodes.length)frag.append",`if(!g&&((parent.value==='1'&&!q)||['aihm','avrupa insan haklari mahkemesi','insan haklari mahkemesi'].includes(q))){
 const item=node('article');item.className='catalog-card';item.append(node('h3','Avrupa İnsan Hakları Mahkemesi'),node('p','Başvuru koşulları ve belgeler için ön değerlendirme isteyin.'),link('Ön değerlendirme iste','/basvuru?'+new URLSearchParams({module:'M04',service:'AİHM başvurusu — ön değerlendirme',group:'insanhaklari'})));frag.append(item);
 if(!found.length)$('count').textContent='1 ön değerlendirme konusu bulundu';
}
if(!frag.childNodes.length)frag.append`);
patch('catalog.mjs',"if(g||q||parent.value!=='')for(const e", "if(g||q||parent.value!=='')for(const e");
const contact='<div class="front-imprint-links"><h3>Veri sorumlusu ve iletişim</h3><p>LarenLex</p><a href="mailto:netadalet@gmail.com">netadalet@gmail.com</a><p>E-posta ile kimlik belgesi, özel dosya veya parola göndermeyin.</p></div>';
const home=read('index.html');assert.equal(home.split('<details class="front-disclosure front-imprint-details">').length,3);
write('index.html',home.replaceAll('<details class="front-disclosure front-imprint-details">',contact+'<details class="front-disclosure front-imprint-details">'));
const info='<details class="av-privacy-contact"><summary>Veri sorumlusu ve iletişim</summary><p>LarenLex · <a href="mailto:netadalet@gmail.com">netadalet@gmail.com</a></p><p>Hesap ve kişisel veri taleplerinizi bu adrese iletebilirsiniz. E-posta ile kimlik belgesi, özel dosya veya parola göndermeyin.</p></details>';
for(const id of ['auth-form','intake-form'])patch('customer.html','<form id="'+id+'">',info+'<form id="'+id+'">');
patch('workbench.html','<main id="av-content" tabindex="-1">','<main id="av-content" tabindex="-1">'+info);
fs.appendFileSync('public/av-portal.css','\n.av-privacy-contact{margin:12px 0;padding:12px;border:1px solid #d5e0eb;border-radius:8px;overflow-wrap:anywhere}.av-privacy-contact summary{cursor:pointer;font-weight:600}.front-imprint-links a{overflow-wrap:anywhere}\n');
// Preserve the original service route for the life of this document, without persisting form data.
patch('av-portal.mjs',"function viewFromUrl(){",`
if(mode==='customer'&&location.pathname==='/basvuru'&&(new URLSearchParams(location.search).has('module')||new URLSearchParams(location.search).has('service'))){
 for(const a of document.querySelectorAll('.av-nav a[href="/hizmet-katalogu"],.av-tabs a[href="/hizmet-katalogu"]')){
  if(a.closest('.av-nav')&&!a.querySelector('.av-nav-text')?.textContent.includes('Hizmet seçimi'))continue;
  a.href=location.pathname+location.search;a.dataset.avView='new';(a.querySelector('.av-nav-text')||a).textContent='Başvuruya dön';
 }
}
function viewFromUrl(){`);
const description='LarenLex ile Türkiye ve Avrupa bağlantılı hukuki hizmetleri arayın, ön başvuru hazırlayın ve dosyanızı takip edin. AvWork ile örnek işleri inceleyin.';
const title='AVOfis · LarenLex ve AvWork';
const main=read('index.html').replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+description+'">').replace(/<meta property="og:description" content="[^"]*">/,'<meta property="og:description" content="'+description+'">').replace(/<meta property="og:title" content="[^"]*">/,'<meta property="og:title" content="'+title+'">').replace(/<title>[^<]+<\/title>/,'<title>'+title+'</title>').replace(/<script type="application\/ld\+json">([^<]+)<\/script>/,(_,source)=>{
 const obj=JSON.parse(source);
 if(obj['@type']==='WebPage'){obj.name=title;obj.description=description}
 return '<script type="application/ld+json">'+JSON.stringify(obj)+'</script>';
});
assert(!main.includes('LarenLexnin'));write('index.html',main);
const topics=Object.fromEntries([...read('index.html').matchAll(/data-example-topic="([a-z-]+)"[^>]*>.*?<h3>([^<]+)<\/h3>/g)].map(([,id,title])=>[id,title]));
assert.equal(Object.keys(topics).length,12);
write('brief.mjs',fs.readFileSync('brief.mjs','utf8').replace('__TOPICS__',()=>JSON.stringify(topics)));
patch('customer.html','</body>','<script type="module" src="/brief.mjs"></script></body>');
fs.appendFileSync('public/av-portal.css','\n#aw-brief{min-width:0;margin:16px 0;padding:16px;border:1px solid #b8d2c7;border-radius:12px;background:#f4faf7}#aw-brief legend{font-weight:700;color:#125340}#aw-brief label{display:block;margin:10px 0}#aw-brief select{width:100%;max-width:100%;padding:10px}#aw-brief button{white-space:normal;background:#12634b;color:white;padding:10px 16px;border-radius:8px}\n');
patch('intake-window.html','</body>','<script type="module" src="/brief.mjs"></script></body>');
patch('intake-dialog.mjs','["module","group","service"]','["module","group","service","area","topic"]');
for(const file of ['customer.html','catalog.html','workbench.html','hizmet-merkezi.html','isveren.html','profesyonel.html','hukuk-isleri.html']){
 const market=['isveren.html','profesyonel.html','hukuk-isleri.html'].includes(file);
 const html=read(file).replace('<body ', '<body data-design="'+(market?'market':'legal')+'" ');
 write(file,html);
}
fs.appendFileSync('public/av-portal.css',`
body.av-portal[data-design=legal]{background:#e7ebf1!important;font-family:Arial,sans-serif}
body.av-portal[data-design=legal] .av-top{background:#263e63!important;border-bottom:3px solid #ba303e!important}
body.av-portal[data-design=legal] .av-top :is(span,strong,small,a){color:#fff!important}
body.av-portal[data-design=legal] :is(.panel,.catalog-card,.filters){border-radius:3px!important;box-shadow:none!important;border-color:#c3cfda!important}
body.av-portal:is([data-design=market],[data-palette=avwork]){background:white!important;font-family:Arial,sans-serif}
body.av-portal:is([data-design=market],[data-palette=avwork]) .av-top{background:#115727!important;border-bottom:2px solid #108a00!important}
body.av-portal:is([data-design=market],[data-palette=avwork]) .av-tabs a[aria-current=page]{background:#108a00!important;color:white!important}
`);
// Display plain service names. Keep the stable reference in links and search.
patch('catalog.mjs',"item.append(heading,node('p',s.service_id));","item.append(heading);");
patch('catalog.mjs',"boundChoices($('results'),5,(a,b)=>rangeGroup(a,b));",`
if(!g&&!q&&parent.value===''){
 const root=$('results'),nodes=[...root.querySelectorAll('details.catalog-category')];
 for(const [name,ids] of hierarchy){
  const area=node('details');area.className='ll-topic';
  area.append(node('summary',name));
  for(const id of ids){const n=nodes.find(x=>x.dataset.group===id);if(n)area.append(n)}
  if(ids.includes('uyusmazlik'))area.append(link('AİHM başvurusu için ön değerlendirme iste','/basvuru?'+new URLSearchParams({module:'M04',service:'AİHM başvurusu — ön değerlendirme',group:'insanhaklari'})));
  if(area.children.length>1)root.append(area);
 }
}`);
patch('workbench.mjs',"s.service_id+' — '+s.service_name","s.service_name");
patch('workbench.mjs',"new Option(s.service_name,id)","new Option(s.service_name,id)");
patch('workbench.mjs',"s.service_name+' '+s.group_id","s.service_name+' '+(s.alias||'')+' '+s.group_id");
span('bounded-nav.mjs','export function boundChoices','export function groupNode',`
export function boundChoices(parent,limit){
 const rows=[...parent.children].filter(e=>!e.matches('[data-nav-status],.ll-pager'));
 if(rows.length<=limit)return;
 const bar=document.createElement('div');bar.className='ll-pager';
 const prev=document.createElement('button'),next=document.createElement('button');
 prev.type=next.type='button';prev.textContent='Önceki';next.textContent='Sonraki';
 bar.append(prev,next);parent.append(bar);
 let start=0;
 function render(){
  rows.forEach((row,i)=>row.classList.toggle('ll-offpage',i<start||i>=start+limit));
  prev.disabled=start===0;next.disabled=start+limit>=rows.length;
 }
 prev.onclick=()=>{start=Math.max(0,start-limit);render();if(prev.disabled)next.focus()};
 next.onclick=()=>{if(start+limit<rows.length)start+=limit;render();if(next.disabled)prev.focus()};
 render();
 const input=document.getElementById('av-sidebar-search');
 if(parent.closest('.av-sidebar')&&input)input.addEventListener('input',()=>{
  if(input.value.trim()){rows.forEach(x=>x.classList.remove('ll-offpage'));bar.hidden=true}
  else{bar.hidden=false;render()}
 });
}
`);
patch('bounded-nav.mjs','"Hizmetler "+first+"–"+last','"İlgili işlemler"');
const copy=[
 ['Teklif ve fiyat bilgisi talebi','Hizmet kapsamı hakkında bilgi alma'],
 ['Fatura ve ödeme hakkında soru','İşlem belgeleri hakkında bilgi alma'],
 ['Talep kaydı, bağlayıcı sözleşme veya ödeme değildir. Başvuru gönderimi doğrulanmış hesap gerektirir.','Talebinizi göndermek için hesabınızı doğrulayın.'],
 ['Bağımsız iş sözleşmesi, profesyonel ödeme ve teslimat yönetimi henüz etkin değildir.','Yanıtlarınızı hesabınızdan takip edebilirsiniz.'],
 [/Yıllık üyelik: 50 EUR[^<]+/g,'İşverenler ve profesyoneller için çalışma alanlarını keşfedin.'],
 ['Üyelik modelini incele','Çalışma alanlarını incele'],
 ['Resmî başvuru, ödeme ve kurum gönderimi yapılmaz.','Hazırladığınız taslaklar kurumlara otomatik olarak gönderilmez.'],
 ['Teslim ve ödeme','Teslim ve takip'],
 ['İş tanımı, belge sınırları, teslim, revizyon ve ücret üzerinde açık anlaşma.','İşin kapsamını, belgeleri ve teslim tarihini netleştirin.'],
 [/Teklifin kapsamı ve ücreti[^<]+/g,'Başvurunuzun durumunu hesabınızdan takip edin.'],
 ['İlanlar örnektir. Doğrudan eşleştirme, sözleşme ve ödeme henüz etkin değildir.','Örnek ilanları inceleyin ve kendi iş talebinizi hazırlayın.'],
 ['İş birliği, üyelik ve ödeme koşulları','AvWork nasıl çalışır?'],
 [/İşveren, hukuki ihtiyacını[^<]+/g,'İhtiyacınızı, beklediğiniz sonucu ve teslim süresini belirterek iş talebinizi hazırlayın.'],
 ['Ücret, kapsam ve teslim koşulları yazılı olarak belirlenir.',''],
 [/Yıllık 50 EUR[^<]+/g,'İşlemlerinizi ortak AVOfis hesabınızdan takip edebilirsiniz.'],
 ['Ödeme ve platform payı','Teslim ve takip'],
 [/Mesleki ve hukuki uygunluğu doğrulanmış işlemler için hizmet bedelini[^<]+/g,'Teslim beklentilerinizi iş talebinize ekleyin. Gönderdiğiniz talepleri Başvurularım bölümünden izleyin.'],
 ['LarenLex talebinizi inceler; değerlendirme sonucu, gerekiyorsa kişiye özel form ve ücret teklifi hesabınıza iletilir.','LarenLex talebinizi inceler ve değerlendirme sonucunu hesabınıza iletir.'],
 ['Güncel teklif üzerinden doğrudan ilerleyebilir veya açıklama ve ücret hakkında müzakere edebilirsiniz.','Ek bilgi için hesabınızdan mesaj gönderebilirsiniz.'],
 [/Ödeme teyidinden sonra kesin dosya numarası[^<]+/g,'Dosyanız açıldığında gelişmeleri Dosyalarım bölümünden takip edin.'],
 ['Bu kayıt ön değerlendirme talebidir; resmî başvuru, ücretli sözleşme veya ödeme değildir.','Ön başvuru resmî işlem başlatmaz ve süreleri durdurmaz.'],
 ['Bu bölüm yalnız önceki işleyişte açılmış dosyalar içindir. Yeni başvuruların dosya numarası ödeme doğrulamasından sonra oluşturulur.','Mevcut dosyanıza erişmek için dosya numaranızı ve güvenlik kodunuzu girin.'],
 ['İş kapsamı, profesyonel teklifler, yazılı sözleşme, teslim ve ödeme esasına dayanan bağımsız hukuk hizmetleri platformu.','Uzmanlık alanlarını inceleyin ve ihtiyacınıza uygun bir iş talebi hazırlayın.'],
 [/<section class="av-section av-membership-info">[\s\S]*?<\/section>/g,'<section class="av-section"><h2>AvWork</h2><a href="/#aw-listings">Örnek işleri keşfet</a> · <a href="/dosyalarim?view=account&amp;area=avwork">Hesabıma git</a></section>'],
 ['İş tanımı, bütçe, süre, teklif değerlendirme ve sözleşme.','İş talebinizi hazırlayın ve başvurularınızı izleyin.'],
 ['Kapsam, bütçe ve süre','Kapsam ve teslim süresi'],
 ['Ücret ve koşul müzakeresi','Çalışma koşullarını görüşme'],
 ['Teslim incelemesi ve doğrulanmış ödeme','Teslim edilen çalışmayı inceleme'],
 [/Bağımsız iş sözleşmeleri ve üçüncü taraf ödemeleri[^<]+/g,'Örnek ilanlar üzerinden sözleşme oluşturulmaz.'],
 ['AvWork ücretli üyelik ve işlem yetkisi ayrıca doğrulanır; gerçek tahsilat henüz etkin değildir.','AvWork alanınıza hesabınızdan erişin.'],
 ['Ödeme bekleniyor','Form tamamlandı'],
 ['Gerçek dosya veya ödeme oluşmadı.','Bu bir test kaydıdır.'],
 ['Ödeme bilgileri','Başvuru durumu'],
 ['Kişiye özel form tamamlandı. Dilerseniz müzakere etmeden güncel teklif üzerinden ödeme aşamasına geçebilirsiniz. Çevrimiçi ödeme şu anda kullanılamıyor.','Formunuz tamamlandı. Güncellemeleri hesabınızdan takip edin.'],
 ['Ödeme aşamasından önce kişiye özel formunuzu doldurup kaydedin.','Size özel formu doldurup kaydedin.'],
 ['Ödeme teyidi alınmadan kesin dosya numarası oluşturulmaz.','Sorularınızı mesajlar bölümünden iletebilirsiniz.'],
 ['Kapsamı, açıklamaları ve ücret teklifini müzakere edebilirsiniz. Bu adım isteğe bağlıdır; mesaj veya yanıt ödeme ön koşulu değildir.','Çalışmanın kapsamına ilişkin sorularınızı buradan iletebilirsiniz.'],
 ['Ödeme adımına geç','Durumu incele'],
 ['Bu işlem ödeme veya hizmet sözleşmesi başlatmaz.','Bu işlem yalnızca hesabınızı oluşturur.'],
 ['Hizmet kapsamı ve ücret teklifi değerlendirme sonrasında hesabınıza iletilir. Dosya numarası ödeme doğrulandıktan sonra oluşturulur.','Ayrıntıları hesabınızdan takip edebilirsiniz.'],
 ['SMS ve WhatsApp yalnız güvenli sağlayıcı ve ücretlendirme koşulları doğrulandığında etkinleşir. Ücret doğuran işlem kendiliğinden başlatılmaz.','Kullanılabilir iletişim seçenekleri burada gösterilir.']
];
for(const file of [...fs.readdirSync('public').filter(n=>n.endsWith('.html')&&n!=='portal-rehberi.html'),'customer.mjs']){
 let s=read(file);for(const [from,to] of copy)s=s.replaceAll(from,to);write(file,s);
}
write('portal-rehberi.html',read('portal-rehberi.html').replaceAll('kurum başvurusu ve çevrimiçi ödeme yapılmaz','kurumlara otomatik gönderim yapılmaz').replaceAll('çevrimiçi ödeme yapılmaz','taslaklar otomatik gönderilmez'));

const visitorCopy=[
 [' Bu, resmî başvuru veya ödeme değildir.',' Ön başvurunuz resmî kurumlara iletilmez.'],
 [' Bu ekranda ödeme yapılmaz.',''],
 ['Güvenli ve yetkiye dayalı işlem alanı.','Başvurularınız ve dosyalarınız'],
 ['Başvurunuz AVOfis inceleme masasına ulaşır. Kendi kayıtlarınızı ve size verilen yanıtları hesabınızdan görebilirsiniz.','AVOfis ekibi talebinizi inceler. Yanıtınızı Başvurularım bölümünde görebilirsiniz.'],
 ['(bağlantı bekleniyor)','(şu anda kullanılamıyor)'],
 ['AVOfis WhatsApp Business hesabının resmi sohbet bağlantısı henüz tanımlanmadı.','Şu anda WhatsApp üzerinden iletişim kurulamıyor.'],
 ['Hesap ve kişisel veri taleplerinizi bu adrese iletebilirsiniz.','Hesabınız veya kişisel verilerinizle ilgili talepleriniz için bize yazabilirsiniz.'],
 ['>netadalet@gmail.com<','>Bize ulaşın<'],
 ['<p class="front-kicker">AVOfis</p><h2 id="aw-imprint-title">Portal künyesi','<h2 id="aw-imprint-title">AVOfis'],
 ['<p class="front-kicker">AVOfis</p><h2 id="ll-imprint-title">Portal künyesi','<h2 id="ll-imprint-title">AVOfis'],
 ['Özel kayıtlar yalnız doğrulanmış hesap ve sunucu yetkisiyle açılır.','Kayıtlarınızı görmek için hesabınıza giriş yapın.'],
 ['Profesyonellere atanmış bağımsız iş dosyaları ve görev listesi henüz sağlayıcı / rol kabulünden geçmedi.','İş atamaları ve görev takibi henüz kullanıma açık değil.'],
 ['İlan ve teklif modülü henüz etkinleştirilmedi. Bu alanda doğrulanmış, yayımlanmasına izin verilmiş hukuk işleri listelenecektir.','Şu anda başvuruya açık iş ilanı bulunmuyor. AvWork’te örnek işleri inceleyebilirsiniz.'],
 ['Genel form şablonları, kontrol ekleri ve kaynak ilişkileri.','Dilekçe ve başvuru örneklerini ilgili belgelerle birlikte inceleyin.'],
 ['Sağlayıcı yapılandırması kontrol ediliyor…','Giriş seçenekleri yükleniyor…'],
 ['SMS ve WhatsApp tercihi kaydedilebilir; otomatik teslim sağlayıcının doğrulanmış bağlantısına ve maliyet kurallarına bağlıdır.','SMS ve WhatsApp tercihlerinizi kaydedebilirsiniz. Güncel bilgiler için hesabınızı takip edin.'],
 ["Talebimin inceleme amacıyla AVOfis'in yetkili yönetim hesabına iletileceğini anladım.","Talebimin incelenmek üzere AVOfis ekibine iletileceğini anladım."],
 ['Etkin doğrulama yöntemlerinden birini seçerek hesabınıza erişin.','Hesabınıza nasıl giriş yapmak istersiniz?'],
 ['E-posta veya etkin diğer doğrulama yöntemiyle hesabınıza giriş yapın ve başvuruyu gönderin.','Başvurunuzu göndermek için giriş yapın.'],
 ['Bildirim teslimi sağlayıcı bağlantısına bağlıdır.','Güncel bilgileri hesabınızdan takip edebilirsiniz.'],
 [' Bildirim gönderimi sağlayıcı bağlantısına bağlıdır.',''],
 ['Bu doğrulama sağlayıcısı henüz güvenli biçimde etkin değil.','Lütfen başka bir giriş yöntemi seçin.'],
 ['Google giriş sağlayıcısı henüz etkin değil.','Şu anda Google ile giriş yapılamıyor.'],
 ['Sağlayıcı yapılandırması: ','Giriş seçenekleri: '],
 [' E-posta doğrulaması sunucu tarafından kontrol edilir; doğrulama ayarı ayrıca yönetimden teyit edilmelidir.',''],
 ['Giriş sağlayıcıları doğrulanamadı.','Giriş seçenekleri yüklenemedi.'],
 ['Planlanan iş birliği süreci','İş talebi hazırlama'],
 ['Teklif ve müzakere yalnız yetkili üyeler için öngörülür.','Teklif görüşmeleri henüz açık değil.']
];
for(const file of fs.readdirSync('public').filter(n=>/\.(html|mjs)$/.test(n))){
 let s=read(file);
 for(const [from,to] of visitorCopy)s=s.replaceAll(from,to);
 write(file,s);
}

fs.appendFileSync('public/av-portal.css',"\nbody.av-portal .ll-offpage,body.av-portal .ll-pager[hidden]{display:none!important}\n.ll-pager{display:flex;justify-content:space-between;align-items:center;gap:8px;grid-column:1/-1;margin:10px 0}\nbody.av-portal .ll-pager button{width:auto;min-width:0;background:#f2f6fa;color:#164368;border:1px solid #d6e0ea;border-radius:8px;font-size:13px;font-weight:600;padding:8px 12px;cursor:pointer}\n.ll-pager button:disabled{opacity:.42;cursor:default}\nbody.av-portal #results{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px}\n.ll-topic{background:#fff;border:1px solid #d9e3ec!important;border-radius:12px!important;box-shadow:0 3px 8px #132f4d07;margin-bottom:8px!important;overflow:hidden}\n.ll-topic>summary{cursor:pointer;min-height:56px!important;display:flex;align-items:center;gap:14px;padding:12px 18px;font:600 16px/1.35 system-ui;color:#183852}\n.ll-topic>summary:before{content:'';display:block;width:8px;height:24px;flex-shrink:0;border-radius:8px;background:#157c79}\n.ll-topic>summary:after{content:'⌄';margin-left:auto;color:#456780;font-size:20px}\n.ll-topic[open]>summary:after{content:'⌃'}\n.ll-topic[open]>summary,.ll-topic>summary:hover{background:#eef6f7}\nbody.av-portal .ll-topic>.catalog-category{margin:8px 14px;border:1px solid #e6ecf1;border-radius:8px}\nbody.av-portal #results article.catalog-card{border:0!important;border-bottom:1px solid #dde7ee!important;background:white!important;padding:16px!important;min-width:0}\nbody.av-portal #results .catalog-category-items{display:grid!important;grid-template-columns:minmax(0,1fr)!important}\nbody.av-portal #results article h3 a.catalog-action{display:block;background:transparent!important;color:#163d5a!important;padding:0!important;line-height:1.55;font:600 16px/1.5 system-ui;text-decoration:none}\nbody.av-portal #results article h3 a:hover{text-decoration:underline}\nbody.av-portal #results .catalog-actions a{border-radius:8px!important;padding:9px 14px!important;font:600 13px/1.4 system-ui}\nbody.av-portal #results .catalog-actions a:first-child{background:#106c69!important;color:white!important}\n");

write('index.html',read('index.html').replace(/(data-example-topic="([a-z-]+)"[^>]*>.*?<h3>)([^<]+)<\/h3>/g,(_,start,topic,title)=>start+'<a href="/basvuru?module=M04&amp;service=Profesyonel+hizmet+talebi&amp;area=avwork&amp;topic='+topic+'">'+title+'</a></h3>'));

{
 const file='customer.mjs',source=read(file);
 assert(source.includes('return {phonePreference,')&&source.includes('root.append(payment);'));
 write(file,source.replace('return {phonePreference,', 'return {async collect(payload){await verify();const response=await fetch("/api/collect",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(payload)});if(!response.ok)throw Error();return response.json()},phonePreference,').replace('root.append(payment);',()=> 'root.append(payment);'+"if(r.phase===\"FORM_READY\"){\n const box=el(\"div\");payment.append(box);\n const show=async method=>{\n  const data=await api.collect({id:r.id,version:r.version,cents:r.amount_cents,method});\n  if(!box.isConnected)return;\n  box.replaceChildren();\n  if(data.number){box.append(el(\"p\",\"Dosya numaranız \"+data.number));return}\n  if(data.url){location.assign(data.url);return}\n  if(data.account){\n   for(const line of [\"Alıcı: \"+data.account.name,\"IBAN: \"+data.account.iban,\"Açıklama: \"+data.ref,\"Havale açıklamasına referansın tamamını yazın. Tutar hesabımıza ulaştığında dosyanız açılır.\"])box.append(el(\"p\",line));\n  }\n  if(data.ideal||data.iban||data.account)box.prepend(el(\"strong\",new Intl.NumberFormat(\"tr-TR\",{style:\"currency\",currency:\"EUR\"}).format(r.amount_cents/100)));\n  for(const [key,label] of [[\"ideal\",\"iDEAL / Wero ile bankama git\"],[\"iban\",\"IBAN ile havale\"]]){\n   if(!data[key])continue;\n   const button=el(\"button\",label);button.type=\"button\";\n   button.onclick=async()=>{if(!confirm(label+\" seçildiğinde bu teklif için yöntem değiştirilemez. Devam edilsin mi?\"))return;\n    for(const x of box.querySelectorAll(\"button\"))x.disabled=true;\n    try{await show(key)}catch{box.replaceChildren(el(\"p\",\"İşlem doğrulanamadı. Tekrar denemeden önce başvurunuzun durumunu kontrol edin.\"))}};\n   box.append(button);\n  }\n };\n queueMicrotask(()=>show(\"status\").catch(()=>{}));\n}"));
}

write('collection-admin.mjs',"import {config} from './customer-config.mjs';\nconst $=id=>document.getElementById(id);\nlet token='',factor='',item=null;\nasync function post(path,body){\n const r=await fetch(config.url.replace(/\\/$/,'')+path,{method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+(token||config.key),'Content-Type':'application/json'},body:JSON.stringify(body)});\n if(!r.ok)throw Error();\n return r.json();\n}\nconst rpc=(name,args)=>post('/rest/v1/rpc/'+name,args);\nfunction action(id,fn){\n $(id).onclick=async()=>{\n  $(id).disabled=true;$('note').textContent='';\n  try{await fn()}catch{$('note').textContent='İşlem doğrulanamadı. Bilgileri ve yetkinizi kontrol edin.'}\n  finally{$(id).disabled=false}\n };\n}\naction('login',async()=>{\n const password=$('password').value;$('password').value='';\n const session=await post('/auth/v1/token?grant_type=password',{email:$('email').value.trim(),password});\n factor=session.user.factors.find(x=>x.status==='verified'&&x.factor_type==='totp').id;\n token=session.access_token;$('first').hidden=true;$('second').hidden=false;\n});\naction('verify',async()=>{\n const path='/auth/v1/factors/'+factor;\n const challenge=await post(path+'/challenge',{});\n const session=await post(path+'/verify',{challenge_id:challenge.id,code:$('otp').value.trim()});\n $('otp').value='';token=session.access_token;$('second').hidden=true;$('workspace').hidden=false;\n});\nfunction reset(){item=null;$('review').hidden=true;$('entry').value='';$('amount').value=''}\n$('lookup').oninput=reset;\naction('find',async()=>{\n reset();\n const key=$('lookup').value.trim();\n const row=await rpc('av_collection_review',{p_key:key});\n if(!row||key!==$('lookup').value.trim())throw Error();\n item=row;\n $('summary').textContent='Başvuru '+row.id+' · Sürüm '+row.version+' · '+(row.cents/100).toFixed(2)+' EUR';\n $('approve').hidden=!!row.ref;\n $('bank').hidden=row.method!=='iban'||!!row.number;\n $('state').textContent=row.number?'Dosya '+row.number:row.ref?'Referans '+row.ref+' · '+(row.method||'Yöntem seçilmedi'):'Onay bekliyor';\n $('review').hidden=false;\n});\naction('approve',async()=>{\n const {id,version,cents}=item;\n if(!confirm('Tahsilat doğrulandığında bu teklif için dosya açılsın mı?'))return;\n const result=await rpc('av_collection',{p_id:id,p_version:version,p_cents:cents,p_method:'approve'});\n reset();$('note').textContent='Teklif onaylandı. Referans '+result.ref;\n});\naction('settle',async()=>{\n const value=$('amount').value.trim().replace(',','.');\n const entry=$('entry').value.trim();\n if(!/^\\d{1,7}(\\.\\d{1,2})?$/.test(value)||Math.round(Number(value)*100)!==item.cents||!entry)throw Error();\n if(!confirm('Ekstrede '+value+' EUR hesaba geçti mi? Referans '+item.ref+' için dosya açılacak.'))return;\n const n=await rpc('av_settle',{p_ref:item.ref,p_method:'iban',p_currency:'eur',p_cents:item.cents,p_entry:entry});\n reset();$('note').textContent='Dosya açıldı. '+n;\n});\n$('exit').onclick=async()=>{try{if(token)await post('/auth/v1/logout?scope=local',{})}finally{token='';location.reload()}};\n");
write('collection-admin.html',"<!doctype html><html lang=\"tr\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>AVOfis · Tahsilat onayı</title>\n<style>body{background:#f3f6f9;color:#16324a;font:16px/1.45 system-ui;margin:0}main{max-width:560px;margin:6vh auto;background:white;padding:clamp(16px,5vw,36px);border-radius:16px;overflow-wrap:anywhere}input,button{box-sizing:border-box;font:inherit;border:1px solid #ccd9df;border-radius:8px;padding:10px 14px;margin:5px 0 16px;width:100%}button{background:#075e61;color:white;cursor:pointer}button:disabled{opacity:.55}#exit{background:white;color:#16324a}h1{font-size:23px}</style>\n<main><strong>AVOfis · Yönetim</strong><h1>Tahsilat onayı</h1>\n<section id=\"first\"><label>E-posta<input id=\"email\" type=\"email\" autocomplete=\"username\"></label><label>Parola<input type=\"password\" id=\"password\" autocomplete=\"current-password\"></label><button id=\"login\">Devam et</button></section>\n<section hidden id=\"second\"><label>Doğrulama uygulaması kodu<input id=\"otp\" inputmode=\"numeric\" autocomplete=\"one-time-code\"></label><button id=\"verify\">Doğrula</button></section>\n<section hidden id=\"workspace\"><label>Başvuru numarası veya havale referansı<input id=\"lookup\"></label><button id=\"find\">İncele</button><section hidden id=\"review\"><p id=\"summary\"></p><p id=\"state\"></p><button id=\"approve\">Teklifi tahsilata aç</button><section id=\"bank\"><label>Ekstredeki tutar (EUR)<input id=\"amount\" inputmode=\"decimal\"></label><label>Bankanın işlem numarası<input id=\"entry\"></label><button id=\"settle\">Havaleyi doğrula ve dosyayı aç</button></section></section></section><p role=\"status\" id=\"note\"></p><button id=\"exit\">Çıkış</button></main><script type=\"module\" src=\"/collection-admin.mjs\"></script></html>");
