import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync('public/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync('public/'+f,s);
function replace(f,from,to){
 const s=read(f);assert(s.includes(from),f+' missing '+from.slice(0,40));
 write(f,s.replace(from,()=>to));
}
fs.copyFileSync('service-search.mjs','public/service-search.mjs');
for(const f of ['catalog.mjs','workbench.mjs'])write(f,"import {matcher} from './service-search.mjs';\n"+read(f));
replace('catalog.mjs',"const found=services.filter(s=>(!g||s.group_id===g)&&(!q||normalize(s.service_id+' '+s.service_name+' '+names.get(s.group_id)).includes(q)));",
"const matches=matcher(q);const found=services.filter(s=>(!g||s.group_id===g)&&matches(s,names.get(s.group_id)));");
replace('catalog.mjs',"if(q&&!items.length&&!normalize(title).includes(q)&&!g)continue;","if(!items.length)continue;");
replace('catalog.mjs',"if(!frag.childNodes.length)frag.append(node('p','Eşleşen hizmet bulunamadı. Diğer hukuk konularından başvurabilirsiniz.'));",
"if(!found.length){const empty=node('div');empty.className='catalog-card';empty.append(node('h3','Aramanızla eşleşen hizmet bulunamadı'),node('p','Daha kısa bir ifade deneyin veya talebinizi kendi sözlerinizle anlatın.'));if(g){const all=node('button','Tüm kategorilerde ara');all.type='button';all.onclick=()=>{$('category').value='';show();$('query').focus()};empty.append(all)}empty.append(link('Genel başvuru oluştur','/basvuru?module=M04'));frag.append(empty)}");
replace('catalog.mjs',"link('Hizmeti incele',target)","link('Ön başvuru oluştur',target)");
replace('workbench.mjs',"const filtered=services.filter(s=>(s.service_id+' '+s.service_name+' '+s.group_id).toLocaleLowerCase('tr').includes(q));","const matches=matcher(q);const filtered=services.filter(s=>matches(s,s.group_id));");
replace('workbench.mjs',"if(current)$('service').value=old;","if(current)$('service').value=old;$('search-summary').textContent=q?(filtered.length?filtered.length+' hizmet bulundu.':'Sonuç bulunamadı. Hizmet adı veya koduyla tekrar deneyin.')+(current&&!filtered.includes(current)?' Mevcut seçiminiz korunuyor.':''):'';");
replace('workbench.html','<label for="service">','<small role="status" id="search-summary"></small><label for="service">');
write('workbench.mjs',read('workbench.mjs')+"\nwindow.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});\n");
for(const page of ['customer.html','intake-window.html'])replace(page,'<div id="records"></div>','<label for="record-state">Başvuru durumu</label><select id="record-state"><option value="">Tüm durumlar</option></select><p class="small" role="status" id="record-summary"></p><div id="records"></div>');
for(const page of ['customer.html','intake-window.html'])replace(page,'Bu kayıt ön değerlendirme talebidir; resmî başvuru, ücretli sözleşme veya ödeme değildir.','Talebinizi kısaca açıklayın.');
for(const page of ['customer.html','intake-window.html'])replace(page,'maxlength="2000" rows="6"></textarea>','maxlength="2000" rows="6" aria-describedby="request-count"></textarea><small id="request-count"></small>');
replace('customer.mjs','async function list(page=0)','async function list(page=0,state="")');
replace('customer.mjs','const rows=await call("/rest/v1/avofis_intake?"+q','if(state&&Object.hasOwn(states,state))q.set("state","eq."+state);const rows=await call("/rest/v1/avofis_intake?"+q');
replace('customer.mjs','const rows=await api.list(p);page=p;','const rows=await api.list(p,$("record-state").value);page=p;');
replace('customer.mjs','function render(rows){','function render(rows){$("record-summary").textContent=rows.length?"Sayfa "+(page+1)+" · "+Math.min(20,rows.length)+" başvuru":"";');
replace('customer.mjs','el("p","Henüz başvuru kaydı yok.")','el("p",$("record-state").value?"Bu durumda başvuru bulunmuyor.":"Henüz başvuru kaydı yok.")');
replace('customer.mjs','card.append(head,state,id,date,el("p",r.request_text));','card.append(head,state);if(r.service_reference)card.append(el("p",r.service_reference));card.append(id,date,el("p",r.request_text));');
replace('customer.mjs','function toggle(on){','function toggle(on){if(!on){$("record-state").value="";$("record-summary").textContent=""}');
replace('customer.mjs','function render(rows){',
'for(const [key,label] of Object.entries(states))$("record-state").add(new Option(label,key));'+
'$("record-state").addEventListener("change",()=>{ $("records").replaceChildren();$("record-summary").textContent="";$("next").dataset.available="false";page=0;void task(()=>load(0)) });'+
'const updateCount=()=>{const t=$("request");$("request-count").textContent=t.value.length+" / "+t.maxLength+" karakter · En az "+t.minLength+" karakter"};'+
'$("request").addEventListener("input",updateCount);$("intake-form").addEventListener("reset",()=>queueMicrotask(updateCount));updateCount();function render(rows){');
