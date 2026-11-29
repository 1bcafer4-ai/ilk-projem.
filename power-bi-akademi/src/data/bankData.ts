/**
 * Fully synthetic credit-card portfolio. No real customer or bank data.
 * A seeded generator keeps every chart and lesson consistent across reloads.
 */

export const SEGMENTS = ['Bireysel', 'Premium', 'KOBİ', 'Genç'] as const;
export const CITIES = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Adana'] as const;
export const CARD_TYPES = ['Classic', 'Gold', 'Platinum', 'Business'] as const;
export const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'] as const;
export const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'] as const;
export const DELAY_BUCKETS = ['Gecikmesiz', '1-30 gün', '31-60 gün', '61-90 gün', '90+ gün (NPL)'] as const;

export type Segment = (typeof SEGMENTS)[number];
export type City = (typeof CITIES)[number];
export type CardType = (typeof CARD_TYPES)[number];
export type Month = (typeof MONTHS)[number];
export type DelayBucket = (typeof DELAY_BUCKETS)[number];

export interface Customer {
  id: string;
  segment: Segment;
  city: City;
  cardType: CardType;
  monthlyIncome: number;
  limit: number;
}

/** One row per customer per month: the fact table. */
export interface MonthlyRecord {
  customerId: string;
  monthIndex: number;
  month: Month;
  segment: Segment;
  city: City;
  cardType: CardType;
  limit: number;
  balance: number;
  payment: number;
  delayBucket: DelayBucket;
  isNpl: boolean;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rand: () => number, items: readonly T[], weights: number[]): T {
  const total = weights.reduce((s, w) => s + w, 0);
  let x = rand() * total;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

const SEGMENT_PROFILE: Record<Segment, { income: [number, number]; card: number[]; risk: number }> = {
  Bireysel: { income: [25000, 60000], card: [6, 3, 0.5, 0], risk: 1 },
  Premium: { income: [90000, 250000], card: [0, 3, 6, 0.5], risk: 0.5 },
  KOBİ: { income: [60000, 180000], card: [0, 1, 1, 6], risk: 1.3 },
  Genç: { income: [17000, 35000], card: [8, 1, 0, 0], risk: 1.6 },
};

function generate() {
  const rand = mulberry32(20251129);
  const customers: Customer[] = [];
  const records: MonthlyRecord[] = [];

  for (let i = 0; i < 600; i++) {
    const segment = pickWeighted(rand, SEGMENTS, [45, 15, 15, 25]);
    const profile = SEGMENT_PROFILE[segment];
    const city = pickWeighted(rand, CITIES, [34, 18, 15, 11, 11, 11]);
    const cardType = pickWeighted(rand, CARD_TYPES, profile.card);
    const monthlyIncome = roundTo(profile.income[0] + rand() * (profile.income[1] - profile.income[0]), 500);
    const limit = roundTo(monthlyIncome * (1.5 + rand() * 1.5), 1000);
    const customer: Customer = { id: `M${String(i + 1).padStart(4, '0')}`, segment, city, cardType, monthlyIncome, limit };
    customers.push(customer);

    // Delay state 0..4 moves month to month; NPL (4) is sticky. A small legacy stock starts in NPL.
    let state = rand() < 0.025 * profile.risk ? 4 : 0;
    let usage = 0.15 + rand() * 0.55;
    for (let m = 0; m < 12; m++) {
      const seasonal = m >= 10 ? 0.08 : m === 6 || m === 7 ? 0.04 : 0;
      usage = Math.min(0.98, Math.max(0.03, usage + (rand() - 0.5) * 0.12 + seasonal * 0.5));
      if (state < 4) {
        const r = rand();
        const enter = 0.018 * profile.risk * (usage > 0.8 ? 2.2 : 1) * (1 + m * 0.03);
        if (state === 0) { if (r < enter) state = 1; }
        else if (r < 0.42) state += 1; // keeps missing payments
        else if (r < 0.72) state = 0; // pays and cures
      }
      const balance = roundTo(customer.limit * (state === 4 ? Math.max(usage, 0.85) : usage + seasonal), 10);
      const payment = state === 0 ? roundTo(balance * (0.3 + rand() * 0.7), 10) : state === 4 ? 0 : roundTo(balance * 0.05 * rand(), 10);
      records.push({
        customerId: customer.id, monthIndex: m, month: MONTHS[m], segment, city, cardType,
        limit: customer.limit, balance: Math.min(balance, customer.limit), payment,
        delayBucket: DELAY_BUCKETS[state], isNpl: state === 4,
      });
    }
  }
  return { customers, records };
}

export const BANK = generate();

// ---- Shared aggregation helpers ----

export type Dimension = 'month' | 'segment' | 'city' | 'cardType' | 'delayBucket';
export type MeasureKey = 'balance' | 'limit' | 'customers' | 'nplBalance' | 'nplRatio' | 'utilization';

export const DIMENSIONS: Record<Dimension, { label: string; values: readonly string[] }> = {
  month: { label: 'Ay', values: MONTHS },
  segment: { label: 'Segment', values: SEGMENTS },
  city: { label: 'Şehir', values: CITIES },
  cardType: { label: 'Kart tipi', values: CARD_TYPES },
  delayBucket: { label: 'Gecikme kovası', values: DELAY_BUCKETS },
};

export const MEASURES: Record<MeasureKey, { label: string; format: 'tl' | 'count' | 'pct'; dax: string }> = {
  balance: { label: 'Toplam Bakiye', format: 'tl', dax: 'SUM(Kartlar[Bakiye])' },
  limit: { label: 'Toplam Limit', format: 'tl', dax: 'SUM(Kartlar[Limit])' },
  customers: { label: 'Müşteri Sayısı', format: 'count', dax: 'DISTINCTCOUNT(Kartlar[MusteriNo])' },
  nplBalance: { label: 'NPL Bakiyesi', format: 'tl', dax: 'CALCULATE(SUM(Kartlar[Bakiye]), Kartlar[NPL] = TRUE())' },
  nplRatio: { label: 'NPL Oranı', format: 'pct', dax: 'DIVIDE([NPL Bakiyesi], [Toplam Bakiye])' },
  utilization: { label: 'Limit Kullanım Oranı', format: 'pct', dax: 'DIVIDE([Toplam Bakiye], [Toplam Limit])' },
};

export function measure(rows: MonthlyRecord[], key: MeasureKey): number {
  const sum = (f: (r: MonthlyRecord) => number) => rows.reduce((s, r) => s + f(r), 0);
  switch (key) {
    case 'balance': return sum((r) => r.balance);
    case 'limit': return sum((r) => r.limit);
    case 'customers': return new Set(rows.map((r) => r.customerId)).size;
    case 'nplBalance': return sum((r) => (r.isNpl ? r.balance : 0));
    case 'nplRatio': { const b = sum((r) => r.balance); return b ? sum((r) => (r.isNpl ? r.balance : 0)) / b : 0; }
    case 'utilization': { const l = sum((r) => r.limit); return l ? sum((r) => r.balance) / l : 0; }
  }
}

export function groupBy(rows: MonthlyRecord[], dim: Dimension, key: MeasureKey) {
  return DIMENSIONS[dim].values.map((value) => ({
    name: value,
    value: measure(rows.filter((r) => r[dim] === value), key),
  }));
}

export const LAST_MONTH_INDEX = 11;
