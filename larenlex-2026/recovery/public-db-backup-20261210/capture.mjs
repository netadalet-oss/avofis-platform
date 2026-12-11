import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dest=process.argv[2];await mkdir(dest,{recursive:true});
const tables=[['ll_public_service_inventory','service_id',554],['ll_public_form_index','path',1016],['ll_public_control_index','path',1101],['ll_public_reference_index','relation_id',5050],['ll_public_form_library','path',1015],['ll_public_control_library','path',1101]];
const b=await chromium.launch();
try{
 const ctx=await b.newContext();
 await ctx.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.abort());
 const p=await ctx.newPage();
 const response=await p.goto('https://avofis.com/formlar',{waitUntil:'domcontentloaded'});
 assert.equal(response.status(),200);
 await p.waitForFunction(()=>document.querySelectorAll('#service option').length===555);
 for(const pass of [1,2]){
  for(const [table,pk,expected] of tables){
   const rows=[];
   for(let offset=0;offset<expected;){
    const batch=await p.evaluate(async ({table,pk,expected,offset})=>{
      const c=await import('/workbench-config.mjs');
      if(c.URL_BASE!=='https://lsqfczxxziavhspngbwd.supabase.co'||!(c.PUBLIC_KEY.startsWith('sb_publishable_')||c.PUBLIC_KEY.startsWith('eyJ')))throw Error('unexpected public config');
      if(c.PUBLIC_KEY.startsWith('eyJ')){const payload=JSON.parse(atob(c.PUBLIC_KEY.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role!=='anon')throw Error('not anon key');}
      const headers={apikey:c.PUBLIC_KEY,Accept:'application/json',Prefer:'count=exact'};
      if(c.PUBLIC_KEY.startsWith('eyJ'))headers.Authorization='Bearer '+c.PUBLIC_KEY;
      const params=new URLSearchParams({select:'*',order:pk+'.asc',limit:'100',offset:String(offset)});
      const r=await fetch(c.URL_BASE+'/rest/v1/'+table+'?'+params,{headers});
      if(!r.ok)throw Error('public REST '+r.status+' '+table);
      const total=r.headers.get('content-range')?.split('/').pop();
      if(total!==String(expected))throw Error('count drift '+table);
      return await r.json();
    },{table,pk,expected,offset});
    assert(Array.isArray(batch)&&batch.length>0&&batch.length<=100);
    rows.push(...batch);offset+=batch.length;
   }
   assert.equal(rows.length,expected);assert.equal(new Set(rows.map(r=>r[pk])).size,expected);
   await writeFile(join(dest,pass+'-'+table+'.json'),JSON.stringify(rows));console.log(pass,table,rows.length);
  }
 }
}finally{await b.close();}
