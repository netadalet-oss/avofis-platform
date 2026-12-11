export type Kind="status"|"text"|"country"|"kvk"|"kvkNumber"|"vat";
export type Item={key:string;label:string;group:string;kind:Kind;help:string;url?:string|null};
export const items:Item[]=[
  {
    "key": "company_name",
    "label": "Ticari ad / kuruluş adı",
    "group": "Şirket ve vergi taslağı",
    "kind": "text",
    "help": "Biliniyorsa girin. Tescil işlemi değildir."
  },
  {
    "key": "company_street",
    "label": "İşletme adresi (sokak ve numara)",
    "group": "Şirket ve vergi taslağı",
    "kind": "text",
    "help": "Yalnız işletme adresi; kişisel adres veya belge yüklemeyin."
  },
  {
    "key": "company_postcode",
    "label": "Posta kodu",
    "group": "Şirket ve vergi taslağı",
    "kind": "text",
    "help": "İşletme posta kodu."
  },
  {
    "key": "company_city",
    "label": "Şehir",
    "group": "Şirket ve vergi taslağı",
    "kind": "text",
    "help": "İşletme merkezi."
  },
  {
    "key": "company_country",
    "label": "Ülke",
    "group": "Şirket ve vergi taslağı",
    "kind": "country",
    "help": "Beyan niteliğinde taslak."
  },
  {
    "key": "kvk_state",
    "label": "KVK kayıt durumu",
    "group": "Şirket ve vergi taslağı",
    "kind": "kvk",
    "help": "Mevcut durumunuzu kaydedin; kayıt oluşturmaz.",
    "url": "https://www.kvk.nl/"
  },
  {
    "key": "kvk_number",
    "label": "Mevcut KVK numarası (varsa)",
    "group": "Şirket ve vergi taslağı",
    "kind": "kvkNumber",
    "help": "8 haneli işletme numarası; BSN girmeyin."
  },
  {
    "key": "vat_state",
    "label": "BTW/KDV durumu",
    "group": "Şirket ve vergi taslağı",
    "kind": "vat",
    "help": "Kesin değilse belirsiz bırakın; vergi kaydı oluşturmaz.",
    "url": "https://www.belastingdienst.nl/"
  },
  {
    "key": "stripe_account",
    "label": "Stripe hesabı / KYC",
    "help": "Kimlik incelemesi ve gerçek tahsilat ayrı işlemlerdir.",
    "url": "https://dashboard.stripe.com/",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "stripe_api_key",
    "label": "Stripe kısıtlı TEST API anahtarı",
    "help": "Anahtarın kendisini girmeyin. Yalnız güvenli sunucuda tanımlanma durumunu işaretleyin.",
    "url": "https://dashboard.stripe.com/test/apikeys",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "stripe_webhook",
    "label": "Webhook imza anahtarı ve teslim",
    "help": "STRIPE_WEBHOOK_SECRET yalnız gizli değişkende; hedef şu an kapalı.",
    "url": "https://dashboard.stripe.com/test/webhooks",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "stripe_tax",
    "label": "Stripe Tax",
    "help": "Resmî vergi durumu netleşmeden etkinleştirmeyin.",
    "url": "https://dashboard.stripe.com/",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "neon_runtime",
    "label": "Neon test sunucusu",
    "help": "Sunucu erişimi / test ortamı; parola kaydetmeyin.",
    "url": "https://console.neon.tech/app/projects/restless-frog-03089032",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "supabase_auth",
    "label": "Gerçek kullanıcı, MFA ve rol",
    "help": "Kullanıcı oturumu, MFA ve yetki kabulü.",
    "url": "https://supabase.com/dashboard",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "java_runtime",
    "label": "Java üretim sunucusu",
    "help": "Özel yetki ve veritabanı bağlantısı, çalışma kabulü.",
    "url": "https://vercel.com/dashboard",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "institution_api",
    "label": "Kurum bağlantıları",
    "help": "Kurumun izin verdiği bağlantı; belge veya parola eklemeyin.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "email_provider",
    "label": "E-posta ve bildirim sağlayıcısı",
    "help": "Gönderim testleri ve resmî onay; API anahtarı eklemeyin.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "android_sign",
    "label": "Android imzalama ve cihaz testi",
    "help": "Üretim anahtarı ayrı kasada; test APK ve Play imzası farklıdır.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "play_console",
    "label": "Google Play mağaza yayını",
    "help": "Hesap, sözleşme, mali yükümlülük ve mağaza onayı ayrı tutulur.",
    "url": "https://play.google.com/console/",
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "backup_restore",
    "label": "Tam yedek ve geri yükleme",
    "help": "Özel veriler, Auth, Storage, şema ve geri yükleme kabulü.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "missing_sources",
    "label": "Eksik orijinal kaynak dosyaları",
    "help": "Orijinal arşivler ve SHA-256 doğrulamaları; belgeyi burada yüklemeyin.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "legal_acceptance",
    "label": "Hukuki ve mali kabul",
    "help": "Yetkili onayı; hiçbir beyan veya kayıt gönderilmez.",
    "url": null,
    "group": "Bağlantılar ve kabul",
    "kind": "status"
  },
  {
    "key": "admin_users",
    "label": "Kullanıcılar",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_roles",
    "label": "Roller",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_media",
    "label": "Medya",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_forum",
    "label": "Forum",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_cases",
    "label": "Dosyalar",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_statutes",
    "label": "Mevzuat",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_careers",
    "label": "Kariyer",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_notifications",
    "label": "Bildirimler",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_analytics",
    "label": "Analitik",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "admin_menus",
    "label": "Menüler",
    "help": "İşlevin hazırlık durumunu kaydedin; operasyonel kabul değildir.",
    "group": "İç yönetim",
    "kind": "status"
  },
  {
    "key": "m01",
    "label": "M01 · Kamusal ana sayfa, tanıtım ve erişilebilirlik",
    "help": "Herkese açık erişim, menü ve yol gösterme",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m02",
    "label": "M02 · Kamu hukuk kütüphanesi ve kaynak araması",
    "help": "554 kart, hukuki onaylı bilgi, ECLI, kaynak sürümleri",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m03",
    "label": "M03 · Hizmet kataloğu ve ülke/yetki kapısı",
    "help": "NL/DE/BE/TR, konu ve işlem bazlı izin ayrımı",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m04",
    "label": "M04 · Başvuru alma ve ücretsiz ön değerlendirme",
    "help": "Anonim/kayıtlı başvuru, ücret öncesi ret",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m05",
    "label": "M05 · Kişisel ve kurumsal hesaplar",
    "help": "Kimlik, temsil ve dosya kısıtları",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m06",
    "label": "M06 · Teklif, bütçe, fiyat kalemleri",
    "help": "Upwork benzeri teklif karşılaştırma",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m07",
    "label": "M07 · Sözleşme, kilometre taşı, değişiklik",
    "help": "Kabul, sözleşme kapsamı, iptal/itiraz",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m08",
    "label": "M08 · Tahsilat, PSP, finans ve fatura",
    "help": "Müşteri fonuna izinsiz el koymama, iade",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m09",
    "label": "M09 · Dosya, evrak, versiyon, arşiv",
    "help": "UYAP benzeri ancak bağımsız dosya yönetimi",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m10",
    "label": "M10 · İş planı, görevler, sorumlular, takvim",
    "help": "Süre, SLA, fiziksel işlem, bildirim",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m11",
    "label": "M11 · Teslim, revizyon ve müşteri kabul",
    "help": "Çıktı sürümü, delil paketi, teslim hash",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m12",
    "label": "M12 · İç iletişim, güvenli mesaj ve bildirim",
    "help": "Gizlilik ve iletişim geçmişi",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m13",
    "label": "M13 · İç hukukçu/çalışan çalışma masası",
    "help": "Atanmış dosya, taslak ve ön kontrol",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m14",
    "label": "M14 · Admin/yönetim paneli",
    "help": "Yetkili role, MFA, dört göz ilkesi",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m15",
    "label": "M15 · Hukuki onay, yayın ve uygunluk denetimi",
    "help": "Şirket yetkisi, karşıt içtihat, meslek kuralı",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m16",
    "label": "M16 · Partner/advocaat/mali müşavir/tercüman",
    "help": "Ruhsat doğrulama, alt iş ve açık müşteri onayı",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m17",
    "label": "M17 · Kurum arayüzleri/izinli entegrasyon",
    "help": "API, manuel, fiziksel; UYAP izinsiz robot yok",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m18",
    "label": "M18 · Sınır ötesi işlem, vekalet ve temsil",
    "help": "Yetki kapsamı, ülke/kurum kuralı, süre",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m19",
    "label": "M19 · Göç, öğrenci, iş, aile, turizm danışmanlık",
    "help": "İlgili düzenlenmiş hizmet kontrolü",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m20",
    "label": "M20 · İhracat-ithalat, ticaret ve pazar eşleştirme",
    "help": "Şirketler, sözleşmeler, ticari bilgi",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m21",
    "label": "M21 · Çok dillilik, içerik yönetimi ve çeviri",
    "help": "TR/NL/EN/DE; kaynak sürüm/onay",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m22",
    "label": "M22 · Denetim izi, veri koruma, hak talepleri",
    "help": "GDPR, tenant izolasyonu, retention",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m23",
    "label": "M23 · Analitik, rapor, işlem ve finans izleme",
    "help": "Yönetişim göstergeleri; veri minimizasyonu",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m24",
    "label": "M24 · Geliştirici API, webhook ve mobil hazırlık",
    "help": "OpenAPI, sürümlendirme, rate limit",
    "group": "Modüller",
    "kind": "status"
  },
  {
    "key": "m25",
    "label": "M25 · İşletim, yedek, izleme ve güvenlik",
    "help": "CI/CD, health, restore testi, incident",
    "group": "Modüller",
    "kind": "status"
  }
];
export const options:Record<string,{value:string;label:string}[]>={
 status:[{value:"",label:"Belirtilmedi"},{value:"missing",label:"Eksik / bekliyor"},{value:"working",label:"Hazırlanıyor"},{value:"prepared",label:"Bilgi hazır (beyan)"},{value:"review",label:"Kabul / onay gerekiyor"}],
 country:[{value:"",label:"Belirtilmedi"},{value:"NL",label:"Hollanda"},{value:"DE",label:"Almanya"},{value:"BE",label:"Belçika"},{value:"TR",label:"Türkiye"},{value:"other",label:"Diğer"}],
 kvk:[{value:"",label:"Belirtilmedi"},{value:"unknown",label:"Belirsiz"},{value:"not_registered",label:"Kayıt yok (beyan)"},{value:"registered",label:"Kayıt mevcut (beyan)"}],
 vat:[{value:"",label:"Belirtilmedi"},{value:"unknown",label:"Henüz kesinleşmedi"},{value:"liable",label:"Mükellef (beyan)"},{value:"exempt",label:"Muaf (beyan)"}]
};
export const secretPattern=/(?:\b(?:[sr]k|pk)_(?:live|test)_|whsec_|sb_secret_|postgres(?:ql)?:\/\/|-----BEGIN |Bearer\s+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.)/i;
export function validateValue(key:string,value:unknown):value is string{
 const item=items.find(i=>i.key===key);if(!item||typeof value!=="string"||value.length>180||/[\u0000-\u001f\u007f]/.test(value)||secretPattern.test(value))return false;
 if(item.kind==="kvkNumber")return /^([0-9]{8})?$/.test(value);
 if(item.kind==="text")return true;
 return !!options[item.kind]?.some(x=>x.value===value);
}
export function normalizedDraft(rows:unknown):Record<string,{value:string;revision:number}>{
 if(!Array.isArray(rows))throw Error("Geçersiz veri");const out:Record<string,{value:string;revision:number}>={};
 for(const r of rows){if(!r||!validateValue(r.field_key,r.value)||!Number.isSafeInteger(r.revision)||r.revision<1||Object.hasOwn(out,r.field_key))throw Error("Geçersiz kayıt");out[r.field_key]={value:r.value,revision:r.revision};}return out;
}
