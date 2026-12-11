import {createNoticeWorker} from './notice-worker.mjs';
import {resendAdapter} from './notice-resend.mjs';
// Injection boundary: rpc implementation must be an authenticated server-only service role client.
export function createEmailDelivery({enabled=false,rpc,key,from,fetchImpl}={}){
 if(enabled!==true)return async()=>({status:'disabled'});
 if(typeof rpc!=='function')throw Error('SERVER_RPC_REQUIRED');
 const email=resendAdapter({enabled:true,key,from,fetchImpl});
 const allowed={avofis_offer_notice_lease:'avofis_offer_email_notice_lease',avofis_offer_notice_complete:'avofis_offer_email_notice_complete'};
 return createNoticeWorker({enabled:'true',providers:{email},rpc:async(method,params)=>{if(!Object.hasOwn(allowed,method))throw Error('RPC_DENIED');const result=await rpc(allowed[method],params);if(method.endsWith('_lease')&&(!Array.isArray(result)||result.some(x=>x.channel!=='email')))throw Error('CHANNEL_MISMATCH');return result;}});
}
