# CAFER AI OFFICE — Yol Haritası ve Görev Listesi

Durum işaretleri: ✅ tamamlandı ve test edildi · 🟡 kısmen · ⬜ planlandı

## Faz 0 — Ortam incelemesi
- ✅ Depo incelendi: `power-bi-akademi/`, `docs/` (GitHub Pages), `index.html` mevcut. Bunlara dokunulmadı; proje `cafer-ai-office/` altında bağımsız tutuldu.
- ✅ Araçlar: Node 22, npm 10, Python 3.13. Anthropic API anahtarı yok → demo (mock) modu esas alındı.

## Faz 1 — İlk sürüm (MVP) — bu aşama
| # | Görev | Durum |
|---|-------|-------|
| 1 | Klasör yapısı, mimari dokümanı, karar kayıtları | ✅ |
| 2 | Backend altyapısı (FastAPI + SQLAlchemy + SQLite + Pydantic) | ✅ |
| 3 | Organizasyon verisi: 6 departman, 20 ajan (6 aktif), koordinatör | ✅ |
| 4 | Değiştirilebilir yapay zekâ sağlayıcısı: `mock` + `anthropic` | ✅ (anthropic canlı API ile test edilmedi, anahtar yok) |
| 5 | Ajan temel sınıfı, araç izin listesi, çalışma klasörü kısıtı | ✅ |
| 6 | Koordinatör: yönlendirme, çoklu ajan, derinlik/bütçe sınırı, birleştirme, rapor | ✅ |
| 7 | Görev yaşam döngüsü (PENDING→ASSIGNED→RUNNING→REVIEW→COMPLETED / FAILED / AWAITING_APPROVAL) | ✅ |
| 8 | Onay sistemi (dosya yazma, e-posta vb. riskli araçlar) | ✅ |
| 9 | Ortak / departman / bireysel hafıza ayrımı | ✅ |
| 10 | APScheduler ile otomasyonlar (günlük/haftalık/aylık) + geçmiş | ✅ |
| 11 | Next.js arayüzü: Sanal Ofis, Panel, Departmanlar, Ajanlar, Görev Merkezi, Otomasyon, Onaylar, Ayarlar | ✅ |
| 12 | 3D ofis (R3F): 6 cam bölmeli oda, ajan karakterleri, durum senkronu, kamera odak/sıfırlama, WebGL yedeği | ✅ |
| 13 | Backend testleri (pytest) + uçtan uca tarayıcı testi (Playwright) | ✅ |
| 14 | Kurulum ve kullanım dokümantasyonu | ✅ |

## Faz 2 — Gerçek yetenekler (sonraki)
- ⬜ Claude API ile canlı doğrulama (kullanıcı anahtarı ile) ve maliyet takibi (token kullanımı tabloya).
- ⬜ Gerçek web araştırması aracı (Claude `web_search` sunucu aracı) — Araştırma departmanı için.
- ⬜ Görev sonuçlarını Markdown/PDF olarak dışa aktarma.
- ⬜ Pasif 14 ajanın kademeli etkinleştirilmesi ve departman içi iş bölümü.
- ⬜ WebSocket/SSE ile anlık durum (şu an 2 sn'lik yoklama).
- ⬜ Departman performans grafikleri (zaman serisi).

## Faz 3 — Ürünleşme
- ⬜ Yerel kimlik doğrulama (tek kullanıcı parolası).
- ⬜ Paketleme (tek komutla kurulum / masaüstü uygulaması).
- ⬜ SQLite → PostgreSQL geçiş seçeneği (Alembic migrasyonları).
- ⬜ Harici entegrasyonlar (takvim, e-posta) — her biri onay kapısının arkasında.
