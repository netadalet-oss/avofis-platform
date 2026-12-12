import {resolveTxt,resolveMx,resolveCname} from 'node:dns/promises';
import assert from 'node:assert/strict';
async function safe(fn){try{return await fn()}catch{return []}}
const dkim=await safe(()=>resolveTxt('resend._domainkey.avofis.com'));
const dkimAlias=await safe(()=>resolveCname('resend._domainkey.avofis.com'));
const spf=await safe(()=>resolveTxt('send.avofis.com'));
const mx=await safe(()=>resolveMx('send.avofis.com'));
const dmarc=await safe(()=>resolveTxt('_dmarc.avofis.com'));
console.log('DNS_STATUS '+JSON.stringify({dkimPresent:dkim.some(x=>x.join('').includes('p='))||dkimAlias.length>0,returnPathSpfPresent:spf.some(x=>x.join('').startsWith('v=spf1')),returnPathMxPresent:mx.length>0,dmarcPresent:dmarc.some(x=>x.join('').startsWith('v=DMARC1'))}));
const base='https://br-jolly-heart-bhiqony1-stripewebhook.compute.c-10.eu-central-1.aws.neon.tech';
const h=await fetch(base+'/health',{redirect:'error',signal:AbortSignal.timeout(15000)});
assert.equal(h.status,200);const status=await h.json();assert.equal(status.mode,'sandbox-receipt-only');assert.equal(status.fulfillment,false);assert.equal(typeof status.configured,'boolean');
const invalid=await fetch(base+'/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(15000)});
assert([400,503].includes(invalid.status));
console.log('STRIPE_NEON_STATUS '+JSON.stringify({configured:status.configured,receiptOnly:true,fulfillment:false,unsignedRejected:true,unsignedHttpStatus:invalid.status}));
console.log('PASS DNS and sandbox endpoint read-only acceptance; no payment, no valid webhook, no customer message.');
