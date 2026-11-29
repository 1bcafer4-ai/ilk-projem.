# CAFER AI OFFICE

Kendi bilgisayarınızda çalışan, yapay zekâ ajanlarından oluşan **kişisel dijital şirket**.
Şirketin kurucusu ve tek insan yöneticisi sizsiniz; altı departmandaki uzman ajanlar merkezî bir
**koordinatör** tarafından yönetilir. Ana ekran, ajanların gerçek çalışma durumlarının canlı
olarak gösterildiği izometrik bir **3D cam bölmeli ofistir**.

![Sanal ofis](docs/screenshots/sanal-ofis.png)

| Departman odağı | Görev sonucu | Onaylar |
|---|---|---|
| ![](docs/screenshots/departman-odak.png) | ![](docs/screenshots/gorev-sonucu.png) | ![](docs/screenshots/onaylar.png) |

> **Önemli:** Uygulama API anahtarı olmadan **demo modunda** açılır. Demo modunda ajan metinleri
> kural tabanlı şablonlardır (gerçek yapay zekâ değildir) ve her çıktıda bu açıkça yazar. Araç
> çağrıları (hesap makinesi, dosya listeleme, onaylı dosya yazma vb.) ise gerçekten çalışır.
> Gerçek yanıtlar için Claude API anahtarı gerekir — bkz. [Claude API'yi etkinleştirme](#claude-apiyi-etkinleştirme).

---

## Gereksinimler

- **Python 3.11+** (3.13 ile test edildi)
- **Node.js 20+** (22 ile test edildi) ve npm
- WebGL destekleyen güncel bir tarayıcı (Chrome, Edge, Firefox). WebGL yoksa ofis otomatik olarak liste görünümüne geçer.

## Kurulum

### Windows

İlk kurulum (bir kez, PowerShell'de):

```powershell
cd cafer-ai-office
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
```

Ardından klasördeki üç dosyayı kullanın (çift tıklayın veya masaüstüne kısayol oluşturun):

| Dosya | Ne yapar |
|---|---|
| **CAFER AI OFFICE.bat** | Uygulamayı **kullanım modunda** başlatır (birkaç saniye) ve tarayıcıyı açar. Kapatmak için pencereyi kapatın. |
| **CAFER AI OFFICE - Guncelle.bat** | Yeni sürümü indirir, paketleri günceller ve uygulamayı yeniden hazırlar (~1-2 dk). Uygulama kapalıyken çalıştırın. |
| **CAFER AI OFFICE - Gelistirme.bat** | **Geliştirme modu**: kod değişiklikleri anında yansır, sayfalar ilk ziyarette derlenir. |

> PowerShell'de `npm` komutu "running scripts is disabled" hatası verirse `npm.cmd` yazın.

### macOS / Linux

```bash
cd cafer-ai-office
./scripts/setup.sh        # bir kez
./scripts/start.sh        # kullanım modu   (./scripts/start.sh dev → geliştirme modu)
./scripts/update.sh       # güncelleme (uygulama kapalıyken)
```

Ardından tarayıcıda **http://127.0.0.1:3000** (veya http://localhost:3000) adresini açın. Arayüz ve
backend yalnızca bu bilgisayardan erişilebilir (127.0.0.1); aynı ağdaki başka cihazlara açık değildir.
Backend API'si http://127.0.0.1:8000 adresindedir (etkileşimli API belgesi: http://127.0.0.1:8000/docs).

### Elle kurulum

```bash
# Backend
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # Windows: copy .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (ayrı terminalde)
cd frontend
npm install
npm run build && npm run start   # geliştirme modu için: npm run dev
```

## Kullanım

1. **Sanal Ofis** (`/`): Altı departman odasını 3D görün. Fareyle sürükleyerek döndürün, tekerlekle
   yakınlaşın/uzaklaşın. Bir odaya veya alttaki departman çiplerine tıklayınca kamera odaya odaklanır
   ve sağda departman detayı açılır. Bir ajana tıklayınca profili açılır. **Sıfırla** kamerayı başa
   döndürür, **Liste** düğmesi 3D yerine liste görünümünü açar.
   - Ajan durumları: 🟢 BOŞTA · 🔵 ÇALIŞIYOR · 🟡 ONAY BEKLİYOR · ⚪ ÇEVRİMDIŞI · 🔴 HATA OLUŞTU
   - Durumlar veri tabanından 2 saniyede bir okunur; ekran rengi, zemin halkası ve baş üstü ışık durumu gösterir.
   - **Yürüyüş:** BOŞTA olan ajanlar ara ara masalarından kalkıp toplantı masasına, kahve köşesine, kapıya veya dinlenme alanına gider. Görev gelince hemen masalarına döner (çalışan ajan masasından ayrılmaz). Üstteki **Yürüyüş: Açık/Kapalı** düğmesiyle kapatılabilir.
2. **Görev Merkezi** (`/tasks`): **Yeni görev** ile görev yazın. Departman/ajan seçmezseniz koordinatör
   seçer. Görev sayfasında atama gerekçesini, alt görevleri, araç çağrılarını, işlem kayıtlarını ve
   sonuç raporunu canlı izleyin.
3. **Onaylar** (`/approvals`): Dosya yazma, silme, e-posta gibi riskli işlemler siz onaylamadan çalışmaz.
   Örnek: *“Python ile not uygulaması taslağı yaz ve dosyaya kaydet”* görevi Teknoloji departmanında
   onay ister; onaylarsanız dosya `backend/workspace/cafer-ciktilar/` altına yazılır.
4. **Yönetim Paneli**, **Departmanlar**, **Ajanlar**: Sayılar, performans, görev geçmişi, ajan
   talimatları, izinli araçlar ve yetkiler. Pasif ajanları profil sayfasından etkinleştirebilirsiniz.
5. **Otomasyon** (`/automations`): Günlük/haftalık/aylık zamanlanmış görevler ve geçmişi. **Şimdi çalıştır** ile hemen deneyin.
6. **Maliyet** (`/costs`): Claude kullanımının token ve tahmini dolar karşılığı; bugün/bu ay/toplam, son 30 gün grafiği,
   ajan/departman/model bazında dağılım ve bütçe durumu. Demo modunda ücret oluşmaz.
7. **Ayarlar** (`/settings`): Sağlayıcı (demo/Claude), model, efor seviyesi, demo hızı, **günlük/aylık harcama limiti**,
   **Bağlantıyı test et** düğmesi ve güvenlik sınırları.

Görev sayfasından sonucu **Markdown dosyası** olarak indirebilir veya **Yazdır / PDF** ile kâğıda ya da PDF'e
aktarabilirsiniz (yazdırma penceresinde "PDF olarak kaydet").

### Denemek için örnek görevler

- `Aylık 45000 TL gelirle bütçe planı hazırla; kira 15000. 45000-15000 kalan ne kadar?` → Finans (+ hesap makinesi aracı)
- `Yatırım bütçesi ve strateji planı hazırla` → Finans + Beyin Takımı (çoklu ajan)
- `Power BI öğrenmek için 4 haftalık çalışma planı hazırla` → Öğrenme
- `Python ile basit bir not uygulaması taslağı yaz ve dosyaya kaydet` → Teknoloji (onay ister)

## Claude API'yi etkinleştirme

1. https://console.anthropic.com adresinden bir API anahtarı oluşturun.
   **Claude Code veya Claude.ai aboneliği API kullanımını karşılamaz**; API ayrıca ücretlendirilir.
2. `backend/.env` dosyasına ekleyin (bu dosya git'e eklenmez):
   ```env
   ANTHROPIC_API_KEY=sk-ant-...
   CAFER_AI_PROVIDER=anthropic
   CAFER_ANTHROPIC_MODEL=claude-opus-5-5
   CAFER_ANTHROPIC_EFFORT=medium
   ```
3. Backend'i yeniden başlatın. Ayarlar ekranında “ANTHROPIC_API_KEY backend'de tanımlı” görünmelidir.
   Sağlayıcıyı ve modeli Ayarlar ekranından da değiştirebilirsiniz.

API anahtarı **yalnızca backend ortam değişkeninde** tutulur; veri tabanına yazılmaz, arayüzden
girilmez ve tarayıcıya gönderilmez. Varsayılan model `claude-opus-5-5`'tir; seçenekler:
`claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`. Sunucu tarafı reddetme yedeği (beta)
varsayılan olarak açıktır; `CAFER_ANTHROPIC_FALLBACK=false` ile kapatılabilir.
Claude modunda Araştırma departmanı ajanları Anthropic'in sunucu tarafı `web_search` aracını kullanabilir.

> ⚠️ Claude entegrasyonu sahte istemciyle birim testlerinden geçmiştir; geliştirme ortamında API
> anahtarı olmadığı için **canlı API ile uçtan uca denenmemiştir**. İlk kullanımda küçük bir görevle deneyin.

## Güvenlik

- Ajanlar yalnızca izin listesindeki araçları kullanabilir; izinsiz istekler engellenir ve kaydedilir.
- **Terminal komutu çalıştıran araç yoktur.** Yapay zekâ çıktısı hiçbir zaman komut olarak çalıştırılmaz.
- Dosya erişimi `CAFER_WORKSPACE_DIRS` klasörleriyle sınırlıdır (varsayılan `backend/workspace`); `../` ve sembolik bağlantı kaçışları engellenir.
- Dosya yazma/silme ve e-posta **kullanıcı onayı** gerektirir. E-posta sağlayıcısı bu sürümde bağlı değildir: onaylansa bile e-posta gönderilmez, yalnızca `workspace/outbox/` altına taslak kaydedilir ve sonuçta bu açıkça yazar.
- Görev derinliği (2), görev başına ajan (3), model çağrısı (24) ve ajan başına araç adımı (6) sınırlıdır.
- Her araç çağrısı ve görev adımı veri tabanına kaydedilir.

## Testler

```bash
# Backend birim/entegrasyon testleri (28 test)
cd backend && .venv/bin/python -m pytest -q          # Windows: .venv\Scripts\python -m pytest -q

# Frontend tip denetimi ve üretim derlemesi
cd frontend && npm run typecheck && npm run build

# Uçtan uca tarayıcı testi (backend ve frontend çalışırken; Playwright gerekir)
cd frontend && npm i -D playwright && npx playwright install chromium
node e2e/demo-flow.mjs
```

## Klasör yapısı

```
cafer-ai-office/
├── backend/            FastAPI + SQLAlchemy + SQLite + APScheduler
│   ├── app/
│   │   ├── agents/     org.py (6 departman, 20 ajan), base.py (ajan sınıfı), coordinator.py
│   │   ├── providers/  base.py (arayüz), mock.py (demo), anthropic_provider.py (Claude)
│   │   ├── tools/      registry.py (araçlar, izinler, çalışma klasörü kısıtı)
│   │   ├── services/   runner, approvals, memory, tasklog, runtime_settings
│   │   ├── routers/    office, tasks, system (REST API)
│   │   └── main.py, models.py, schemas.py, scheduler.py, seed.py
│   └── tests/
├── frontend/           Next.js 16 + React 19 + React Three Fiber + Tailwind + Framer Motion
│   ├── app/            sayfalar (ofis, panel, departmanlar, ajanlar, görevler, onaylar, otomasyon, ayarlar)
│   ├── components/     office/ (3D sahne), ui, Shell
│   └── e2e/            uçtan uca tarayıcı testi
├── docs/               ARCHITECTURE.md, DECISIONS.md, ROADMAP.md, PROGRESS.md
└── scripts/            setup/start (sh + ps1)
```

Ayrıntılar: [Mimari](docs/ARCHITECTURE.md) · [Kararlar](docs/DECISIONS.md) · [Yol haritası](docs/ROADMAP.md) · [İlerleme kaydı](docs/PROGRESS.md)

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Arayüzde “Backend'e ulaşılamadı” | Backend'in 8000 portunda çalıştığını kontrol edin. Farklı adres için frontend'i `CAFER_BACKEND_URL=http://host:port` ile başlatın. |
| 3D ofis boş / siyah | Tarayıcıda donanım hızlandırmayı açın; olmazsa **Liste** görünümünü kullanın. |
| Görev “Sunucu yeniden başlatıldı” hatasıyla başarısız | Görev çalışırken backend kapandı; görevi yeniden oluşturun. Onay bekleyen görevler korunur. |
| Claude'a geçilemiyor | `backend/.env` içinde `ANTHROPIC_API_KEY` olmalı ve backend yeniden başlatılmalı. |
| Veri tabanını sıfırlamak | Backend kapalıyken `backend/data/` klasörünü silin; ilk açılışta yeniden oluşturulur. |
