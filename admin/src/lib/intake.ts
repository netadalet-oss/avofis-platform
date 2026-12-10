export const modules=[
  {
    "id": "M01",
    "label": "Genel bilgi ve destek",
    "internal": false
  },
  {
    "id": "M02",
    "label": "Hukuk araştırması ve kaynak talebi",
    "internal": false
  },
  {
    "id": "M03",
    "label": "Hizmet ve yetki kapsamı",
    "internal": false
  },
  {
    "id": "M04",
    "label": "Yeni hizmet başvurusu",
    "internal": false
  },
  {
    "id": "M05",
    "label": "Hesap ve temsil bilgileri",
    "internal": false
  },
  {
    "id": "M06",
    "label": "Teklif ve fiyat bilgisi talebi",
    "internal": false
  },
  {
    "id": "M07",
    "label": "Sözleşme ve değişiklik talebi",
    "internal": false
  },
  {
    "id": "M08",
    "label": "Fatura ve ödeme hakkında soru",
    "internal": false
  },
  {
    "id": "M09",
    "label": "Dosya ve evrak talebi",
    "internal": false
  },
  {
    "id": "M10",
    "label": "Randevu ve iş planı",
    "internal": false
  },
  {
    "id": "M11",
    "label": "Teslim ve revizyon talebi",
    "internal": false
  },
  {
    "id": "M12",
    "label": "İletişim ve bildirim talebi",
    "internal": false
  },
  {
    "id": "M13",
    "label": "Uzman incelemesi talebi",
    "internal": false
  },
  {
    "id": "M14",
    "label": "İç yönetim",
    "internal": true
  },
  {
    "id": "M15",
    "label": "Hukuki uygunluk ve yayın denetimi",
    "internal": true
  },
  {
    "id": "M16",
    "label": "Uzman, partner ve tercüman talebi",
    "internal": false
  },
  {
    "id": "M17",
    "label": "Kurum işlemi hakkında bilgi",
    "internal": false
  },
  {
    "id": "M18",
    "label": "Sınır ötesi işlem ve temsil",
    "internal": false
  },
  {
    "id": "M19",
    "label": "Göç, eğitim, çalışma ve aile",
    "internal": false
  },
  {
    "id": "M20",
    "label": "Ticaret, ithalat ve ihracat",
    "internal": false
  },
  {
    "id": "M21",
    "label": "Dil ve çeviri talebi",
    "internal": false
  },
  {
    "id": "M22",
    "label": "Gizlilik ve veri hakları talebi",
    "internal": false
  },
  {
    "id": "M23",
    "label": "İç raporlama ve analitik",
    "internal": true
  },
  {
    "id": "M24",
    "label": "Teknik destek ve mobil erişim",
    "internal": false
  },
  {
    "id": "M25",
    "label": "İşletim ve yedekleme",
    "internal": true
  }
] as const;
export const states={RECEIVED:"Alındı",REVIEW:"İncelemede",NEEDS_INFO:"Ek bilgi bekleniyor",PROCESSING:"İşlemde",ANSWERED:"Yanıtlandı",CLOSED:"Kapatıldı"} as const;
export const countries={NL:"Hollanda",DE:"Almanya",BE:"Belçika",TR:"Türkiye",EU:"Diğer AB",OTHER:"Diğer",UNKNOWN:"Belirtilmedi"} as const;
export type Intake={id:string;owner_id:string;created_at:string;module_code:string;country:string;service_reference:string;subject:string;request_text:string;state:keyof typeof states;customer_message:string;revision:number;updated_at:string};
export type Working={module_code:string;country:string;service_reference:string;working_subject:string;working_text:string;document_title:string;document_text:string;internal_note:string};
export function initialWork(row:Intake):Working{return {module_code:row.module_code,country:row.country,service_reference:row.service_reference,working_subject:row.subject,working_text:row.request_text,document_title:"",document_text:"",internal_note:""};}
export function validWork(w:Working){return modules.some(m=>m.id===w.module_code)&&Object.hasOwn(countries,w.country)&&w.working_subject.trim().length>=3&&w.working_subject.length<=180&&w.service_reference.length<=160&&w.working_text.length<=20000&&w.document_title.length<=180&&w.document_text.length<=60000&&w.internal_note.length<=12000;}
