import fs from 'node:fs'
import assert from 'node:assert/strict'
function patch(file,changes){
 const path='public/'+file
 let s=fs.readFileSync(path,'utf8')
 for(const [from,to] of changes){assert(s.includes(from),from);s=s.replaceAll(from,()=>to)}
 fs.writeFileSync(path,s)
}
const isNo='/^[0-9]{4}[/][0-9]{5}$/.test(term)'
patch('customer.mjs',[
 ['select:"id,module_code','select:"id,application_no,module_code'],
 ['select:"id,owner_id','select:"id,application_no,owner_id'],
 ['if(term){if(UUID.test(term))','if(term){if('+isNo+')q.set("application_no","eq."+term);else if(UUID.test(term))'],
 ['throw Error("UNCONFIRMED");return r[0];','throw Error("UNCONFIRMED");try{const data=await call("/rest/v1/avofis_intake?select=application_no&id=eq."+clean.id,{auth:true});r[0].application_no=data[0]?.application_no}catch{}return r[0];'],
 ['"Başvuru no: "+r.id','"Başvuru no: "+r.application_no'],
 ['"Başvurunuz alındı. Başvuru no: "+r.id','"Başvurunuz alındı. "+(r.application_no?"Başvuru no: "+r.application_no:"Numaranız Başvurularım bölümünde")'],
 ['card.append(el("b",r.subject),el("span",states[r.state])','card.append(el("b",r.application_no+" · "+r.subject),el("span",states[r.state])']
])
patch('desk.mjs',[
 ["select:'*',order:","select:'*,application_no',order:"],
 ["if(term)q.set(","if("+isNo+")q.set('application_no','eq.'+term);else if(term)q.set("],
 ["r.subject+'\\n'+r.id","r.subject+'\\n'+r.application_no"],
 ["'/rest/v1/avofis_intake?id=eq.'","'/rest/v1/avofis_intake?select=*,application_no&id=eq.'"],
 ["'Başvuru no '+id","'Başvuru no '+r.application_no"]
])
