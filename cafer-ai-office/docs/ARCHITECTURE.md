# CAFER AI OFFICE — Mimari

## Genel bakış

```
 Tarayıcı (Next.js / React / R3F)
   │  yalnızca /api/* — 2 sn'lik yoklama (polling)
   ▼
 Next.js rewrites  ──►  FastAPI (127.0.0.1:8000)
                           │
          ┌────────────────┼───────────────────────────┐
          ▼                ▼                           ▼
     REST routers     Görev yürütücü (thread pool)   APScheduler
     (office, tasks,       │                          (günlük/haftalık/aylık)
      system)              ▼                           │
                      Koordinatör ──► BaseAgent × N ◄──┘ (görev oluşturur)
                           │              │
                           ▼              ▼
                     LLMProvider     Araç kayıt defteri (izin listesi,
                     (mock | anthropic)  çalışma klasörü, onay kapısı)
                           │
                           ▼
                     SQLite (SQLAlchemy): departments, agents, tasks, task_logs,
                     tool_calls, approvals, memories, automations, automation_runs, app_settings
```

Tarayıcı backend'e doğrudan değil, Next.js'in `/api/*` yeniden yazma kuralı üzerinden ulaşır.
Böylece CORS sorunu olmaz ve tarayıcı hiçbir gizli bilgi görmez.

## Organizasyon

- `backend/app/agents/org.py`: 6 departman, 20 ajan (her departmandan 1 aktif = 6 aktif), varsayılan otomasyonlar.
- Spesifikasyonda 19 rol listelendiği için 20 hedefini tamamlamak üzere Yaşam departmanına pasif
  **Sağlık ve Spor Koçu** eklendi (bkz. DECISIONS.md, K-08).
- Her ajanın `system_prompt`, `allowed_tools`, `permissions`, `keywords` alanları veri tabanında ayrı
  tutulur ve `PATCH /api/agents/{id}` ile bağımsız yönetilir.
- **Koordinatör** 20 ajandan ayrı bir sistem bileşenidir (`coordinator.py`), veri tabanında ajan değildir.

## Görev yaşam döngüsü

```
PENDING ─► ASSIGNED ─► RUNNING ─► REVIEW ─► COMPLETED
                         │  ▲                  
                         ▼  │ (karar sonrası devam)
                  AWAITING_APPROVAL        Her aşamada ─► FAILED
```

1. `POST /api/tasks` kök görevi `PENDING` oluşturur ve yürütücüye verir.
2. **Koordinatör** yönlendirir: kullanıcının açık ajan/departman seçimi önceliklidir; yoksa sağlayıcının
   `route()` yöntemi (demo: anahtar kelime puanlama; Claude: JSON şemalı yapılandırılmış çıktı).
3. Her atama için bir **alt görev** (depth+1) oluşturulur → `ASSIGNED`. Kök görev `ASSIGNED`.
4. Alt görevler sırayla yürütülür (`RUNNING`). Ajan döngüsü:
   `sağlayıcı turu → araç çağrıları → sonuçlar → … → nihai metin`.
5. Onay gerektiren araç istenirse `ToolCall(pending_approval)` + `Approval` oluşturulur; konuşma durumu
   `tasks.conversation` alanına yazılır ve alt görev + kök görev `AWAITING_APPROVAL` olur.
   Karar verilince (`/approve` veya `/reject`) yürütücü kaldığı yerden devam eder; reddedilen işlem
   çalıştırılmaz ve ajana “reddedildi” sonucu iletilir.
6. Tüm alt görevler bitince kök görev `REVIEW`: koordinatör sonuçları kontrol eder, `synthesize()` ile
   birleştirir, `COMPLETED` (en az bir alt görev başarılıysa) veya `FAILED`.

Görevlerin girdi, çıktı, durum, zaman damgaları, atanan ajan, yönlendirme gerekçesi, model çağrı sayısı,
işlem kayıtları (`task_logs`) ve araç çağrıları (`tool_calls`) saklanır.

## Sınırlar (sonsuz döngü / maliyet koruması)

| Sınır | Varsayılan | Nerede |
|---|---|---|
| Maks. görev derinliği | 2 | Koordinatör; ajanlar alt görev oluşturamaz (`can_delegate=False`) |
| Görev başına maks. ajan | 3 | Koordinatör |
| Kök görev başına maks. model çağrısı | 24 | BaseAgent + birleştirme |
| Ajan başına maks. araç adımı | 6 | BaseAgent |

## Sağlayıcı katmanı

`LLMProvider` arayüzü üç yöntem tanımlar: `route`, `run_agent_turn`, `synthesize`. Konuşma biçimi
Anthropic Messages API içerik bloklarıdır (`text`, `tool_use`, `tool_result`), bu yüzden ajan motoru
sağlayıcıdan bağımsızdır.

- **MockProvider** (demo): deterministik, ağsız. İlk turda metne göre araç ister (ifade → `calculator`,
  tarih kelimeleri → `get_current_datetime`, “dosya” → `list_workspace_files`, “kaydet” →
  `write_workspace_file`), ikinci turda şablon rapor üretir. Her çıktıda **DEMO MODU** uyarısı vardır.
  `demo_step_delay` (varsayılan 1,2 sn) adımlar arasında bekler; böylece 3D ofiste çalışma izlenebilir.
- **AnthropicProvider**: resmî `anthropic` SDK. `output_config.effort` yapılandırılabilir; yönlendirme
  `output_config.format` (JSON şeması, yalnızca aktif ajan kimlikleri `enum`) ile yapılır; reddetme
  (`stop_reason == "refusal"`) ve SDK hata sınıfları Türkçe `ProviderError`'a çevrilir; varsayılan olarak
  sunucu tarafı yedek (`fallbacks: "default"`, beta) açıktır. `pause_turn` için döngü devam eder.

## Araçlar ve güvenlik

`backend/app/tools/registry.py`:

| Araç | Risk | Onay |
|---|---|---|
| get_current_datetime, calculator (AST tabanlı, `eval` yok), search_memory | okuma | – |
| save_memory (yalnızca bireysel/departman hafızası) | dahili | – |
| list_workspace_files, read_workspace_file (100 KB sınırı, UTF-8) | okuma | – |
| write_workspace_file (üzerine yazma için açık bayrak) | yazma | ✅ |
| delete_workspace_file | yıkıcı | ✅ |
| send_email (gönderim yok, yalnızca taslak) | harici | ✅ |
| web_search (Claude sunucu aracı, yalnızca anthropic modunda) | okuma | – |

- İzin listesi dışındaki, bilinmeyen veya sağlayıcı-tarafı araç istekleri `blocked` olarak kaydedilir.
- Yol çözümleme `Path.resolve()` ile yapılır; çalışma klasörü dışına çıkan yollar (sembolik bağlantılar dahil) reddedilir.
- Uygulama yeniden başlarken yarıda kalan görevler dürüstçe `FAILED` olarak işaretlenir; onay bekleyenler korunur.

## Maliyet ve bütçe

- `LLMProvider.hooks` (yalnızca ücretli sağlayıcıda) → `services/usage.UsageHooks`:
  - `before_call`: günlük/aylık limit kontrolü; doluysa `ProviderError`, istek **gönderilmez**.
  - `after_call`: `llm_usage` satırı (kök görev, alt görev, ajan, departman, amaç, model, token'lar, web araması, $).
    Ayrı veri tabanı oturumuyla hemen yazılır; bu yüzden ajan/koordinatör her model çağrısından önce kendi
    oturumunu commit eder (SQLite tek yazıcı).
- Fiyatlar `services/pricing.py`; yanıtı yedek model verdiyse (`response.model`) o modelin fiyatı kullanılır,
  bilinmeyen modelde yapılandırılmış modelin fiyatı + "tahmini" işareti.
- `GET /api/costs` özet ve günlük seri; görev ayrıntısında `cost`; panelde bugün/bu ay.

## Hafıza

`memories` tablosu üç kapsam taşır: `shared` (ortak — yalnızca koordinatör yazar), `department`
(departman), `agent` (bireysel). Bir ajan yalnızca ortak + kendi departmanı + kendi bireysel kayıtlarını
görür (`services/memory.py`). Koordinatör her görev sonunda ortak ve departman özeti, ajan ise bireysel
not yazar; ajan sistem istemine ilgili kayıtlar eklenir.

## 3D ofis

`frontend/components/office/`:
- `layout.ts`: 3×2 oda ızgarası, masa yerleşimi, kamera konumları.
- `OfficeScene.tsx`: React Three Fiber sahnesi — prosedürel ahşap zemin dokusu (CanvasTexture), cam
  bölmeler (`MeshPhysicalMaterial`, `depthWrite: false`), çerçeveler, masa/monitör/sandalye, bitkiler,
  toplantı masası, kanepe, beyaz tahta, ajan karakterleri; `drei` `CameraControls` ile yumuşak odak ve
  sıfırlama, `Environment` + `Lightformer` ile ağ gerektirmeyen yansımalar.
- Durum eşlemesi: monitör ışıması, zemin halkası rengi, baş üstü ışık (onay bekleyen/hata için nabız),
  çalışırken yazma animasyonu, çevrimdışı ajan yarı saydam.
- Performans: geometri/malzemeler modül düzeyinde paylaşılır, tek gölgeli ışık (2048 harita), `dpr` ≤ 1.75,
  HTML etiketler yalnızca oda başına ve üzerine gelinen/seçilen ajan için.
- `OfficeView.tsx`: HUD, durum lejantı, departman çipleri, yan panel (Framer Motion), WebGL algılama +
  hata sınırı (ErrorBoundary) ile otomatik liste görünümü.

## API özeti

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | /api/office | 3D sahne için departman+ajan durumları |
| GET | /api/dashboard | panel sayıları, son görevler, 24 saatlik faaliyet |
| GET | /api/departments, /api/departments/{id} | departman, çalışanlar, performans, görev geçmişi |
| GET/PATCH | /api/agents, /api/agents/{id} | profil, talimat, araçlar, yetkiler, geçmiş; etkinleştirme |
| POST | /api/agents/{id}/reset | HATA durumunu sıfırla |
| GET/POST | /api/tasks | görev listesi / oluşturma |
| GET | /api/tasks/{id} | ayrıntı: alt görevler, kayıtlar, araç çağrıları, onaylar, sonuç |
| POST | /api/tasks/{id}/cancel | onay bekleyen/bekleyen görevi iptal |
| GET | /api/approvals?status=PENDING\|ALL | onaylar |
| POST | /api/approvals/{id}/approve \| reject | karar |
| GET/POST/PATCH/DELETE | /api/automations… | otomasyonlar; `/run` elle çalıştırma; `/api/automations-history` |
| GET/PUT | /api/settings | gizli olmayan ayarlar (anahtar asla döndürülmez) |
| GET | /api/health | sağlık ve mod |
