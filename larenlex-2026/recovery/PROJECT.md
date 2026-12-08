# LarenLex — Tespit, Onarım, İyileştirme ve Geliştirme Ana Projesi
**LLX-TOIG-2026-01 | 08.12.2026 | Durum: UYGULAMA BAŞLANGICI / ÜRETİM NO-GO**

## 1. Amaç ve kapsam
Mevcut portalı değiştirmeden önce tüm kaynakları koruyarak, 25 ana modül, 100 tanımlı alt ekran, tüm gerçek menüler/alt menüler, kartlar, butonlar, bağlantılar, formlar, listeler, paneller, filtreler, kullanıcı rollerinin bütün iş akışları, veri ve belge kaynakları, API, altyapı, mobil erişim ve güvenlik kapsamını işlevsel olarak tamamlamak. Bu proje yeni bir görsel prototip değil, doğrulanabilir üretim yazılımı hedefler. 100 ekran sayısı alt sınırdır; envanterde bulunan her ek bileşen kapsama girer.

Kaynak dayanakları: W1 kabul matrisi (larenlex-2026/docs/W1-25-MODUL-554-KART-KABUL.md), S16 sicili (larenlex-2026/supabase/S16_LIVE_IMPLEMENTATION_2026-11-12.md), W1 README ve SECURITY_OPEN, mevcut Java 21/Spring Boot/Vaadin/PostgreSQL kaynakları, v86 ve öncesi özgün paketler. Bütün B/P/T çıktıları ve önceki talimatnameler bulunup SHA-256 ile eşleştirilir. Sonraki talimatlar kaynak siciline eklenir; v87 kaynak olarak kullanılmaz. Eski Next.js/Express portalı silinmez. Hukukî içerikler için onaydan önce tam metin kamuya verilmez.

## 2. Başlangıç durumu ve kanıt
- GitHub çalışma dalı: work/larenlex-functional-recovery-20261208; ilk iki onarım commit'i 5e5fc35 ve 5b6aec2. PR #19 taslak.
- Kaynak dosyaları üzerinden gerçek statik sayım: 25 benzersiz modül, 100 alt ekran tanımı, 554 benzersiz kart, 554 geçerli biçimli SHA-256 metaverisi. Hash biçimi asıl dosya bütünlüğü kanıtı değildir.
- Kart metaverisinde toplam 1.016 form referansı ve 1.099 kontrol referansı. W1 hedefleri 1.016 form ve 1.101 kontrol eki. Kontrol farkı -2; ilişki ve özgün ek envanteri karşılaştırılacak. Bu sayılar gerçek ayrı dosyaların varlığını kanıtlamaz.
- Daha önce Vercel'de avofis.com P02-T05 önizleme projesi, www.avofis.com eski Avofis projesi ile eşleşiyordu. Dağıtım öncesi yeniden doğrulama gerekli.
- S16 kayıtlarında ayrı PostgreSQL/Supabase projesi, 12 RLS tablosu ve 554 iç kayıt raporlanmış; güncel canlı kabul, gerçek kullanıcı ve RLS entegrasyon testleri henüz bu çalışmada doğrulanmadı.
- Eski devir ZIP'leri, asıl ekler, güncel talimatnameler ve tam runtime test sonuçları bulunmadan kesin tamamlanma oranı üretilemez.
- Tam Maven derlemesi ve tarayıcı E2E kanıtı yok. Önceden belirtilmiş 5.546 test başarısı için çalışma çıktısı mevcut değil; kabul siciline PASS olarak alınamaz.

## 3. Yönetişim
Sanal iş paketleri: proje lideri/konfigürasyon, mimari, frontend, backend, veri mühendisliği, güvenlik/IAM, hukuk ve uyum, finans/entegrasyon, QA ve DevOps. Bu görev ayrımı bağımsız çalışan ajan iddiası değildir. Her iş için bir uygulayıcı, ayrı kontrol görevi, kaynak/commit/çıktı kanıtı, bağımlılık ve geri dönüş planı bulunur. Hukukî ve sağlayıcı onayları yetkili kişilerce verilir; yapay onay üretilmez. P0 kritik güvenlik/veri/derleme; P1 temel işlev; P2 optimizasyon. Bağımlılıklar mantıksaldır; karşılıklı bağımlılıklar önce ortak sözleşme ve test ortamıyla çözülür.

## 4. İş paketleri ve icra sırası
| Paket | Tespit/onarım/geliştirme | Çıkış kanıtı |
|---|---|---|
| R00 | Tüm B/P/T, kaynak ZIP, SHA, talimatname, dal, Vercel, DB, eski/yeni rota envanteri; değişmez baseline ve geri dönüş | Kaynak sicili, dosya/route/DB eşleme, kayıp/fark listesi |
| R01 | Java derleme, eksik sınıf ve rotalar, bağımlılık/konfigürasyon, CI | Java 21 Maven clean verify ve tekrarlanabilir paket |
| R02 | M01–M04, M21: kamu gezinme, 17 grup, 554 kart, arama/filtre, ön inceleme, TR/NL/EN/DE | Tarayıcı senaryoları ve tüm kart bağlantıları; ücret 0; gerçek işlem olmadığı açık |
| R03 | M05/M14/M22/M25: IAM, MFA, RBAC/RLS, tenant, denetim, yedek, secrets, güvenli depolama | İki ayrı kullanıcıyla negatif/pozitif erişim testleri, geri yükleme ve gizli veri taraması |
| R04 | M02/M09/M15/M22: 554 asıl kart, 1.016 form, 1.101 kontrol, geçmiş planlar ve P05–P07; SHA ve ilişki mutabakatı | Asıl dosya listesi, SHA, farkların açıklaması, iç/kamu ayrımı |
| R05 | M04/M06/M07/M09–M13: başvurudan teslim/kabule iş akışları; görev, belge, mesaj, teklif, sözleşme | Yetkili iki taraflı E2E; hatalı geçiş ve tekrar istek reddi |
| R06 | M08/M16–M20/M24: finans, PSP sandbox, partner, kurum, temsil, ülke ve ticaret, API/webhook | Lisans/kurum izinleri, sandbox kanıtı, imza/tekrar/limit testleri; canlı kapılar ayrı |
| R07 | M21/M23/M25: CMS, analitik, erişilebilirlik, hız, izleme, mobil | Dört dil ve ekran boyutu; gerçek sayım mutabakatı ve performans raporu |
| R08 | M01–M25, tüm alt ekranlar, bütün etkileşimli bileşenler, regresyon, güvenlik/uyum ve kullanıcı kabulü | Kanıt matrisi; başarısız/kritik açık yok; gerekli yetkili onaylar |
| R09 | Tek üretim sürümü: staging, yedek, migration, domain, DNS/TLS, rollback, gözlem | Staging E2E; onaylı deployment/commit, iki host aynı sürüm, canlı smoke ve rollback |
| R10 | Devir ve bakım: kaynak, talimat, test, veri, sürüm ve operasyon belgeleri | Kümülatif tek ZIP + SHA-256; asıllar özel depoda; takip edilebilir açık işler |

Her pakette T01 envanter/tespit, T02 kök neden ve tasarım, T03 uygulama/onarım, T04 test/iyileştirme, T05 kabul/devir turu. Geçmeyen tur yeniden açılır; geçmiş B/P/T kayıtları değişmez. Takvim, kaynak erişimi ve onay durumuna bağlıdır; tahmini süre veya yüzde kanıtsız verilmez.

## 5. Her bileşen için zorunlu kabul sözleşmesi
Her ekranın route ve rol haritası; her menü ve butonun hedefi; her formun alan/etiket, doğrulama, sunucu işlemi, yetkisi, idempotency, hata/başarı bildirimi; her kartın gerçek kaynak ve detay bağlantısı; her veri tablosunun şema, RLS ve iz kaydı; her iş akışının izinli durum geçişleri; her entegrasyonun sağlayıcı/izin/sandbox kayıtları; erişilebilir klavye ve mobil davranış. Boş, yükleniyor, hata ve yetkisiz durumları test edilir. Onaysız alanlar işlevsiz görünüm yerine gerekçeli BLOCKED gösterir. Gerçek kayıt yokken demo sayısı üretim verisi gibi sunulmaz.

Kanıt şeması: bileşen ID, modül/ekran, kaynak/commit, ortam, rol, önkoşul, beklenen, gerçekleşen, test komutu/çıktı, tarih, sonuç, açık hata ve tekrar test ID. Durumlar NOT_VERIFIED / IN_PROGRESS / FAIL / BLOCKED / PASS / NOT_APPLICABLE (gerekçeli). PASS yalnız gerçekten yürütülmüş testle. Her test sonucu bir sürüm ve ortamla sınırlıdır. Kaynak dosya sayısı işlevsel tamamlanma sayısı değildir.

## 6. Güvenlik ve hukuki sınırlar
Anonim kullanım yalnız kamu metaverisi ve veri toplamayan ücretsiz ön inceleme; yetkili başvuru ancak gerçek IAM, sahiplik/RLS, denetim ve veri koruma tamamlandığında. İstemciden rol tayini yok. Özel veriler ve hukukî asıllar public Git'e aktarılmaz. SECURITY_OPEN belgesindeki takipli env dosyası riski güvenli biçimde doğrulanır; değerler okunmaz/yayımlanmaz, yetkili kişi koordineli rotasyon ve geçmiş temizliğini yapar. Üretim ödeme, kurum gönderimi, hukukî yayın, ruhsatlı temsil ve dosya yükleme gerekli izinler ve testler olmadan açılmaz. Gizlilik, saklama, erişim hakları ve hukukî yetki ülke bazlı gerçek inceleme ister.

## 7. Yayın kapıları
G0 kaynak ve talimat mutabakatı; G1 temiz derleme/CI; G2 25/25 modül ve keşfedilen bütün ekran/etkileşimlerin PASS veya belgeli güvenli blokajı; G3 554/554 kart ve 1.016/1.101 özgün dosya/ilişki kanıtı (fark açıklanmadan kabul yok); G4 IAM/RLS negatif test ve yedek/restore; G5 hukukî/kurumsal/finansal izinler; G6 staging E2E; G7 onaylı üretim, TLS, domain, smoke ve geri dönüş. Gerçek engelli işlem tamamlanmış sayılmaz; kapsamın nihai kabulü açık işlerin kapatılmasını gerektirir. Herhangi kritik FAIL/kanıtsızlık üretim NO-GO. Ana dal ve mevcut üretim, kabul öncesi korunur; www taşınması mevcut kullanıcı ve eski verinin güvenli devamlılığı doğrulandıktan sonra yapılır.

## 8. Uygulama dosyaları
- module-acceptance.csv: 25 ana modülün öncelik, sorumluluk, bağımlılık, test ve durum matrisi.
- screen-acceptance.csv: mevcut 100 alt ekranın ayrı kabul satırları; keşfedilen etkileşimler ayrıca genişletilir.
- audit_inventory.py: gerçek TSV/screen kaynaklarını okuyup makine okunur rapor üretir. Bu araç runtime, asıl dosya hash doğrulaması veya yayın izni sağlamaz; fark durumunda sıfır olmayan çıkış verir.

Çalıştırma: python3 larenlex-2026/recovery/audit_inventory.py --root . --out inventory-report.json
