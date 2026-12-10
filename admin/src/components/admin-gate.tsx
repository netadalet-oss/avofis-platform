"use client";
import {useEffect,useState,useRef,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {safeAdminNext} from "@/lib/admin-security";
import {readAdminAccess} from "@/lib/admin-auth";
import {AdminMfa} from "@/components/admin-mfa";
type State="checking"|"signed-out"|"denied"|"mfa"|"ready";
export function AdminGate({children}:{children:ReactNode}){
 const path=usePathname(),router=useRouter(),sequence=useRef(0);
 const [access,setAccess]=useState<{path:string;state:State}>({path:"",state:"checking"});
 const login=path==="/login"||path==="/auth/login";
 async function check(){
  const n=++sequence.current;
  try{const result=await readAdminAccess();if(n!==sequence.current)return;setAccess({path,state:result.state});if(result.state==="signed-out")router.replace("/auth/login?next="+encodeURIComponent(safeAdminNext(path)));}
  catch{if(n===sequence.current)setAccess({path,state:"denied"});}
 }
 useEffect(()=>{
  if(login)return;
  setAccess({path,state:"checking"});void check();
  let active=true;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{
   if(!active)return;
   if(event==="SIGNED_OUT"){++sequence.current;setAccess({path,state:"signed-out"});router.replace("/auth/login");return;}
   if(event==="INITIAL_SESSION")return;
   setTimeout(()=>{if(active)void check();},0);
  });
  return()=>{active=false;++sequence.current;subscription.unsubscribe();};
 },[path,login,router]);
 async function signOut(){++sequence.current;setAccess({path,state:"signed-out"});await supabase.auth.signOut();router.replace("/auth/login");}
 if(login)return <>{children}</>;
 if(access.path!==path||access.state==="checking"||access.state==="signed-out")return <main className="container-shell py-24" role="status">Yönetici kimliği doğrulanıyor…</main>;
 if(access.state==="mfa")return <AdminMfa onVerified={()=>void check()} onSignOut={()=>void signOut()}/>;
 if(access.state!=="ready")return <main className="container-shell py-24"><h1>Erişim reddedildi</h1><p>Doğrulanmış yönetici hesabı gereklidir.</p><button onClick={()=>void signOut()}>Çıkış ve girişe dön</button></main>;
 return <>{children}</>;
}
