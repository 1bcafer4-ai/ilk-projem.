import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon, AreaChart as AreaIcon, Table2, Plus, X, Filter, Info } from 'lucide-react';
import {
  BANK, CARD_TYPES, CITIES, DIMENSIONS, MEASURES, MONTH_NAMES, SEGMENTS, groupBy, measure,
  type Dimension, type MeasureKey, type MonthlyRecord,
} from '../data/bankData';
import { formatByKind } from '../lib/format';
import { readJson, writeJson } from '../lib/storage';
import { useProgress } from '../hooks/useProgress';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';

type ChartType = 'bar' | 'line' | 'area' | 'pie' | 'table';
const CHART_TYPES: { key: ChartType; label: string; icon: typeof BarChart3 }[] = [
  { key: 'bar', label: 'Sütun', icon: BarChart3 },
  { key: 'line', label: 'Çizgi', icon: LineIcon },
  { key: 'area', label: 'Alan', icon: AreaIcon },
  { key: 'pie', label: 'Pasta', icon: PieIcon },
  { key: 'table', label: 'Tablo', icon: Table2 },
];
// Categorical order is fixed so a category keeps its color when filters change.
const PALETTE = ['#F0C75E', '#5aa9f0', '#4ade80', '#f47230', '#c084fc', '#f87171'];
const TOOLTIP = { background: '#101D31', border: '1px solid #2c4770', borderRadius: 10, fontSize: 12 };

interface Filters { segment: string[]; city: string[]; cardType: string[]; month: number }
const DEFAULT_FILTERS: Filters = { segment: [], city: [], cardType: [], month: 11 };

interface Kpi { id: string; measure: MeasureKey; segment: string | null; label: string }
const KPI_KEY = 'pbi-akademi-kpis-v1';

function applyFilters(rows: MonthlyRecord[], f: Filters, dim: Dimension) {
  return rows.filter((r) =>
    (!f.segment.length || f.segment.includes(r.segment)) &&
    (!f.city.length || f.city.includes(r.city)) &&
    (!f.cardType.length || f.cardType.includes(r.cardType)) &&
    // Every measure here is a month-end snapshot, so we show one month unless the axis itself is the month.
    (dim === 'month' || r.monthIndex === f.month));
}

function MultiChips({ label, values, selected, onChange }: { label: string; values: readonly string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-ink-400">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => {
          const on = selected.includes(v);
          return (
            <button key={v} aria-pressed={on} onClick={() => onChange(on ? selected.filter((x) => x !== v) : [...selected, v])}
              className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-gold-400 bg-gold-400 font-semibold text-navy-900' : 'border-white/10 text-ink-300 hover:border-gold-400/50'}`}>{v}</button>
          );
        })}
      </div>
    </div>
  );
}

function Select<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="text-xs font-medium text-ink-400">{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded-xl border border-white/10 bg-navy-900 px-3 py-2 text-sm focus:border-gold-400/60 focus:outline-none">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Lab() {
  const { logActivity } = useProgress();
  const logged = useRef(false);
  const [chart, setChart] = useState<ChartType>('bar');
  const [dim, setDim] = useState<Dimension>('segment');
  const [key, setKey] = useState<MeasureKey>('balance');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [kpis, setKpis] = useState<Kpi[]>(() => readJson<{ items: Kpi[] }>(KPI_KEY, { items: [] }).items);
  const [kpiMeasure, setKpiMeasure] = useState<MeasureKey>('nplRatio');
  const [kpiSegment, setKpiSegment] = useState<string>('all');

  useEffect(() => writeJson(KPI_KEY, { items: kpis }), [kpis]);

  const touch = () => { if (!logged.current) { logged.current = true; logActivity('lab', 'Görsel Laboratuvar'); } };

  const meta = MEASURES[key];
  const monthScoped = dim !== 'month';
  const rows = useMemo(() => applyFilters(BANK.records, filters, dim), [filters, dim]);
  const data = useMemo(() => groupBy(rows, dim, key), [rows, dim, key]);
  const total = useMemo(() => {
    const base = dim === 'month' ? rows.filter((r) => r.monthIndex === filters.month) : rows;
    return measure(base, key);
  }, [rows, dim, key, filters.month]);
  const fmt = (v: number, compact = true) => formatByKind(v, meta.format, compact);
  const pieInvalid = chart === 'pie' && (meta.format === 'pct' || dim === 'month');
  const empty = rows.length === 0;
  const activeFilterCount = filters.segment.length + filters.city.length + filters.cardType.length;

  function addKpi() {
    touch();
    const seg = kpiSegment === 'all' ? null : kpiSegment;
    setKpis((k) => [...k, { id: `${Date.now()}`, measure: kpiMeasure, segment: seg, label: `${MEASURES[kpiMeasure].label}${seg ? ` · ${seg}` : ''}` }].slice(-8));
  }

  const kpiValue = (k: Kpi) => {
    const last = BANK.records.filter((r) => r.monthIndex === 11 && (!k.segment || r.segment === k.segment));
    const prev = BANK.records.filter((r) => r.monthIndex === 10 && (!k.segment || r.segment === k.segment));
    return { now: measure(last, k.measure), prev: measure(prev, k.measure) };
  };

  const axis = { stroke: '#97a5bb', fontSize: 11, tickLine: false, axisLine: false } as const;

  function renderChart() {
    if (empty) return <EmptyState icon={Filter} title="Bu filtrelere uyan veri yok" action={<button className="btn-ghost" onClick={() => setFilters(DEFAULT_FILTERS)}>Filtreleri temizle</button>}>Seçtiğin segment, şehir ve kart tipi birlikte hiçbir müşteriye denk gelmiyor.</EmptyState>;
    if (pieInvalid) return (
      <EmptyState icon={Info} title="Pasta grafik burada yanıltıcı olur" action={<button className="btn-gold" onClick={() => setChart('bar')}>Sütun grafiğe geç</button>}>
        Pasta grafik yalnızca bir bütünün parçalarını gösterir. {meta.format === 'pct' ? 'Oranlar toplanıp bir bütün oluşturmaz.' : 'Aylar bir bütünün parçası değil, bir zaman sırasıdır.'} Power BI bu grafiği çizer ama yanlış okunur.
      </EmptyState>
    );
    if (chart === 'table') return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead><tr className="text-left text-xs text-ink-400"><th className="border-b border-white/10 py-2 pr-4">{DIMENSIONS[dim].label}</th><th className="border-b border-white/10 py-2 text-right">{meta.label}</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.name}><td className="border-b border-white/5 py-2 pr-4">{d.name}</td><td className="border-b border-white/5 py-2 text-right">{fmt(d.value, false)}</td></tr>)}</tbody>
        </table>
      </div>
    );
    const common = { data, margin: { top: 10, right: 12, left: 4, bottom: 0 } };
    const tooltip = <Tooltip contentStyle={TOOLTIP} cursor={{ fill: 'rgba(255,255,255,.04)', stroke: '#3d5c8a' }} formatter={(v: number) => [fmt(v, false), meta.label]} />;
    return (
      <ResponsiveContainer width="100%" height={340}>
        {chart === 'bar' ? (
          <BarChart {...common}>
            <CartesianGrid stroke="#21385a" vertical={false} /><XAxis dataKey="name" {...axis} interval={0} fontSize={dim === 'delayBucket' ? 10 : 11} /><YAxis {...axis} tickFormatter={(v) => fmt(v)} width={72} />{tooltip}
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={64}>{data.map((_, i) => <Cell key={i} fill={dim === 'month' ? PALETTE[0] : PALETTE[i % PALETTE.length]} />)}</Bar>
          </BarChart>
        ) : chart === 'line' ? (
          <LineChart {...common}>
            <CartesianGrid stroke="#21385a" vertical={false} /><XAxis dataKey="name" {...axis} /><YAxis {...axis} tickFormatter={(v) => fmt(v)} width={72} />{tooltip}
            <Line isAnimationActive={false} type="monotone" dataKey="value" stroke="#F0C75E" strokeWidth={2} dot={{ r: 3, fill: '#F0C75E' }} activeDot={{ r: 6 }} />
          </LineChart>
        ) : chart === 'area' ? (
          <AreaChart {...common}>
            <defs><linearGradient id="lab-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F0C75E" stopOpacity={0.35} /><stop offset="100%" stopColor="#F0C75E" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="#21385a" vertical={false} /><XAxis dataKey="name" {...axis} /><YAxis {...axis} tickFormatter={(v) => fmt(v)} width={72} />{tooltip}
            <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#F0C75E" strokeWidth={2} fill="url(#lab-area)" />
          </AreaChart>
        ) : (
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="82%" paddingAngle={2} stroke="#182A43" strokeWidth={2}
              label={({ percent }) => `%${(percent * 100).toFixed(0)}`} labelLine={false}>
              {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip contentStyle={TOOLTIP} formatter={(v: number, n) => [fmt(v, false), n]} />
            <Legend wrapperStyle={{ fontSize: 12, color: '#c3cddd' }} />
          </PieChart>
        )}
      </ResponsiveContainer>
    );
  }

  return (
    <div className="space-y-6" onClickCapture={touch}>
      <PageHeader eyebrow="Görsel laboratuvar" title="Grafiklerle oyna">
        Sentetik bir bankanın 600 müşterilik kredi kartı portföyü. Grafik türünü, ekseni, ölçüyü ve filtreleri değiştir; sonucu anında gör. Power BI’da yapacağın her seçimin burada bir karşılığı var.
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="card h-fit space-y-5 p-5">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-ink-400">Görsel türü</div>
            <div className="grid grid-cols-5 gap-1.5">
              {CHART_TYPES.map(({ key: k, label, icon: Icon }) => (
                <button key={k} onClick={() => setChart(k)} aria-pressed={chart === k} title={label}
                  className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[10px] transition ${chart === k ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-ink-400 hover:border-gold-400/50'}`}>
                  <Icon size={17} />{label}
                </button>
              ))}
            </div>
          </div>
          <Select id="lab-dim" label="X ekseni (kategori)" value={dim} onChange={setDim} options={(Object.keys(DIMENSIONS) as Dimension[]).map((d) => ({ value: d, label: DIMENSIONS[d].label }))} />
          <Select id="lab-measure" label="Değer (ölçü)" value={key} onChange={setKey} options={(Object.keys(MEASURES) as MeasureKey[]).map((m) => ({ value: m, label: MEASURES[m].label }))} />
          {monthScoped && (
            <Select id="lab-month" label="Dönem (bakiye bir ayın fotoğrafıdır)" value={String(filters.month)} onChange={(v) => setFilters({ ...filters, month: Number(v) })}
              options={MONTH_NAMES.map((m, i) => ({ value: String(i), label: `${m} 2025` }))} />
          )}
          <div className="space-y-3 border-t border-white/5 pt-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold"><Filter size={14} /> Filtreler</span>
              {activeFilterCount > 0 && <button className="text-xs text-gold-400 hover:underline" onClick={() => setFilters({ ...DEFAULT_FILTERS, month: filters.month })}>Temizle ({activeFilterCount})</button>}
            </div>
            <MultiChips label="Segment" values={SEGMENTS} selected={filters.segment} onChange={(v) => setFilters({ ...filters, segment: v })} />
            <MultiChips label="Şehir" values={CITIES} selected={filters.city} onChange={(v) => setFilters({ ...filters, city: v })} />
            <MultiChips label="Kart tipi" values={CARD_TYPES} selected={filters.cardType} onChange={(v) => setFilters({ ...filters, cardType: v })} />
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="card p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{meta.label} · {DIMENSIONS[dim].label} bazında</h2>
                <p className="text-xs text-ink-400">{monthScoped ? `${MONTH_NAMES[filters.month]} 2025 itibarıyla` : dim === 'month' ? 'Ocak–Aralık 2025' : 'Tüm yıl'}{activeFilterCount ? ` · ${activeFilterCount} filtre` : ''}</p>
              </div>
              <div className="text-right">
                <div className="text-xs text-ink-400">{dim === 'month' ? `${MONTH_NAMES[filters.month]} değeri` : 'Toplam'}</div>
                <div className="font-display text-2xl font-bold tabular-nums text-gold-400">{empty ? '—' : fmt(total, false)}</div>
              </div>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={`${chart}-${dim}-${key}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                {renderChart()}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="rounded-xl border border-white/5 bg-navy-950/60 p-4">
            <div className="mb-1 text-xs text-ink-400">Bu ölçünün Power BI’daki DAX karşılığı</div>
            <code className="block overflow-x-auto whitespace-nowrap font-mono text-sm text-gold-300">{meta.label} = {meta.dax}</code>
          </div>
        </div>
      </div>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-lg font-semibold">KPI kartı oluştur</h2>
          <p className="text-sm text-ink-400">Bir ölçü ve segment seç, kartını panona ekle. Kart Aralık değerini ve Kasım’a göre değişimi gösterir.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1"><Select id="kpi-measure" label="Ölçü" value={kpiMeasure} onChange={setKpiMeasure} options={(Object.keys(MEASURES) as MeasureKey[]).map((m) => ({ value: m, label: MEASURES[m].label }))} /></div>
          <div className="min-w-[160px] flex-1"><Select id="kpi-segment" label="Segment" value={kpiSegment} onChange={setKpiSegment} options={[{ value: 'all', label: 'Tüm segmentler' }, ...SEGMENTS.map((s) => ({ value: s, label: s }))]} /></div>
          <button className="btn-gold" onClick={addKpi}><Plus size={16} /> Kartı ekle</button>
        </div>
        {kpis.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-ink-400">Panon boş. Yukarıdan bir ölçü seçip “Kartı ekle”ye bas.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AnimatePresence>
              {kpis.map((k) => {
                const { now, prev } = kpiValue(k);
                const m = MEASURES[k.measure];
                const delta = m.format === 'pct' ? now - prev : prev ? (now - prev) / prev : 0;
                // For risk measures a rise is bad news.
                const risky = k.measure === 'nplBalance' || k.measure === 'nplRatio' || k.measure === 'utilization';
                const good = risky ? delta <= 0 : delta >= 0;
                return (
                  <motion.div key={k.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                    className="relative rounded-2xl border border-white/10 bg-navy-900 p-4">
                    <button onClick={() => setKpis(kpis.filter((x) => x.id !== k.id))} className="absolute right-2 top-2 rounded-md p-1 text-ink-500 hover:bg-white/5 hover:text-ink-100" aria-label={`${k.label} kartını kaldır`}><X size={14} /></button>
                    <div className="pr-6 text-xs text-ink-400">{k.label}</div>
                    <div className="mt-1 font-display text-2xl font-bold tabular-nums">{formatByKind(now, m.format, true)}</div>
                    <div className={`mt-1 text-xs font-medium tabular-nums ${good ? 'text-ok-400' : 'text-bad-400'}`}>
                      {delta >= 0 ? '▲' : '▼'} {m.format === 'pct' ? `${Math.abs(delta * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} puan` : `%${Math.abs(delta * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`} <span className="text-ink-500">Kasım’a göre</span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}
