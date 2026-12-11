"use client";
import Link from "next/link";
import {useRouter,usePathname} from "next/navigation";
import {supabase} from "@/lib/supabase";
export function SiteHeader(){const router=useRouter(),path=usePathname();const login=path==="/login"||path==="/auth/login";return <header className="w-full border-b border-white/10 bg-black/20"><div className="container-shell px-6 py-4 flex flex-wrap gap-4 items-center justify-between"><div><p className="text-sm text-slate-400">AVOfis</p><h1 className="text-lg font-semibold">Yönetim paneli</h1></div>{!login&&<nav aria-label="Yönetim" className="flex flex-wrap gap-4 text-sm"><Link href="/">Merkez</Link><Link href="/dashboard">Özet</Link><Link href="/cases">Başvurular</Link><Link href="/cms">CMS</Link><Link href="/audit">Denetim</Link><Link href="/settings">Hazırlık</Link><button className="underline" onClick={async()=>{await supabase.auth.signOut();router.replace("/auth/login");}}>Çıkış</button></nav>}</div></header>;}
