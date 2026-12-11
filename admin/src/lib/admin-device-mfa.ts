// Device MFA is opt-in only after provider-side WebAuthn second-factor acceptance.
export const adminOrigin="https://admin.avofis.com";
export function deviceMfaAvailable(enabled:unknown,origin:string,secure:boolean,webAuthn:boolean){
 return enabled==="true"&&origin===adminOrigin&&secure&&webAuthn;
}
export function verifiedFactors(raw:unknown,type:"totp"|"webauthn"){
 if(!Array.isArray(raw))return [];
 return raw.filter((f):f is {id:string;friendly_name?:string;status:"verified";factor_type:"totp"|"webauthn"}=>!!f&&typeof f.id==="string"&&f.status==="verified"&&f.factor_type===type);
}
export function safeTotpUri(uri:unknown,secret:unknown){
 if(typeof uri!=="string"||typeof secret!=="string"||! /^[A-Z2-7]+={0,6}$/i.test(secret)||uri.length>2048)return null;
 try{const u=new URL(uri);if(u.protocol!=="otpauth:"||u.hostname!=="totp"||u.username||u.password||u.port||u.hash||!u.pathname||u.searchParams.getAll("secret").length!==1||u.searchParams.get("secret")!==secret)return null;return uri;}catch{return null;}
}
