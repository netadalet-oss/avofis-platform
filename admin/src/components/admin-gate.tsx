"use client";
import {useEffect,useState,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {safeAdminNext,verifiedAdmin} from "@/lib/admin-security";
export function AdminGate({children}:{children:ReactNode}){
 const path=usePathname();const router=useRouter();
 const [access,setAccess]=useState<{path:string;allowed:boolean;checked:boolean}>({path:"",allowed:false,checked:false});
 const login=path==="/login"||path==="/auth/login";
 useEffect(()=>{
  if(login)return;
  let live=true;let sequence=0;
  async function check(){
   const current=++sequence;
   setAccess({path,allowed:false,checked:false});
   try{
    const {data:{user},error}=await supabase.auth.getUser();
    if(!live||current!==sequence)return;
    const allowed=!error&&verifiedAdmin(user);
    setAccess({path,allowed,checked:true});
    if(!user)router.replace("/auth/login?next="+encodeURIComponent(safeAdminNext(path)));
   }catch{if(live&&current===sequence)setAccess({path,allowed:false,checked:true});}
  }
  void check();
  // Run outside the Supabase auth callback to avoid re-entrant auth locks.
  const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{
   if(live){setAccess({path,allowed:false,checked:false});setTimeout(()=>{if(live)void check();},0);}
  });
  return()=>{live=false;subscription.unsubscribe();};
 },[path,login,router]);
 if(login)return <>{children}</>;
 if(access.path!==path||!access.checked)return <main className="container-shell py-24" role="status">Yönetici kimliği doğrulanıyor…</main>;
 if(!access.allowed)return <main className="container-shell py-24"><h1>Erişim reddedildi</h1><p>Doğrulanmış yönetici hesabı gereklidir.</p><button onClick={async()=>{await supabase.auth.signOut();router.replace("/auth/login");}}>Çıkış ve girişe dön</button></main>;
 return <>{children}</>;
}
