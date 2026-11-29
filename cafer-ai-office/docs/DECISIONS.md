# Mimari Karar Kayıtları

**K-01 — Proje mevcut dosyalardan ayrı klasörde.** Depoda `power-bi-akademi/`, `docs/` (GitHub Pages
yayını) ve `index.html` vardı. Hiçbirine dokunulmadı; CAFER AI OFFICE `cafer-ai-office/` altında bağımsız.

**K-02 — Tarayıcı ↔ backend iletişimi Next.js rewrites ile.** Frontend yalnızca `/api/*` çağırır; Next.js
bunu `CAFER_BACKEND_URL`'ye (varsayılan `127.0.0.1:8000`) aktarır. CORS ayarı gerekmez, backend yerel
arayüzde dinler, gizli bilgi tarayıcıya ulaşmaz.

**K-03 — Canlı durum için yoklama (polling), WebSocket değil.** 2 sn'lik yoklama tek kullanıcılı yerel
uygulama için yeterli, basit ve hataya dayanıklı. SSE/WebSocket yol haritasında.

**K-04 — Konuşma biçimi = Anthropic içerik blokları.** Demo sağlayıcı da aynı `text/tool_use/tool_result`
bloklarını üretir. Böylece ajan motoru, onay sonrası devam etme ve araç kayıtları her iki sağlayıcıda
aynı koddan geçer; demo ile test edilen akış Claude ile birebir aynıdır.

**K-05 — Onay için manuel ajan döngüsü (SDK tool runner değil).** Onay saatler sonra gelebilir ve sunucu
yeniden başlayabilir. Bu yüzden döngü durumu (`messages` + bekleyen sonuçlar) veri tabanına yazılır ve
karar sonrası kaldığı yerden sürdürülür. SDK'nın bellek içi tool runner'ı bu kalıcılığı sağlamaz.

**K-06 — Alt görev yalnızca koordinatörden.** Ajanlara görev devretme aracı verilmedi
(`can_delegate=False`); derinlik, ajan sayısı ve model çağrısı sınırları koordinatör ve BaseAgent'ta
zorlanır. Sonsuz görev aktarımı yapısal olarak imkânsız.

**K-07 — Dürüstlük kuralları kodda.** Demo metinleri her zaman “DEMO MODU” uyarısı taşır; demo
araştırmacı “doğrulanmış bulgu yoktur” der; e-posta aracı onaylansa bile “GÖNDERİLMEDİ” der;
yeniden başlatmada yarıda kalan görevler “tamamlandı” değil “başarısız” işaretlenir.

**K-08 — 20. ajan.** Spesifikasyonda 19 rol listelendi (3+3+3+3+3+4) ama 20 ajan hedeflendi. Yaşam
departmanına pasif “Sağlık ve Spor Koçu (Kerem)” eklendi. Kolayca kaldırılabilir/değiştirilebilir (`org.py`).

**K-09 — Varsayılan model `claude-opus-5-5`, effort `medium`, sunucu tarafı yedek açık.** Model ve efor
Ayarlar'dan değiştirilebilir (izin listesi: opus-5-5, sonnet-5-5, haiku-5-5, fable-5-2). Opus 5.5'te
düşünme kapatılamadığı için `thinking` parametresi gönderilmez (uyarlanabilir varsayılan). Reddetme yedeği
beta özelliğidir; sorun çıkarırsa `CAFER_ANTHROPIC_FALLBACK=false`.

**K-10 — API anahtarı yalnızca ortam değişkeninde.** Ayarlar ekranı anahtarı girmez/göstermez; yalnızca
“tanımlı mı” bilgisini gösterir. Anahtar yokken Claude'a geçiş backend tarafından reddedilir (400).

**K-11 — Terminal aracı yok.** “Yapay zekâ tarafından üretilen komutları çalıştırma” gereksinimi en güçlü
biçimde, böyle bir araç hiç tanımlanmayarak karşılandı. Hesap makinesi `eval` yerine AST beyaz listesi kullanır.

**K-12 — SQLite + `create_all`.** İlk sürümde migrasyon aracı yok; şema değişirse `backend/data/` silinip
yeniden oluşturulur. PostgreSQL + Alembic Faz 3'te. Zaman damgaları `UTCDateTime` tipiyle UTC saklanır.

**K-13 — 3D varlıklar prosedürel.** Harici model/doku/HDR indirmesi yok (ahşap dokusu canvas ile üretilir,
yansımalar `Lightformer` ile). Uygulama çevrimdışı çalışır, telif riski yoktur, ilk yükleme hızlıdır.
Sistem fontu kullanılır (Google Fonts derleme sırasında internet gerektirdiği için kaldırıldı).

**K-14 — Bağımlılık sürümleri sabitlendi.** Kurulum sırasında `framer-motion@12.23` ile `motion-dom@12.43`
uyumsuzluğu derlemeyi kırdı; tüm frontend ve backend sürümleri tam sürüm olarak sabitlendi.
