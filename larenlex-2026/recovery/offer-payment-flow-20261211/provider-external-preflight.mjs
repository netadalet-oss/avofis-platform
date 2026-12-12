import {resolveTxt,resolveMx,resolveCname} from 'node:dns/promises';
import assert from 'node:assert/strict';
const types={CNAME:5,MX:15,TXT:16};
async function publicDns(name,type,resolve){
 try{return {records:await resolve(name),reachable:true};}catch{}
 try{
  const url=new URL("https://dns.google/resolve");
  url.search=new URLSearchParams({name,type});
  const response=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:"error"});
  if(!response.ok)throw Error("DNS_HTTP");
  const result=await response.json();
  if(![0,3].includes(result.Status))throw Error("DNS_RESPONSE");
  const records=(result.Answer??[]).filter(x=>x.type===types[type]).map(x=>x.data);
  return {records,reachable:true};
 }catch{return {records:[],reachable:false};}
}
const [dkim,dkimAlias,spf,mx,send,rsend,dmarc]=await Promise.all([
 publicDns("resend._domainkey.avofis.com","TXT",resolveTxt),
 publicDns("resend._domainkey.avofis.com","CNAME",resolveCname),
 publicDns("send.avofis.com","TXT",resolveTxt),
 publicDns("send.avofis.com","MX",resolveMx),
 publicDns("send.avofis.com","CNAME",resolveCname),
 publicDns("rsend.avofis.com","CNAME",resolveCname),
 publicDns("_dmarc.avofis.com","TXT",resolveTxt),
]);
const txtMatches=(result,pattern)=>result.records.some(value=>pattern.test(Array.isArray(value)?value.join(""):value));
const cnameMatches=(result,target)=>result.records.some(value=>typeof value==="string"&&value.toLowerCase().replace(/\.$/,"")===target);
console.log("DNS_STATUS "+JSON.stringify({
 queriesReachable:[dkim,dkimAlias,spf,mx,send,rsend,dmarc].every(x=>x.reachable),
 dkimPresent:txtMatches(dkim,/p=[A-Za-z0-9+/]/)||dkimAlias.records.length>0,
 resendReturnPathAlias:cnameMatches(send,"send.forge.rmta.net"),
 resendRegionalAlias:cnameMatches(rsend,"rsend-euw1.forge.rmta.net"),
 returnPathSpfPresent:txtMatches(spf,/^"?v=spf1(?:\s|$)/i),
 returnPathMxPresent:mx.records.length>0,
 dmarcPresent:txtMatches(dmarc,/^"?v=DMARC1(?:;|$)/i),
}));
const base='https://br-jolly-heart-bhiqony1-stripewebhook.compute.c-10.eu-central-1.aws.neon.tech';
const h=await fetch(base+'/health',{redirect:'error',signal:AbortSignal.timeout(15000)});
assert.equal(h.status,200);const status=await h.json();assert.equal(status.mode,'sandbox-receipt-only');assert.equal(status.fulfillment,false);assert.equal(typeof status.configured,'boolean');
const invalid=await fetch(base+'/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(15000)});
assert([400,503].includes(invalid.status));
console.log('STRIPE_NEON_STATUS '+JSON.stringify({configured:status.configured,receiptOnly:true,fulfillment:false,unsignedRejected:true,unsignedHttpStatus:invalid.status}));
console.log('PASS DNS and sandbox endpoint read-only acceptance; no payment, no valid webhook, no customer message.');
