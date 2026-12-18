# AVOfis yayın adayı • 16 Aralık 2026

[Önizleme](https://larenlex-is-platformu-kullanim-rehberi-1rtta7m7r.vercel.app) · [Katalog](https://larenlex-is-platformu-kullanim-rehberi-1rtta7m7r.vercel.app/hizmet-katalogu) · [AvWork](https://larenlex-is-platformu-kullanim-rehberi-1rtta7m7r.vercel.app/#avwork)

## Kaynaklar

Dağıtım manifesti 42 kaynak dosyanın Vercel içerik özetlerini içerir. Temel dağıtım `dpl_2o7Yu8AgnqMp6o3LcD5hEEwRQsam`. Aynı Vercel projesinde üretim alan adlarından bağımsız önizleme oluşturuldu. GitHub Next.js portalı bu dağıtımın derleme kökü değildir.

- `catalog-activation-20261211/catalog.mjs` ve `portal-workspace-20261212/portal-shell-build.mjs` üst dizindeki ilgili klasörlerden alınır.
- Bu dizindeki vercel.json, release-build.mjs, discovery.mjs, discovery.css, brief.mjs ve publication.json ile birlikte dağıtım köküne konur. Kalan kaynaklar manifestteki temel dağıtımdan alınır.
- Derleme sırası contact-pipeline.mjs, portal-shell-build.mjs ve release-build.mjs. Son aşama public/services.json yayın listesini üretir. Veri tabanı şeması ve üretim kayıtları değişmez.

## Katalog

554 kimliğin 523’ü bağımsız hizmet olarak gösterilir. 28 işlem ana hizmete bağlanır. P1/16, P3/470 ve P3/495 kapanış, teslim ve dosya devri işlemleri olarak ayrılır. Önceki 57 sorunlu başlıktan 47’si bağımsız hizmet, 10’u alt işlemdir. İlişkili form dosya adları publication.json içinde source alanında yer alır. Form adlarından türetilen başlıklar ve sınıflandırma editoryal değerlendirmedir. Hukuki yetki veya yeni mesleki onay oluşturmaz.

Veri kaynağı değiştiğinde liste yeniden incelenip derlenmelidir. Servis listesinden çıkarma, Supabase’in mevcut açık envanterini kapatmaz. Kişisel kayıtlar bu listeye dahil edilmez.

## Kabul ve geri dönüş

Katalog ve çalışma alanı iş akışlarını ilgili commit üzerinde denetleyin. Geliştirme dalındaki testler sabit önizleme adresi kullanır. Yeni dağıtımda her iki hedef birlikte güncellenir. Yönetici uygulaması yerel, dış bağlantıları engellenmiş bir test sunucusunda çalışır. Kişisel hesap testi sentetiktir. Ödeme, bildirim ve müşteri verisi yazılmaz.

Üretim öncesinde gerçek sağlayıcının doğrulanmış ödeme bildirimi, iade ve fatura akışı, gerçek rol onayları, ilan ve teklif yaşam döngüsü, belge erişimi ve müşteri aydınlatma metni ayrıca doğrulanmalıdır. Canlı yayın için işlevlerin hazır olduğu varsayılmamalıdır. Önizlemeyi geri almak için üretim değişikliği gerekmez. İleride yayınlanırsa geri dönüş öncesinde o andaki son sağlıklı üretim kimliğini kaydedin ve sorun halinde o dağıtımı yeniden etkinleştirin.
