# AVOfis — UYAP modelinde başvuru ve kişisel dosya yaşam döngüsü
Durum: uygulama sözleşmesi ve izole kabul adayı. AVOfis bağımsız özel hizmet platformudur; mahkeme, e-Devlet veya UYAP adına işlem yapmaz.

## Ekran ve rol sözleşmesi
- Kamu: hukuk kategorisi > hizmet > yeni başvuru; ilk başvuru ücretsiz, doğrulanmış hesap. Başvuru referansı anında gösterilir.
- Müşteri: Başvurularım > Başvuru ayrıntısı > Değerlendirme > Teklif/form > Onay > Ödeme > Sonuç. Ret kararı gerekçeli gösterilir. Ödeme bekleyen kayıt dosya listesinde kesin dosya sayılmaz.
- Sonuç: başarı yalnız sunucu kayıtlarına dayanır; başvuru referansı, kesin AV dosya numarası, tarih, EUR tutarı, ödeme referansı ve Dosyalarım bağlantısı. Başarı URL parametresi veya tarayıcı beyanı yeterli değildir. Test numarası TEST- ile ayrılır ve gerçek dosya değildir.
- Kişisel alan: Dosyalarım > dosya seçimi > Dosya bilgileri | Safahat | Evraklar | Talep ve işlemler | Yazışmalar | Ödeme bilgileri | Sonuç. Açık/kapalı filtreleri; kullanıcı yalnız kendi kayıtlarını görür. Dosya no bir yetkilendirme anahtarı değildir.
- Yönetici: 16 korumalı rota, MFA (AAL2), dosya editörünün altı sekmesi; müşteri taleplerini inceleme, müşteri görünür yanıt ve belge yayımlama, işlem safahatı. İç not, taslak ve özel denetim izi müşteriye dönmez.
- Profesyonel: yalnız doğrulanmış mesleki rol ve açık dosya görevlendirmesi sonrası ayrı iş alanı; işveren başka müşterinin dosyasını göremez. Mevcut rol sayfaları gerçek yetki ataması değildir.

## Durumlar ve geçişler
| Durum | Geçiş sahibi | Koşul |
| --- | --- | --- |
| RECEIVED | doğrulanmış başvurucu | kayıt ve referans |
| REVIEW | MFA yönetici | inceleme |
| REJECTED | MFA yönetici | gerekçe; kesin dosya yok |
| OFFERED | MFA yönetici | sürümlü kapsam, form alanları, EUR ücret |
| FORM_READY | sahip + parola oturumu | kişisel form kaydedilmiş |
| ACCEPTED | sahip + parola oturumu | teklif sürümü, form özeti ve tutar açıkça onaylanır |
| PAYMENT_PENDING | güvenli ödeme adaptörü | değişmez sipariş ve teklif özeti; tekrar gönderimde aynı sipariş |
| PAID / OPEN | yalnız doğrulanmış canlı sağlayıcı olayı | imza, mod, işlem kimliği, tutar, para birimi, sipariş ve sürüm eşleşmesi; tek DB işlemiyle numara ve safahat |
| PROCESSING / NEEDS_INFO | MFA yönetici | müşteri görünür açıklama |
| ANSWERED / CLOSED | MFA yönetici | sonuç belgesi ve kapanış; yeni gönderimler kapalı |
| REFUND / DISPUTE | doğrulanmış sağlayıcı | mevcut numara silinmez, ödeme ve işlem durumu ayrılır; insan incelemesi |

## Sunucu güvenlik kuralları
- Test Stripe olayları yalnız izole ortamda TEST- numara üretir. Canlı sağlayıcı yetkilendirmesi olmadan AV- numarası veya gerçek ödeme kabulü yoktur.
- Sağlayıcı webhook imzası ham gövdeyle doğrulanır; ödeme sağlayıcısından sunucu tarafında durum tekrar doğrulanır. İmzalı olay tek başına yeterli değildir: sipariş, tutar, EUR, canlı mod, hesap ve teklif sürümü eşleşir. Olay ve ödeme kimlikleri tekil; tekrarlar aynı sonucu döndürür; farklı ödemeler aynı dosyayı açamaz.
- Teklif onayı form yanıtlarının ve sürümünün özetiyle ilişkilidir. Teklif değişirse yeni onay gerekir. Ödeme başladıktan sonra teklif değişiklikleri kilitlenir veya sipariş güvenli biçimde iptal edilir. Kapanış ve iade numarayı tekrar kullanılabilir yapmaz.
- Dosya kaydı, ödeme makbuzu ve ilk safahat atomik. Özel veriler yalnız sunucu RPC üzerinden, sahiplik + doğrulama/rol denetimiyle. Kullanıcı JWT'sindeki user_metadata rolü kullanılmaz.
- Talep/işlem/evrak girişleri değişmez gönderim kimliği, sunucu tarihi, gönderen rolü, konu, içerik ve alındı teyidiyle saklanır. Metin belge taslağı ile ikili dosya eki ayrı kavramdır. İkili PDF/DOCX vb. özel Storage, sahiplik politikası, MIME/uzantı/içerik kontrolü, boyut sınırı, zararlı dosya tarama ve karantina olmadan açılmaz; indirme kısa süreli yetkili bağlantı ile.
- İç not ve yayımlanmamış belge asla kullanıcı safahatına sızmaz. Dosya kapalıysa yeni talep/evrak reddedilir; eski içerik izlenebilir.
- Bildirim teslimi ve kayıt alındı teyidi ayrıdır. E-posta/SMS/WhatsApp sağlayıcı teslimi doğrulanana kadar gönderildi denmez. Gerçek tahsilat/ücretli sağlayıcı açılmaz.

## Mevcut altyapıyla ilişki
Canlı offer_flow yalnız RECEIVED, REJECTED, OFFERED, FORM_READY, TEST_COMPLETE durumlarına izin verir. Eski ücretsiz dosya üretme RPC'sinin authenticated yetkisi kaldırılmıştır. Bu yüzden yeni kesin dosya kaydı eski approved_files tablosuna sahte onay eklememelidir. Tarihsel dosyalar korunur. Yeni kayıt katmanı ayrı özel tablolarla ve eski başvuru/teklif kimliğine bağlanarak eklenir. Misafir başvuruların eski akışı ayrı kalır; hesapla bağlama/tekilleştirme kabul edilmeden birleştirilmez.

## Yayın kapıları
1. SQL: sahiplik, anonim/yetkisiz/MFA, teklif sürümü, ödeme tutarı/modu, idempotency, çift dosya engeli, kapalı dosya, veri izolasyonu.
2. Tarayıcı: başvuru, ret, form/onay, ödeme bekleme, gerçek olmayan test sonucu, kişisel dosya listesi, safahat, talep/evrak, mobil. Gerçek müşteri kaydı kullanılmaz.
3. Sağlayıcı: imzalı Stripe test webhook'u, Neon ve Supabase uzlaştırması, tekrar/yanlış tutar/yanlış hesap testi. Canlı tahsilat ancak ayrıca yetkili sağlayıcı ve mali koşullar doğrulanır.
4. Belgeler: özel depolama ve tarama kabulü. Gerçek yönetici oturumu ayrıca cihaz/MFA ile kullanıcı tarafından doğrulanır.
5. Üretim: eski dağıtım korunur, kabul edilen kaynak ve üretim adayı eşleşir, alan adı ve geri dönüş kontrolü yapılır.

Bu sözleşme hukuki işlem/kurum gönderimi veya ödeme sağlayıcısı kabulünün gerçekleştiğini iddia etmez.
