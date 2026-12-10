"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { mergeHero, verifiedAdmin } from "@/lib/admin-security";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

type NavItem = {
  label: string;
  href: string;
};

type ModuleItem = {
  title: string;
  text: string;
};

type FooterColumn = {
  title: string;
  links: string[];
};

export default function Page() {
  const router = useRouter();

  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [navigation, setNavigation] = useState<NavItem[]>([]);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [footerColumns, setFooterColumns] = useState<FooterColumn[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const heroBase = useRef<{id:string;content:unknown}|null>(null);
  const settingsBase = useRef<Record<string,{id:string;value:unknown}>>({});

  useEffect(() => {
    let isMounted = true;

    async function init() {
      await checkAccess(isMounted);
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        router.replace("/login");
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  async function checkAccess(isMounted = true) {
    if (isMounted) setAuthChecking(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      router.replace("/login");
      return;
    }

    // User-editable user_metadata and unverified profile roles are not authority.
    const { data: { user }, error: identityError } = await supabase.auth.getUser();
    const allowed = !identityError && user?.id === session.user.id && verifiedAdmin(user);

    if (!allowed) {
      if (isMounted) {
        setIsAuthorized(false);
        setAuthChecking(false);
      }
      return;
    }

    if (isMounted) {
      setIsAuthorized(true);
    }

    await Promise.all([
      loadHero(),
      loadNavigation(),
      loadModules(),
      loadFooter(),
    ]);

    if (isMounted) {
      setAuthChecking(false);
    }
  }

  async function loadHero() {
    const { data } = await supabase
      .from("pages")
      .select("id,content")
      .eq("slug", "home")
      .single();

    heroBase.current = data ? {id:data.id,content:data.content} : null;
    if (data?.content?.hero) {
      setHeroTitle(data.content.hero.title || "");
      setHeroSubtitle(data.content.hero.subtitle || "");
    }
  }

  async function loadNavigation() {
    const { data } = await supabase
      .from("site_settings")
      .select("id,value")
      .eq("key", "navigation")
      .single();

    if(data)settingsBase.current["navigation"]={id:data.id,value:data.value};else delete settingsBase.current["navigation"];
    if (data?.value && Array.isArray(data.value)) {
      setNavigation(data.value);
    }
  }

  async function loadModules() {
    const { data } = await supabase
      .from("site_settings")
      .select("id,value")
      .eq("key", "modules")
      .single();

    if(data)settingsBase.current["modules"]={id:data.id,value:data.value};else delete settingsBase.current["modules"];
    if (data?.value && Array.isArray(data.value)) {
      setModules(data.value);
    }
  }

  async function loadFooter() {
    const { data } = await supabase
      .from("site_settings")
      .select("id,value")
      .eq("key", "footer")
      .single();

    if(data)settingsBase.current["footer"]={id:data.id,value:data.value};else delete settingsBase.current["footer"];
    if (data?.value && Array.isArray(data.value)) {
      setFooterColumns(data.value);
    }
  }

  function reloadAll() {
    loadHero();
    loadNavigation();
    loadModules();
    loadFooter();
    setMessage("İçerik yeniden yüklendi.");
  }

  function openPortal() {
    window.open("https://avofis.com", "_blank", "noopener,noreferrer");
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function loadDefaults() {
    if(!window.confirm("Yerel düzenleyicideki alanları varsayılan değerlerle değiştirmek istiyor musunuz? Veritabanına yazılmaz."))return;
    try {
      setSaving(true);
      setMessage("");

      const defaultHeroTitle =
        "Hukuk araştırması, belge üretimi ve kariyer ağı tek platformda.";
      const defaultHeroSubtitle =
        "İçtihat, mevzuat, dosya analizi, taslak üretimi, forum, ofis profilleri, staj eşleşmeleri ve profesyonel workspace deneyimini tek bir modern hukuk arayüzünde birleştirin.";

      const defaultNavigation: NavItem[] = [
        { label: "Modüller", href: "#moduller" },
        { label: "İçtihat", href: "#arastirma" },
        { label: "Mevzuat", href: "#arastirma" },
        { label: "Kariyer", href: "#kariyer" },
        { label: "Forum", href: "#topluluk" },
        { label: "Ofisler", href: "#ofisler" },
        { label: "İstatistikler", href: "#istatistikler" },
      ];

      const defaultModules: ModuleItem[] = [
        {
          title: "İçtihat Araştırma",
          text: "Karar arama, filtreleme ve emsal kümeleri.",
        },
        {
          title: "Mevzuat Modülü",
          text: "Madde bazlı görüntüleme ve değişiklik geçmişi.",
        },
        {
          title: "Dosya Analizi",
          text: "Belge yükleme ve hukuki sorun tespiti.",
        },
        {
          title: "Taslak Üretim",
          text: "Dilekçe, savunma ve sözleşme üretimi.",
        },
        {
          title: "Kariyer ve Staj",
          text: "Stajyer ve ofis eşleşme sistemi.",
        },
        {
          title: "Forum ve Topluluk",
          text: "Mesleki tartışma ve bilgi paylaşımı.",
        },
        {
          title: "Profesyonel Workspace",
          text: "Dosya, görev ve ekip yönetimi.",
        },
        {
          title: "Analitik ve Yönetim",
          text: "Platform ve içerik performansı.",
        },
        {
          title: "Güvenlik ve Uyum",
          text: "Rol bazlı erişim ve audit log.",
        },
        {
          title: "Ofis Profilleri",
          text: "Doğrulanmış hukuk bürosu profilleri.",
        },
        {
          title: "Bildirim Sistemi",
          text: "Platform içi ve e-posta bildirimleri.",
        },
        {
          title: "Connect Ekonomisi",
          text: "Platform içi kredi ve görünürlük sistemi.",
        },
      ];

      const defaultFooter: FooterColumn[] = [
        {
          title: "Platform",
          links: [
            "Ana Sayfa",
            "Modüller",
            "İçtihat",
            "Mevzuat",
            "Forum",
            "Kariyer",
          ],
        },
        {
          title: "Kurumsal",
          links: [
            "Hakkında",
            "Yayın İlkeleri",
            "Güvenlik",
            "Gizlilik",
            "İletişim",
          ],
        },
        {
          title: "Destek",
          links: [
            "Yardım Merkezi",
            "Sık Sorulan Sorular",
            "Kullanım Şartları",
            "KVKK",
          ],
        },
      ];

      setHeroTitle(defaultHeroTitle);
      setHeroSubtitle(defaultHeroSubtitle);
      setNavigation(defaultNavigation);
      setModules(defaultModules);
      setFooterColumns(defaultFooter);

      setMessage("Varsayılan içerikler yalnız yerel düzenleyiciye alındı. Veritabanına yazılmadı.");
    } finally {
      setSaving(false);
    }
  }

  async function requireVerifiedAdmin() {
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!verifiedAdmin(user)){setIsAuthorized(false);throw new Error("Yönetici yetkisi doğrulanmadı.");}
  }

  async function saveHero() {
    if(saving||!heroBase.current)return setMessage("Önce mevcut sayfayı yeniden yükleyin.");
    if(!window.confirm("Ana sayfa başlık ve alt başlık değişiklikleri kaydedilsin mi?"))return;
    setSaving(true);setMessage("");
    try{
      await requireVerifiedAdmin();
      const base=heroBase.current;
      if(!base)throw new Error("Kaynak kayıt bulunamadı.");
      const content=mergeHero(base.content,heroTitle,heroSubtitle);
      const query=supabase.from("pages").update({content}).eq("id",base.id);
      const guarded=base.content===null?query.is("content",null):query.eq("content",JSON.stringify(base.content));
      const {data,error}=await guarded.select("id,content").maybeSingle();
      if(error||!data)throw new Error("Kayıt değişmiş veya erişim reddedilmiş; yeniden yükleyin.");
      heroBase.current={id:data.id,content:data.content};
      setMessage("Hero kaydedildi. Diğer içerik alanları korundu.");
    }catch(error){setMessage(error instanceof Error?error.message:"Kayıt reddedildi.");}
    finally{setSaving(false);}
  }
  async function saveSetting(key:string,value:unknown,label:string){
    if(saving||!settingsBase.current[key])return setMessage("Önce mevcut ayarı yeniden yükleyin.");
    if(!window.confirm(label+" değişiklikleri kaydedilsin mi?"))return;
    setSaving(true);setMessage("");
    try{
      await requireVerifiedAdmin();
      const base=settingsBase.current[key];
      if(!base)throw new Error("Kaynak kayıt bulunamadı.");
      const query=supabase.from("site_settings").update({value}).eq("id",base.id);
      const guarded=base.value===null?query.is("value",null):query.eq("value",JSON.stringify(base.value));
      const {data,error}=await guarded.select("id,value").maybeSingle();
      if(error||!data)throw new Error("Kayıt değişmiş veya erişim reddedilmiş; yeniden yükleyin.");
      settingsBase.current[key]={id:data.id,value:data.value};
      setMessage(label+" kaydedildi.");
    }catch(error){setMessage(error instanceof Error?error.message:"Kayıt reddedildi.");}
    finally{setSaving(false);}
  }
  async function saveNavigation(){return saveSetting("navigation",navigation,"Menü");}
  async function saveModules(){return saveSetting("modules",modules,"Modüller");}
  async function saveFooter(){return saveSetting("footer",footerColumns,"Footer");}

  function updateNav(index: number, field: "label" | "href", value: string) {
    const copy = [...navigation];
    copy[index][field] = value;
    setNavigation(copy);
  }

  function addNav() {
    setNavigation([...navigation, { label: "", href: "" }]);
  }

  function removeNav(index: number) {
    const copy = [...navigation];
    copy.splice(index, 1);
    setNavigation(copy);
  }

  function updateModule(index: number, field: "title" | "text", value: string) {
    const copy = [...modules];
    copy[index][field] = value;
    setModules(copy);
  }

  function addModule() {
    setModules([...modules, { title: "", text: "" }]);
  }

  function removeModule(index: number) {
    const copy = [...modules];
    copy.splice(index, 1);
    setModules(copy);
  }

  function updateFooterTitle(index: number, value: string) {
    const copy = [...footerColumns];
    copy[index].title = value;
    setFooterColumns(copy);
  }

  function updateFooterLinks(index: number, value: string) {
    const copy = [...footerColumns];
    copy[index].links = value
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
    setFooterColumns(copy);
  }

  function addFooterColumn() {
    setFooterColumns([...footerColumns, { title: "", links: [] }]);
  }

  function removeFooterColumn(index: number) {
    const copy = [...footerColumns];
    copy.splice(index, 1);
    setFooterColumns(copy);
  }

  if (authChecking) {
    return (
      <main>
        <SiteHeader />
        <section className="container-shell py-24">
          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8 text-sm text-slate-300">
            Yetki kontrol ediliyor...
          </div>
        </section>
        <SiteFooter />
      </main>
    );
  }

  if (!isAuthorized) {
    return (
      <main>
        <SiteHeader />
        <section className="container-shell py-24">
          <div className="rounded-[28px] border border-red-500/20 bg-red-500/10 p-8">
            <h1 className="text-2xl font-semibold text-white">
              Erişim Reddedildi
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">
              Bu alan yalnızca admin yetkisine sahip kullanıcılar içindir.
            </p>

            <div className="mt-6">
              <button
                onClick={() => {
                  window.location.href = "https://avofis.com";
                }}
                className="rounded-xl bg-slate-700 px-6 py-3 text-white"
              >
                Portala Dön
              </button>
            </div>
          </div>
        </section>
        <SiteFooter />
      </main>
    );
  }

  return (
    <main>
      <SiteHeader />

      <section className="container-shell py-24">
        <div className="space-y-16">
          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold text-white">
                  CMS Yönetimi
                </h1>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300">
                  Portal ana sayfasındaki temel içerikler buradan yönetilir.
                </p>
              </div>

              <button
                onClick={signOut}
                className="rounded-xl bg-red-600 px-5 py-3 text-white"
              >
                Çıkış Yap
              </button>
            </div>

            <div className="mt-6 flex flex-wrap gap-4">
              <button
                onClick={reloadAll}
                className="rounded-xl bg-slate-700 px-5 py-3 text-white"
              >
                İçeriği Yeniden Yükle
              </button>

              <button
                onClick={openPortal}
                className="rounded-xl bg-emerald-600 px-5 py-3 text-white"
              >
                Portalı Aç
              </button>

              <button
                onClick={loadDefaults}
                disabled={saving}
                className="rounded-xl bg-orange-600 px-5 py-3 text-white disabled:opacity-60"
              >
                {saving ? "Yükleniyor..." : "Varsayılanları Yerel Düzenleyiciye Al"}
              </button>
            </div>

            {message ? (
              <div className="mt-6 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
                {message}
              </div>
            ) : null}
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-semibold text-white">
              Ana Sayfa Hero
            </h2>

            <div className="mt-6 max-w-xl space-y-6">
              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Hero Başlık
                </label>

                <input
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Hero Açıklama
                </label>

                <textarea
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                />
              </div>

              <button
                onClick={saveHero}
                disabled={saving}
                className="rounded-xl bg-blue-600 px-6 py-3 text-white disabled:opacity-60"
              >
                {saving ? "Kaydediliyor..." : "Hero Kaydet"}
              </button>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-semibold text-white">
              Menü Yönetimi
            </h2>

            <div className="mt-6 space-y-4">
              {navigation.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-4 md:grid-cols-3"
                >
                  <input
                    value={item.label}
                    onChange={(e) =>
                      updateNav(index, "label", e.target.value)
                    }
                    placeholder="Başlık"
                    className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                  />

                  <input
                    value={item.href}
                    onChange={(e) => updateNav(index, "href", e.target.value)}
                    placeholder="Link"
                    className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                  />

                  <button
                    onClick={() => removeNav(index)}
                    className="rounded-xl bg-red-600 px-4 py-3 text-white"
                  >
                    Sil
                  </button>
                </div>
              ))}

              <div className="flex flex-wrap gap-4 pt-4">
                <button
                  onClick={addNav}
                  className="rounded-xl bg-slate-700 px-6 py-3 text-white"
                >
                  Menü Ekle
                </button>

                <button
                  onClick={saveNavigation}
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-6 py-3 text-white disabled:opacity-60"
                >
                  {saving ? "Kaydediliyor..." : "Menü Kaydet"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-semibold text-white">
              Modül Kartları
            </h2>

            <div className="mt-6 space-y-4">
              {modules.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-4 md:grid-cols-3"
                >
                  <input
                    value={item.title}
                    onChange={(e) =>
                      updateModule(index, "title", e.target.value)
                    }
                    placeholder="Başlık"
                    className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                  />

                  <input
                    value={item.text}
                    onChange={(e) =>
                      updateModule(index, "text", e.target.value)
                    }
                    placeholder="Açıklama"
                    className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                  />

                  <button
                    onClick={() => removeModule(index)}
                    className="rounded-xl bg-red-600 px-4 py-3 text-white"
                  >
                    Sil
                  </button>
                </div>
              ))}

              <div className="flex flex-wrap gap-4 pt-4">
                <button
                  onClick={addModule}
                  className="rounded-xl bg-slate-700 px-6 py-3 text-white"
                >
                  Modül Ekle
                </button>

                <button
                  onClick={saveModules}
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-6 py-3 text-white disabled:opacity-60"
                >
                  {saving ? "Kaydediliyor..." : "Modülleri Kaydet"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-semibold text-white">
              Footer Yönetimi
            </h2>

            <div className="mt-6 space-y-6">
              {footerColumns.map((column, index) => (
                <div
                  key={index}
                  className="rounded-2xl border border-white/10 bg-black/20 p-5"
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
                    <input
                      value={column.title}
                      onChange={(e) =>
                        updateFooterTitle(index, e.target.value)
                      }
                      placeholder="Kolon başlığı"
                      className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                    />

                    <button
                      onClick={() => removeFooterColumn(index)}
                      className="rounded-xl bg-red-600 px-4 py-3 text-white"
                    >
                      Sil
                    </button>
                  </div>

                  <div className="mt-4">
                    <label className="mb-2 block text-sm text-slate-400">
                      Linkler (her satıra bir link)
                    </label>

                    <textarea
                      value={column.links.join("\n")}
                      onChange={(e) =>
                        updateFooterLinks(index, e.target.value)
                      }
                      rows={5}
                      className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white"
                    />
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap gap-4 pt-2">
                <button
                  onClick={addFooterColumn}
                  className="rounded-xl bg-slate-700 px-6 py-3 text-white"
                >
                  Footer Kolonu Ekle
                </button>

                <button
                  onClick={saveFooter}
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-6 py-3 text-white disabled:opacity-60"
                >
                  {saving ? "Kaydediliyor..." : "Footer Kaydet"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
