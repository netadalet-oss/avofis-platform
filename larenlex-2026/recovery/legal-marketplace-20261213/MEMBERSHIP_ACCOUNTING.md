# AVOfis — Üyelik, anonim ilan erişimi ve mali model
Tarih: 14.12.2026. Aday uygulama; gerçek tahsilat ve fatura düzenlenmesi etkin değildir.
Bu şartname bağımsız hukuk hizmetleri pazarını kapsar; LarenLex hukuk ofisinin kendi müşteri başvuruları, dosyaları ve ücretleri aynen ayrı kalır.

## Ticari kurallar
- Misafir ve ücretsiz doğrulanmış hesap: kontrollü ilan/uzmanlık konu kategorileri. İlan ayrıntıları, tutar, karşı taraf bilgileri ve teklifler kapalı.
- Ücretli üyelik: hesap başına yıllık 50 EUR, ayrı işveren/profesyonel yetkisi; sözleşmenin tam sürümü/hash'i kabul edilmeden ve ilgili ödeme sağlayıcıdan doğrulanmadan etkinleşmez. Açık yenileme, otomatik tahsilat yok; yıllık sürenin bitiminde yeni pazar erişimi kapanır. Önceden kurulmuş sözleşmeler ve mali kayıtlar sahiplerine erişilebilir kalır.
- Ücretli üyeler: yayımlanmış iş ve profesyonel ilanlarının kimlikten arındırılmış ayrıntıları, portal aracılı teklif ve karşı teklif, kabul, sözleşme, teslim ve ödeme. Kullanıcı UUID, ad, telefon, e-posta, sosyal medya, IBAN, adres ve harici iletişim bilgileri ilan/teklif API yanıtına konulmaz. Sistem içindeki teklif ID'si karşı taraf kullanıcı UUID'si değildir. Kimlik erişimi özel yönetici yetkisi ve MFA, amaç sınırlaması ve denetim izi ile olmalıdır.
- Moderasyon: yayımlamadan önce ilan metni, her yeni teklif sürümü, teslim özeti ve nihai evrak; kimliği ve iletişim bilgilerini sızdıran içeriğin düzeltme/ret süreci. Belge içeriği ve meta verisi ayrıca denetlenir. Tam anonimlik garanti edilemez; zorunlu sözleşme, meslek, çıkar çatışması, tüketici bilgisi, vergi faturası ve sağlayıcı KYC bilgileri güvenli ayrı kanaldan gerekli ölçüde açıklanır. Kullanıcıların gerçek hukuki muhatabını yanıltma yok.
- İşverenin profesyonelden aldığı hizmetin bedeli üzerinden, bedeli alan profesyonelce AVOfis'e %5. Varsayım: işveren öder, profesyonel alır. Komisyon cent bazında, yarım cent yukarı yuvarlanır. 1000 EUR işlem → 50 EUR portal payı + 950 EUR profesyonel payı (vergi/PSP gideri öncesi).
- 50 EUR ve %5'in KDV dahil/hariç niteliği, komisyonun KDV ve iade öncesi/sonrası matrahı, PSP masrafları, ülke ve B2B/B2C durumuna göre fatura rejimi kesinleştirilmeden canlıya alınmaz.
- Mesleki mevzuat: NOvA Gedragsregel 2 kapsamında yönlendirme bedelleri şartlı; bağımsızlık, uzmanlık, serbest avukat seçimi, şeffaflık, makul bedel ve her işin somut incelemesi. CCBE 5.4 sınır ötesi avukat tanıştırma bedellerine ilişkin yasaklar. Oran otomatik olarak bütün avukatlara uygulanamaz; hukuki uygunluk geçidi ve mesleki belge incelemesi zorunlu. Testteki onay gerçek hukuki onay değildir.

## Ödeme ve hesap planı
- LarenLex ve AVOfis için ayrı gelir merkezleri. AVOfis kendi üyelik ücretini tahsil eder. İş bedelinin ana tutarı AVOfis'in banka hesabına, cüzdanına veya kontrolündeki emanet hesabına uğramaz. Lisanslı sağlayıcı profesyonel hesabı adına işlemi yürütür ve uygun/izinli komisyonu AVOfis'e ayırır. Stripe Connect direct charges / application fee bir teknik adaydır; hesabın ülke, sektör, KYC, ücret, iade, zarar sorumluluğu, gizlilik ve mevzuat kabulü gerekir. Onboarding veya ücretli abonelik başlatılmadı.
- Alternatif: işveren doğrudan profesyonele banka ödemesi + profesyonelin AVOfis komisyon faturasını ayrı ödemesi. Bu alternatifte otomatik kesinti ve anonimlik garanti edilmez; ayrı uzlaştırma ve onay gereklidir.
- Test subledger: üyelik doğrulanmış ödeme → Dr PSP_CLEARING / Cr MEMBERSHIP_DEFERRED (50 EUR). Hizmet dönemi üzerinden gelir tanıma ve vergi ayrıştırması son muhasebe politikasına bağlıdır. Komisyon doğrulanmış split → Dr PSP_CLEARING / Cr COMMISSION_PENDING_TAX (5%); 95% portalın geliri veya nakdi olarak kaydedilmez. Her iki tarafın payları işlem istatistiğinde tutulur.
- Vergi ve kayıt: nihai fatura serileri, hukuki isim/adres ve VAT/KvK bilgisi, KDV matrahı/tutarı, tersine vergileme, banka/PSP uzlaştırması, iade ve chargeback ters kayıtları, belge saklama, DAC7 platform raporlaması. Her şey TEST olarak izole; gerçek fatura, vergi kaydı, ücretli üyelik veya banka transferi yaratılmaz.
- Sonraki kabul: sağlayıcı imzalı webhook + ayrı sağlayıcı sorgusu, canlı/test ayrımı, hesap/tutar/para birimi/sipariş/sözleşme versiyonu, payların bağımsız doğrulanması, tekrar olay engeli, iade ve kısmi ödeme, aktif üyelik iadesinde erişim iptali, belge gizliliği, yetkili muhasebe raporu, veri koruma ve mesleki onay.

## Kaynaklar
https://www.dnb.nl/voor-de-sector/open-boek-toezicht/wet-regelgeving/psd2/elektronische-handelsplatformen-e-commerce-platforms-psd2/
https://docs.stripe.com/connect/direct-charges
https://www.advocatenorde.nl/voor-advocaten/wet-en-regelgeving/gedragsregels/gedragsregels-advocatuur/de-maatschappelijke-rol
https://www.advocatenorde.nl/voor-advocaten/wet-en-regelgeving/gedragsregels/gedragscode-voor-europese-advocaten/5-betrekkingen
https://www.belastingdienst.nl/wps/wcm/connect/en/business/content/information-for-platform-operators-dac7
https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/administratie_bijhouden/facturen_maken/factuureisen/factuureisen
