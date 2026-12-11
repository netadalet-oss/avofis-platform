import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const patch=(s,a,b)=>{assert.equal(s.split(a).length,2,'unexpected source pattern: '+a.slice(0,100));return s.replace(a,()=>b);};
for(const [name,sha] of [['customer.mjs','bcca1b43ebab7d2d809a2988d8a4d7010041163d'],['customer.html','6dc5b23adee5aee5933d7fba697d63fadbb2de92']]){
 const original=fs.readFileSync('public/'+name);assert.equal(crypto.createHash('sha1').update(original).digest('hex'),sha);
 fs.copyFileSync('contact-'+name,'public/'+name);
}
const w='public/workbench.mjs';let s=fs.readFileSync(w,'utf8');
s=patch(s,"if(!email||password.length<12){msg('E-posta ve en az 12 karakterli parola girin.');return;}","if(!email||!password){msg('E-posta ve parola girin.');return;}if(mode==='signup'&&(password.length<6||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||new TextEncoder().encode(password).length>72)){msg('Yeni parola en az 6 karakter, bir büyük ve bir küçük harf ile bir rakam içermelidir.');return;}");
fs.writeFileSync(w,s);
const h='public/workbench.html';let t=fs.readFileSync(h,'utf8');t=patch(t,'minlength="12"','minlength="6"');fs.writeFileSync(h,t);
