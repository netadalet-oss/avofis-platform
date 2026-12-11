const allowedRoutes=new Set(["/","/dashboard","/cms","/users","/roles","/menus","/media","/forum","/cases","/guest-intake","/statutes","/careers","/notifications","/analytics","/audit","/settings"]);
export function safeAdminNext(value:string|null|undefined):string{
 return typeof value==="string"&&allowedRoutes.has(value)?value:"/cms";
}
export function verifiedAdmin(user:unknown):boolean{
 if(!user||typeof user!=="object")return false;
 const u=user as {id?:unknown,email_confirmed_at?:unknown,is_anonymous?:unknown,app_metadata?:{role?:unknown}};
 return typeof u.id==="string"&&u.id.length>0&&typeof u.email_confirmed_at==="string"&&u.email_confirmed_at.length>0&&u.is_anonymous!==true&&
 (u.app_metadata?.role==="admin"||u.app_metadata?.role==="super_admin");
}
function objectValue(value:unknown):Record<string,unknown>{
 if(value===null)return {};
 if(typeof value!=="object"||Array.isArray(value)||value===undefined)throw new Error("Existing content is not a JSON object");
 return value as Record<string,unknown>;
}
export function mergeHero(content:unknown,title:string,subtitle:string):Record<string,unknown>{
 const base=objectValue(content);
 const hero=base.hero===undefined?{}:objectValue(base.hero);
 return {...base,hero:{...hero,title,subtitle}};
}

/** Role source is the existing server-protected profiles row, never user_metadata. */
export function verifiedProfileAdmin(user:unknown,profile:unknown):boolean{
 if(!user||typeof user!=="object"||!profile||typeof profile!=="object")return false;
 const u=user as {id?:unknown,email_confirmed_at?:unknown,is_anonymous?:unknown};
 const p=profile as {id?:unknown,role?:unknown};
 return typeof u.id==="string"&&u.id.length>0&&p.id===u.id&&typeof u.email_confirmed_at==="string"&&u.email_confirmed_at.length>0&&u.is_anonymous!==true&&(p.role==="admin"||p.role==="super_admin");
}
export function adminAccessState(user:unknown,profile:unknown,aal:unknown):"signed-out"|"denied"|"mfa"|"ready"{
 if(!user)return "signed-out";
 if(!verifiedProfileAdmin(user,profile))return "denied";
 return aal==="aal2"?"ready":"mfa";
}
