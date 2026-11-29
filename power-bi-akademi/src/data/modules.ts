import { BarChart3, Boxes, Calculator, Landmark, LayoutDashboard, Wand2 } from 'lucide-react';
import type { LessonMeta, ModuleMeta } from '../types';

type LessonSeed = [slug: string, title: string, summary: string, minutes: number];

function lessons(moduleId: string, seeds: LessonSeed[]): LessonMeta[] {
  return seeds.map(([slug, title, summary, minutes]) => ({ id: `${moduleId}-${slug}`, moduleId, title, summary, minutes }));
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'm1', order: 1, title: 'Power BI Temelleri', level: 'Başlangıç', icon: BarChart3,
    description: 'Power BI nedir, hangi parçalardan oluşur ve ilk rapor nasıl yapılır?',
    lessons: lessons('m1', [
      ['nedir', 'Power BI nedir?', 'Veriden karara giden yolun dört durağı.', 12],
      ['desktop-service', 'Power BI Desktop ve Service', 'Raporu nerede yaparsın, nerede paylaşırsın?', 10],
      ['arayuz', 'Arayüz tanıtımı', 'Power BI Desktop ekranının yedi bölgesi.', 12],
      ['veri-kaynaklari', 'Veri kaynakları', 'Excel, CSV, veritabanı ve web kaynakları.', 10],
      ['ilk-rapor', 'İlk raporumuz', 'Sıfırdan üç görsellik bir rapor.', 20],
    ]),
  },
  {
    id: 'm2', order: 2, title: 'Power Query', level: 'Başlangıç', icon: Wand2,
    description: 'Veriyi içe aktar, temizle ve rapora hazır hale getir.',
    lessons: lessons('m2', [
      ['ice-aktarma', 'Veri içe aktarma', 'Kaynağa bağlanmak ve önizleme.', 10],
      ['temizleme', 'Veri temizleme', 'Kirli veriyi adım adım düzeltmek.', 15],
      ['bos-hatali', 'Boş ve hatalı veriler', 'null, hata ve tutarsız değerler.', 12],
      ['sutun-islemleri', 'Sütun işlemleri', 'Böl, birleştir, tür değiştir, yeni sütun.', 15],
      ['merge-append', 'Merge ve Append', 'Tabloları yan yana ve alt alta birleştirmek.', 15],
    ]),
  },
  {
    id: 'm3', order: 3, title: 'Veri Modelleme', level: 'Orta', icon: Boxes,
    description: 'Tabloları ilişkilendir ve sağlam bir model kur.',
    lessons: lessons('m3', [
      ['tablolar', 'Tablolar', 'Modeldeki tabloların rolleri.', 10],
      ['iliskiler', 'İlişkiler', 'Anahtar sütunlar ve filtre yönü.', 15],
      ['birden-coga', 'Birden çoğa ilişkiler', '1:* ilişkinin mantığı.', 12],
      ['star-schema', 'Star Schema', 'Yıldız şeması neden tercih edilir?', 15],
      ['fact-dimension', 'Fact ve Dimension tabloları', 'Olaylar ve tanımlar.', 12],
    ]),
  },
  {
    id: 'm4', order: 4, title: 'DAX', level: 'Orta', icon: Calculator,
    description: 'Ölçüler yaz, hesapların nasıl çalıştığını gör.',
    lessons: lessons('m4', [
      ['measure', 'Measure kavramı', 'Ölçü ile hesaplanmış sütun farkı.', 12],
      ['sum', 'SUM', 'En temel toplama.', 8],
      ['countrows', 'COUNTROWS', 'Satır saymak.', 8],
      ['calculate', 'CALCULATE', 'Filtre bağlamını değiştirmek.', 20],
      ['filter', 'FILTER', 'Satır satır koşul uygulamak.', 15],
      ['sumx', 'SUMX', 'Satır bazında hesaplayıp toplamak.', 15],
      ['zaman', 'Temel zaman analizleri', 'YTD, önceki ay, yıllık değişim.', 20],
    ]),
  },
  {
    id: 'm5', order: 5, title: 'Dashboard Tasarımı', level: 'Orta', icon: LayoutDashboard,
    description: 'Doğru görseli seç, raporu profesyonel tasarla.',
    lessons: lessons('m5', [
      ['kpi', 'KPI kartları', 'Tek bakışta okunan sayılar.', 10],
      ['sutun', 'Sütun grafikleri', 'Karşılaştırma için.', 10],
      ['cizgi', 'Çizgi grafikleri', 'Zaman içindeki değişim için.', 10],
      ['pasta', 'Pasta grafikleri', 'Ne zaman kullanılır, ne zaman kullanılmaz?', 8],
      ['slicer', 'Slicer ve filtreler', 'Raporu etkileşimli yapmak.', 12],
      ['tasarim', 'Profesyonel rapor tasarımı', 'Düzen, renk ve hiyerarşi.', 15],
    ]),
  },
  {
    id: 'm6', order: 6, title: 'Bankacılık Analizi', level: 'İleri', icon: Landmark,
    description: 'Kredi kartı portföyünü uçtan uca analiz et.',
    lessons: lessons('m6', [
      ['portfoy', 'Kredi kartı portföy analizi', 'Kart sayısı, bakiye ve kullanım.', 20],
      ['limit-risk', 'Limit ve risk analizi', 'Limit kullanım oranı ve risk bantları.', 20],
      ['npl', 'NPL analizi', 'Takipteki alacak oranı nasıl hesaplanır?', 20],
      ['batik', 'Aylık batık gelişimi', 'Gecikme kovaları ve aylık trend.', 20],
      ['segment', 'Müşteri segmentasyonu', 'Gelir ve davranışa göre gruplar.', 15],
      ['yonetici', 'Yönetici dashboard’u', 'Tek sayfada portföyün özeti.', 25],
    ]),
  },
];

export const ALL_LESSONS: LessonMeta[] = MODULES.flatMap((m) => m.lessons);

export function getModule(id: string): ModuleMeta | undefined {
  return MODULES.find((m) => m.id === id);
}

export function getLesson(id: string): LessonMeta | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}
