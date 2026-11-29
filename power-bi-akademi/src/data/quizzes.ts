import type { QuizQuestion } from '../types';

/** Five-question end-of-module exams. A module without an entry shows a "coming soon" state. */
export const MODULE_QUIZZES: Record<string, QuizQuestion[]> = {
  m1: [
    {
      id: 'm1q1', question: 'Power BI’ın temel işi aşağıdakilerden hangisidir?',
      options: ['Muhasebe kaydı tutmak', 'Veriyi görsel ve etkileşimli raporlara dönüştürmek', 'Kredi başvurusu onaylamak', 'E-posta göndermek'],
      answer: 1, explanation: 'Power BI bir iş zekâsı aracıdır: veriyi bağlar, modeller ve görsel raporlara dönüştürür.',
    },
    {
      id: 'm1q2', question: 'Raporu hazırladığın, Windows’a kurulan ücretsiz program hangisidir?',
      options: ['Power BI Service', 'Power BI Mobile', 'Power BI Desktop', 'Power Automate'],
      answer: 2, explanation: 'Raporlar Power BI Desktop’ta hazırlanır, Service’e yayımlanıp paylaşılır.',
    },
    {
      id: 'm1q3', question: 'Hazır bir raporu yöneticinle tarayıcıda paylaşmak ve her sabah otomatik yenilemek için hangisini kullanırsın?',
      options: ['Power BI Service', 'Power Query', 'Excel', 'Power BI Desktop'],
      answer: 0, explanation: 'Paylaşım, zamanlanmış yenileme ve dashboard’lar Power BI Service’in (app.powerbi.com) işidir.',
    },
    {
      id: 'm1q4', question: 'Power BI Desktop’ta tablolarını ve sütunlarını hangi bölmede görürsün?',
      options: ['Görselleştirmeler', 'Filtreler', 'Veri', 'Sayfa sekmeleri'],
      answer: 2, explanation: 'Veri bölmesi (eski adıyla Alanlar) modeldeki tabloları ve sütunları listeler.',
    },
    {
      id: 'm1q5', question: 'Veriyi rapora almadan önce temizlediğin araç hangisidir?',
      options: ['DAX', 'Power Query', 'Rapor tuvali', 'Dilimleyici'],
      answer: 1, explanation: 'Power Query veriyi içe aktarır ve temizler. DAX ise model üzerinde hesap yapar.',
    },
  ],
};

/** Pool for "Günün Power BI sorusu". The day of the year picks one. */
export const DAILY_QUESTIONS: QuizQuestion[] = [
  { id: 'd1', question: 'Bir grafikteki çubuğa tıklayınca diğer görsellerin de değişmesine ne denir?', options: ['Çapraz filtreleme', 'Yenileme', 'Birleştirme'], answer: 0, explanation: 'Görseller aynı modeli paylaştığı için birbirini filtreler.' },
  { id: 'd2', question: 'NPL oranı nasıl hesaplanır?', options: ['NPL bakiyesi / toplam limit', 'NPL bakiyesi / toplam bakiye', 'NPL müşteri / tüm şehirler'], answer: 1, explanation: 'Takipteki alacak bakiyesi, toplam kredi bakiyesine bölünür.' },
  { id: 'd3', question: 'Hangi dosya uzantısı bir Power BI raporudur?', options: ['.xlsx', '.pbix', '.csv'], answer: 1, explanation: '.pbix dosyası veriyi, modeli ve raporu birlikte saklar.' },
  { id: 'd4', question: 'Zaman içindeki değişimi göstermek için en uygun görsel hangisidir?', options: ['Pasta grafik', 'Çizgi grafik', 'Kart'], answer: 1, explanation: 'Çizgi grafik ardışık dönemler arasındaki eğilimi en net gösterir.' },
  { id: 'd5', question: 'Limit kullanım oranı %90 olan bir müşteri için doğru yorum hangisidir?', options: ['Limitinin çok azını kullanıyor', 'Limitinin neredeyse tamamını kullanıyor', 'Kartı kapalı'], answer: 1, explanation: 'Kullanım oranı = bakiye / limit. %90, limitin büyük kısmının dolu olduğunu gösterir.' },
  { id: 'd6', question: 'Star schema’da müşteri, ürün, tarih gibi tanım tabloları nasıl adlandırılır?', options: ['Fact tablosu', 'Dimension tablosu', 'Ara tablo'], answer: 1, explanation: 'Dimension (boyut) tabloları “kim, ne, ne zaman” sorularını tanımlar.' },
  { id: 'd7', question: 'Power BI Desktop hangi işletim sisteminde çalışır?', options: ['Windows', 'macOS', 'Her ikisi'], answer: 0, explanation: 'Desktop yalnızca Windows içindir. Mac’te Service tarayıcıdan kullanılabilir.' },
];
