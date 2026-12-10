import {supabase} from "@/lib/supabase";
import {adminAccessState,verifiedProfileAdmin} from "@/lib/admin-security";
export async function readAdminAccess(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)return {state:"signed-out" as const};
 const {data:profile,error:profileError}=await supabase.from("profiles").select("id,role").eq("id",user.id).maybeSingle();
 if(profileError||!verifiedProfileAdmin(user,profile))return {state:"denied" as const};
 const {data:aal,error:aalError}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
 if(aalError)return {state:"denied" as const};
 return {state:adminAccessState(user,profile,aal.currentLevel)};
}
