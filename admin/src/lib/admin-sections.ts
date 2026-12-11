export const sections = [
 {id:"users", title:"Kullanıcılar", field:"admin_users", description:"Kendi doğrulanmış yönetici hesabınızı ve yetki durumunuzu inceleyin.",tables:["profiles"],links:[{href:"/cases",label:"Müşteri başvuruları"}]},
 {id:"roles", title:"Roller ve yetkiler", field:"admin_roles", description:"Mevcut yönetici rolünü ve MFA durumunu inceleyin. Rol atama yapılmaz.",tables:[],links:[{href:"/audit",label:"Denetim izi"}]},
 {id:"media", title:"Medya", field:"admin_media", description:"Medya referanslarını oluşturun ve düzenleyin. Dosya yükleme ayrı kabul gerektirir.",tables:["media_assets"],links:[{href:"/cms",label:"CMS içerikleri"}]},
 {id:"forum", title:"Forum", field:"admin_forum", description:"İç forum konularını oluşturun ve düzenleyin; mevcut gönderileri inceleyin. Kamuya yayın kapalıdır.",tables:["topics","posts"],links:[]},
 {id:"statutes", title:"Mevzuat ve kaynaklar", field:"admin_statutes", description:"Mevcut kamu form ve hukukî kaynak kütüphanesine gidin. Kaynakların doğrulama durumları korunur.",tables:[],links:[{href:"https://avofis.com/formlar",label:"Form ve kaynak çalışma alanı"}]},
 {id:"careers", title:"Kariyer", field:"admin_careers", description:"İç ilan kayıtlarını oluşturun ve düzenleyin; kariyer başvurularının sınırlı bilgilerini inceleyin. Kamuya yayın kapalıdır.",tables:["jobs","applications"],links:[{href:"/cases",label:"Gelen hizmet talepleri"}]},
 {id:"notifications", title:"Bildirimler", field:"admin_notifications", description:"Başvuruların bildirim durumlarını mevcut yetkili işlem masasında inceleyin. Sağlayıcı teslimi ayrı doğrulanır.",tables:[],links:[{href:"/guest-intake",label:"Misafir başvuruları ve bildirimler"}]},
 {id:"analytics", title:"Analitik", field:"admin_analytics", description:"Erişilebilir kayıt sayılarını ve mevcut yönetim özetini inceleyin.",tables:["pages","site_settings","avofis_cms_audit","avofis_intake"],links:[{href:"/dashboard",label:"Yönetim özeti"}]},
 {id:"menus", title:"Menüler", field:"admin_menus", description:"Mevcut CMS üzerinden menü, modül ve altbilgi düzenleme ekranını açın.",tables:[],links:[{href:"/cms",label:"CMS menü düzenleyici"}]}
] as const;
export type SectionId=typeof sections[number]["id"];
export const primary=[
 {href:"/",label:"Merkez"},{href:"/dashboard",label:"Özet"},{href:"/cases",label:"Başvurular"},{href:"/guest-intake",label:"Misafir başvuruları"},{href:"/cms",label:"CMS"},{href:"/audit",label:"Denetim"},{href:"/settings",label:"Hazırlık"}
] as const;
export function getSection(id:SectionId){return sections.find(s=>s.id===id)!;}
export function sectionField(hash:string){const key=hash.startsWith("#")?hash.slice(1):"";return sections.some(s=>s.field===key)?key:"";}
