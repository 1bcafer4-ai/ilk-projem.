# Power BI Akademi · CAFeR ACADEMY

Power BI'ı sıfırdan öğrenmek için görsel ve etkileşimli kişisel eğitim platformu.

## Başlatma

Bilgisayarda [Node.js](https://nodejs.org) (sürüm 18 veya üzeri) kurulu olmalı.

```bash
cd power-bi-akademi
npm install      # ilk seferde bağımlılıkları kurar
npm run dev      # geliştirme sunucusunu başlatır → http://localhost:5173
```

Diğer komutlar:

| Komut | Ne yapar |
|---|---|
| `npm run build` | Tip kontrolü yapar ve yayına hazır dosyaları `dist/` klasörüne üretir |
| `npm run preview` | Üretilen `dist/` klasörünü yerelde açar |
| `npm run typecheck` | Sadece TypeScript kontrolü |

## Teknolojiler

React 18 · TypeScript · Vite · Tailwind CSS · Recharts · Framer Motion · Lucide React · React Router (HashRouter)

## Klasör yapısı

```
src/
  data/        modules.ts (modül ve ders listesi), quizzes.ts, bankData.ts (sentetik banka verisi)
  lessons/     kit.tsx (ders yapı taşları), registry.ts (ders içerik kaydı), m1/ (Modül 1 dersleri)
  pages/       Ana Sayfa, Yolculuk, Dersler, Ders Detay, Laboratuvar, Testler, Final, İlerleme
  components/  Menü, Quiz, ilerleme halkası, kartlar
  hooks/       useProgress.tsx (LocalStorage ile ilerleme kaydı)
```

## Yeni ders eklemek

1. `src/lessons/mX/` altında bir dosya oluştur ve `LessonContent` nesnesini dışa aktar
   (theory, visual, mechanism, example, practice, quiz).
2. `src/lessons/registry.ts` içine bir satır ekle: `'m2-temizleme': temizleme,`

Ders, yolculuk, ders listesi ve ana sayfada otomatik olarak "Hazır" görünür.

## Veri

Bankacılık verileri tamamen sentetiktir: 600 kurgusal müşteri, 12 aylık kart bakiyesi,
limit, ödeme ve gecikme verisi, sabit bir tohum (seed) ile üretilir. Gerçek müşteri veya banka verisi içermez.

## İnternette yayın (GitHub Pages)

Uygulamanın yayın kopyası deponun kökündeki `docs/` klasöründedir. Kodda değişiklik yaptıktan sonra
`npm run build:pages` komutu bu klasörü yeniden üretir. Değişiklik gönderildiğinde GitHub Pages siteyi birkaç dakika içinde günceller.
