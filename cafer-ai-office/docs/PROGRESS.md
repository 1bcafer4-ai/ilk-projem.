# İlerleme Kaydı

## 2026-11-29 — Faz 1 (ilk sürüm)

### Yapılanlar
1. **Ortam incelemesi:** Depo yapısı, araç sürümleri (Node 22, Python 3.13), ağ erişimi kontrol edildi. Mevcut dosyalara dokunulmadı.
2. **Backend:** FastAPI + SQLAlchemy 2 + SQLite; 10 tablo; seed (6 departman, 20 ajan, 3 otomasyon); yeniden başlatma kurtarması.
3. **Ajan motoru:** `BaseAgent` (araç döngüsü, izin listesi, onay kapısı, devam ettirme), `Coordinator` (yönlendirme, çoklu ajan, inceleme, birleştirme, hafıza), bütçe/derinlik sınırları.
4. **Sağlayıcılar:** Demo (mock) ve Anthropic Claude (resmî SDK, yapılandırılmış yönlendirme, effort, reddetme yedeği, hata eşleme).
5. **Araçlar:** 10 araç; çalışma klasörü kısıtı; onaylı yazma/silme/e-posta taslağı; güvenli hesap makinesi.
6. **Zamanlayıcı:** APScheduler cron tetikleyicileri (Europe/Istanbul), elle çalıştırma, geçmiş.
7. **Frontend:** 8 ekran (Sanal Ofis, Yönetim Paneli, Departmanlar + detay, Ajanlar + profil, Görev Merkezi + detay, Onaylar, Otomasyon, Ayarlar), koyu lacivert tema, Framer Motion geçişleri.
8. **3D ofis:** 6 cam bölmeli oda, ajan karakterleri, backend ile senkron durumlar, kamera döndürme/yakınlaştırma/odak/sıfırlama, WebGL yedeği.
9. **Dokümantasyon:** README (kurulum/kullanım/sorun giderme), ARCHITECTURE, DECISIONS, ROADMAP, bu kayıt.

### Test sonuçları (bu ortamda gerçekten çalıştırıldı)
- **Backend pytest: 28/28 geçti** — seed, API uç noktaları, uçtan uca demo görevi, çoklu departman yönlendirme, onay (onay/ret/iptal), izinsiz/bilinmeyen araç engelleme, araç adımı ve model çağrısı bütçesi, derinlik sınırı, yol kaçışı (sembolik bağlantı dahil), güvenli hesap makinesi, hafıza izolasyonu, anahtar sızmaması, otomasyonlar, Anthropic istek biçimi (sahte istemci).
- **Frontend:** `tsc --noEmit` temiz; `next build` başarılı.
- **Uçtan uca (Playwright, headless Chromium, SwiftShader WebGL): 13/13 adım geçti** — hem üretim (`next start`) hem geliştirme (`next dev`) sunucusunda: 3D ofis ve 6 oda, departman paneli ve ajan seçimi, UI'dan görev oluşturma, koordinatör ataması, 3D'de ÇALIŞIYOR durumu, tamamlanan rapor, onay ekranından onay → dosya yazımı, görev geçmişi, panel/departman/profil, liste görünümü, WebGL yokken otomatik liste, anahtar sızmaması, JS hatası olmaması.
- **Kurulum betikleri:** `setup.sh` + `start.sh` temiz bir kopyada çalıştırıldı ve uygulama açıldı.

### Doğrulanmayanlar / bilinen sınırlamalar
- Claude API **canlı olarak denenmedi** (anahtar yok). İstek biçimi sahte istemciyle test edildi.
- Windows PowerShell betikleri (`setup.ps1`, `start.ps1`) bu Linux ortamında **çalıştırılamadı**.
- 3D performansı yazılımsal WebGL ile doğrulandı; gerçek GPU'da FPS ölçümü yapılmadı.
- Demo sağlayıcı aynı ifadeyi içeren görevde her ajana aynı araçları çağırtır (şablon davranışı).
- Zamanlanmış otomasyonlar yalnızca backend çalışırken tetiklenir (kaçırılanlar 1 saat içinde telafi edilir).

## 2026-11-30 — Windows kurulumu ve kullanım modu
- Kullanıcının Windows bilgisayarında (Python 3.14, Node 26) kurulum yapıldı ve uygulama çalıştı.
- Düzeltmeler: `tzdata` bağımlılığı (Windows saat dilimi), PowerShell betikleri UTF-8 BOM (Türkçe karakter),
  `npm.cmd` kullanımı (PowerShell betik engeli), Next.js 16.0.10 → 16.4.6 güvenlik güncellemesi (npm audit: 0).
- Kullanım modu: `CAFER AI OFFICE.bat` artık hazırlanmış paketi (`next start`) çalıştırır, hazır olunca tarayıcıyı açar.
  `Guncelle.bat` (git pull + paketler + build) ve `Gelistirme.bat` (next dev) eklendi.
- Arayüz ve backend yalnızca 127.0.0.1'de dinler (ağdaki diğer cihazlara kapalı).
- Linux'ta doğrulandı: ilk açılış (hazırlama dahil) 11 sn, sonraki açılış 0,7 sn, e2e 13/13.
  Windows `.ps1`/`.bat` betikleri bu ortamda çalıştırılamadı; kullanıcı tarafında denenecek.
