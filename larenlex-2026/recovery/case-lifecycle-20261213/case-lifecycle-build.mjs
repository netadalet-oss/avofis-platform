// Candidate build step: run AFTER portal-shell-build.mjs. Default off.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const path='public/customer.mjs';
let s=fs.readFileSync(path,'utf8');
const enabled=process.env.AVOFIS_CASE_LIFECYCLE_ENABLED==='true';
function patch(a,b){assert.equal(s.split(a).length,2,'Unexpected customer source: '+a.slice(0,100));s=s.replace(a,()=>b);}
patch("import {config} from './customer-config.mjs';","import {config} from './customer-config.mjs';\nimport {mountCaseWorkspace,mountOfferConsent} from './case-workspace.mjs';\nconst CASE_LIFECYCLE_ENABLED="+enabled+";");
patch(" return {phonePreference,savePhonePreference,offers,"," async function caseList(){await verify();return call('/rest/v1/rpc/avofis_case_list',{method:'POST',auth:true,body:{}});}\n async function caseDetail(id){await verify();if(!UUID.test(id))throw Error('CASE_ID');return call('/rest/v1/rpc/avofis_case_detail',{method:'POST',auth:true,body:{p_case:id}});}\n async function caseAccept(id,version,amount,accept){await verify();if(!UUID.test(id)||accept!==true||!Number.isInteger(version)||!Number.isSafeInteger(amount)||amount<1)throw Error('CONSENT');return call('/rest/v1/rpc/avofis_case_accept',{method:'POST',auth:true,body:{p_id:id,p_version:version,p_amount:amount,p_accept:accept}});}\n async function caseSubmit(id,submission,kind,title,body){await verify();if(!UUID.test(id)||!UUID.test(submission))throw Error('CASE_ID');return call('/rest/v1/rpc/avofis_case_submit',{method:'POST',auth:true,body:{p_case:id,p_id:submission,p_kind:kind,p_title:title,p_body:body}});}\n return {caseList,caseDetail,caseAccept,caseSubmit,phonePreference,savePhonePreference,offers,");
patch(" let busy=false,page=0,pending=null,otp=null,capabilities=null,activeOffer=null;"," let busy=false,page=0,pending=null,otp=null,capabilities=null,activeOffer=null,caseWorkspace=null;\n if(CASE_LIFECYCLE_ENABLED){const section=document.createElement('section');section.id='personal-case-workspace';section.className='panel';$('case-form').before(section);caseWorkspace=mountCaseWorkspace(section,api);}");
patch(' function toggle(on){',' function toggle(on){if(caseWorkspace){if(on)void caseWorkspace.load();else caseWorkspace.clear();}');
patch('root.append(payment);','root.append(payment);if(CASE_LIFECYCLE_ENABLED&&r.phase==="FORM_READY"){const consent=el("section");root.append(consent);mountOfferConsent(consent,r,api); }');
fs.copyFileSync(new URL('./case-workspace.mjs',import.meta.url),'public/case-workspace.mjs');
fs.writeFileSync(path,s);
const css='public/av-portal.css';
if(fs.existsSync(css))fs.appendFileSync(css,'\n#personal-case-workspace .case-tabs{display:flex;flex-wrap:wrap;gap:3px;margin:12px 0;border-bottom:2px solid #30367e;padding-bottom:4px}#personal-case-workspace .case-tabs button{font-size:12px;padding:8px 10px;background:#e4e6ed;color:#34394e;border:1px solid #d5d8e2;border-radius:4px 4px 0 0}#personal-case-workspace .case-tabs button[aria-pressed=true]{background:#30367e;color:#fff}#personal-case-workspace{min-width:0;overflow-wrap:anywhere}#personal-case-workspace form{display:grid;gap:10px}#personal-case-workspace :is(input,textarea,select){max-width:100%}\n');
console.log('PASS case lifecycle build; customer UI flag = '+enabled+'; no provider activated.');
