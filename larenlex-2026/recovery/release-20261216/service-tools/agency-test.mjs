import fs from 'node:fs'
import assert from 'node:assert/strict'
class Element{children=[];value='';dataset={};append(...x){this.children.push(...x)}add(x){this.append(x)}setAttribute(){}reset(){}replaceChildren(...x){this.children=x}}
let ids=Object.fromEntries([...fs.readFileSync('public/desk.html','utf8').matchAll(/id="(\w+)"/g)].map(m=>[m[1],new Element]))
global.document={body:new Element,createElement:()=>new Element,getElementById:id=>ids[id]};global.window={scrollTo(){}};global.Option=Element;global.confirm=()=>true
let input,settled=false,r={id:'11111111-1111-4111-8111-111111111111',subject:'Örnek dosya',request_text:'Örnek açıklama',state:'PROCESSING',country:'NL',revision:1,created_at:new Date().toISOString()}
let saved=[],number=null
global.fetch=async (url,opt)=>{let path=new URL(url).pathname
if(path.endsWith('av_agency_read'))return {ok:true,json:async()=>JSON.parse(opt.body).p_id?{number,items:saved,events:[]}:saved}
if(path.endsWith('av_agency_save')){const a=JSON.parse(opt.body).p_data;saved=[{...a,task:'abc',version:a.version+1,intake:r.id}];return {ok:true,json:async()=>'abc'}}
if(path.endsWith('save_intake'))input=JSON.parse(opt.body)
if(path.endsWith('av_settle'))settled=true
return {ok:true,json:async()=>path.endsWith('/token')?{access_token:'dummy',user:{factors:[{id:'totp',status:'verified',factor_type:'totp'}]}}:path.endsWith('/challenge')?{id:'test'}:path.endsWith('/verify')?{access_token:'dummy'}:path.endsWith('/avofis_intake')?[r]:path.endsWith('/av_collection_review')?{cents:100,method:'iban',ref:r.id}:[]}}
await import('./public/desk.mjs')
await ids.login.onsubmit();await ids.rows.children[0].children[3].onclick();assert.equal(ids.title.textContent,r.subject)
ids.note.value='test';ids.answer.value='Yanıt';ids.decision.value='CLOSED';await ids.save.onclick();assert.equal(input.p_internal_note,'test');assert.equal(input.p_customer_message,'Yanıt');assert.equal(input.p_revision,1)
ids.paid.valueAsNumber=2;await ids.settle.onsubmit();assert(!settled);assert.match(ids.info.textContent,/Tutarı/)
console.log('PASS')

let open=ids.tabs.children.find(x=>x.dataset.id==='agency')
await open.onclick()
assert.equal(ids.channel.children.length,44)
ids.channel.value='s0';ids.channel.onchange();assert(ids.routeForm.hidden)
number='AV-TEST';await open.onclick();ids.channel.value='s0';ids.channel.onchange()
assert(!ids.routeForm.hidden);assert.equal(ids.capacity.children.length,2)
ids.capacity.value='lawyer';ids.authority.value='test';ids.checked.checked=true;ids.stage.value='ready';ids.kind.value='Başvuru';ids.importDoc.onclick()
await ids.routeForm.onsubmit()
assert.equal(saved[0].draft,'Örnek dosya\n\nÖrnek açıklama')
assert.equal(saved[0].version,1);assert.equal(ids.channelInfo.children.at(-1).children[0].href,'https://ind.nl/nl/inloggen-voor-advocaten')
ids.stage.value='sent';ids.stage.onchange();assert(ids.confirmed.required);assert(ids.filed.required)
ids.receipt.value='TEST-02';ids.filed.value='2026-01-02';ids.confirmed.checked=true;await ids.routeForm.onsubmit()
assert(ids.draftBlock.disabled)
await ids.nav.children.at(-1).onclick();assert.equal(ids.agRows.children.length,1)
console.log('PASS agency')

