import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Database, Wand2, Boxes, BarChart3, CheckCircle2, RotateCcw, Clock, Zap } from 'lucide-react';
import type { LessonContent } from '../../types';
import { BankScenario, MiniTable, P, Stepper, Term, Tip } from '../kit';

const STAGES = [
  { key: 'kaynak', title: 'Veri kaynakları', tool: 'Excel, CSV, veritabanı', icon: Database, text: 'Ham veri buradan gelir.' },
  { key: 'query', title: 'Power Query', tool: 'Temizle, düzenle', icon: Wand2, text: 'Hatalar ve boşluklar düzeltilir.' },
  { key: 'model', title: 'Model + DAX', tool: 'İlişki ve hesap', icon: Boxes, text: 'Tablolar bağlanır, ölçüler yazılır.' },
  { key: 'rapor', title: 'Rapor', tool: 'Grafik ve filtre', icon: BarChart3, text: 'Karar verecek kişi sonucu görür.' },
] as const;

function Pipeline({ active }: { active: number }) {
  return (
    <div className="grid min-w-[640px] grid-cols-4 gap-6">
      {STAGES.map((s, i) => {
        const Icon = s.icon;
        const on = active < 0 || i === active;
        return (
          <div key={s.key} className="relative">
            <motion.div
              animate={{ opacity: on ? 1 : 0.35, scale: i === active ? 1.04 : 1 }}
              className={`flex h-full flex-col items-center gap-2 rounded-2xl border p-4 text-center ${i === active ? 'border-gold-400/70 bg-gold-400/10 shadow-glow' : 'border-white/10 bg-navy-800'}`}
            >
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-navy-700 text-gold-400"><Icon size={22} /></div>
              <div className="font-display font-semibold">{s.title}</div>
              <div className="text-xs text-ink-400">{s.tool}</div>
            </motion.div>
            {i < STAGES.length - 1 && (
              <div className="absolute -right-6 top-1/2 h-0.5 w-6 -translate-y-1/2 overflow-hidden bg-navy-600">
                <motion.div className="h-full w-2 rounded-full bg-gold-400" animate={{ x: [-8, 24] }} transition={{ repeat: Infinity, duration: 1.2, ease: 'linear', delay: i * 0.3 }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Card spend sample used in the step-by-step mechanism.
const RAW = [
  ['15.01.2025', 'istanbul ', '1.250,00', 'Market'],
  ['15.01.2025', 'Ankara', '', 'Akaryakıt'],
  ['16.01.2025', 'İSTANBUL', '3.400,00', 'Elektronik'],
  ['16.01.2025', 'İzmir', '980,00', 'Market'],
  ['17.01.2025', 'ankara', '2.150,00', 'Giyim'],
];
const CLEAN = [
  ['15.01.2025', 'İstanbul', 1250, 'Market'],
  ['16.01.2025', 'İstanbul', 3400, 'Elektronik'],
  ['16.01.2025', 'İzmir', 980, 'Market'],
  ['17.01.2025', 'Ankara', 2150, 'Giyim'],
];
const byCity = ['İstanbul', 'Ankara', 'İzmir'].map((c) => ({ name: c, value: CLEAN.filter((r) => r[1] === c).reduce((s, r) => s + (r[2] as number), 0) }));

function Mechanism() {
  const steps = [
    { title: 'Veri kaynağa bağlanır', body: <>Bir bankanın kart harcama dosyası. Şehir adları farklı yazılmış, bir satırda tutar boş. Excel’de bu hatalar fark edilmeden toplamı bozar.</> },
    { title: 'Power Query temizler', body: <>Şehir adları tek biçime getirilir (<Term>Büyük/Küçük harf</Term>, <Term>Kırp</Term>), tutarı boş satır çıkarılır, tutar metinden sayıya çevrilir. Bu adımlar kaydedilir, yarın gelen dosyaya da otomatik uygulanır.</> },
    { title: 'Model hesap yapar', body: <>Temiz tabloya bir ölçü yazılır: <code className="font-mono text-gold-300">Toplam Harcama = SUM(Harcamalar[Tutar])</code>. Ölçü her şehir, her ay, her filtre için kendini yeniden hesaplar.</> },
    { title: 'Rapor cevabı gösterir', body: <>Aynı ölçü bir sütun grafiğe konur. “En çok hangi şehirde harcama var?” sorusunun cevabı tek bakışta görünür: İstanbul.</> },
  ];
  return (
    <Stepper steps={steps}>
      {(step) => (
        <div className="space-y-5">
          <Pipeline active={step} />
          <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="min-h-[190px] rounded-xl border border-white/5 bg-navy-800 p-4">
            {step === 0 && <MiniTable head={['Tarih', 'Şehir', 'Tutar', 'Kategori']} rows={RAW} dirty={(r, c) => (c === 1 && [0, 2, 4].includes(r)) || (c === 2 && r === 1)} />}
            {step === 1 && <MiniTable head={['Tarih', 'Şehir', 'Tutar', 'Kategori']} rows={CLEAN.map((r) => [r[0], r[1], (r[2] as number).toLocaleString('tr-TR'), r[3]])} highlightCol={1} />}
            {step === 2 && (
              <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <MiniTable head={['Tarih', 'Şehir', 'Tutar', 'Kategori']} rows={CLEAN.map((r) => [r[0], r[1], (r[2] as number).toLocaleString('tr-TR'), r[3]])} highlightCol={2} />
                <div className="rounded-xl bg-navy-900 p-4 text-center">
                  <div className="text-xs text-ink-400">Toplam Harcama</div>
                  <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }} className="font-display text-3xl font-bold text-gold-400 tabular-nums">₺7.780</motion.div>
                  <div className="text-[11px] text-ink-500">1.250 + 3.400 + 980 + 2.150</div>
                </div>
              </div>
            )}
            {step === 3 && (
              <div className="h-48">
                <ResponsiveContainer>
                  <BarChart data={byCity} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#21385a" vertical={false} />
                    <XAxis dataKey="name" stroke="#97a5bb" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#97a5bb" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₺${(v / 1000).toLocaleString('tr-TR')}B`} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: '#101D31', border: '1px solid #2c4770', borderRadius: 10 }} formatter={(v: number) => [`₺${v.toLocaleString('tr-TR')}`, 'Toplam Harcama']} />
                    <Bar dataKey="value" fill="#F0C75E" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </Stepper>
  );
}

function OrderGame() {
  const shuffled = useMemo(() => [2, 0, 3, 1], []);
  const [picked, setPicked] = useState<number[]>([]);
  const done = picked.length === STAGES.length;
  const correct = done && picked.every((v, i) => v === i);

  return (
    <div className="space-y-4">
      <P>Kartlara, verinin Power BI içinde izlediği sırayla tıkla.</P>
      <div className="grid gap-3 sm:grid-cols-4">
        {shuffled.map((i) => {
          const s = STAGES[i];
          const pos = picked.indexOf(i);
          const Icon = s.icon;
          return (
            <button key={s.key} disabled={pos >= 0} onClick={() => setPicked([...picked, i])}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left text-sm transition ${pos >= 0 ? 'border-gold-400/40 bg-gold-400/5' : 'border-white/10 hover:border-gold-400/60 hover:bg-white/5'}`}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${pos >= 0 ? 'bg-gold-400 text-navy-900' : 'bg-navy-700 text-ink-400'}`}>{pos >= 0 ? pos + 1 : <Icon size={14} />}</span>
              {s.title}
            </button>
          );
        })}
      </div>
      {done && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm ${correct ? 'bg-ok-500/10 text-ok-400' : 'bg-bad-400/10 text-bad-400'}`}>
          <span className="flex items-center gap-2">
            {correct ? <><CheckCircle2 size={18} /> Doğru sıra: kaynak, temizlik, model, rapor.</> : <>Sıra tam doğru değil. Önce veri gelir, sonra temizlenir, sonra hesaplanır, en son gösterilir.</>}
          </span>
          <button className="btn-ghost" onClick={() => setPicked([])}><RotateCcw size={16} /> Tekrar dene</button>
        </motion.div>
      )}
    </div>
  );
}

export const powerBiNedir: LessonContent = {
  theory: () => (
    <div className="space-y-4">
      <P><b className="text-ink-100">Power BI</b>, Microsoft’un iş zekâsı aracıdır. Farklı yerlerdeki veriyi bir araya getirir, temizler, hesaplar ve sonucu tıklanabilir grafiklerle gösterir.</P>
      <P>Excel’de yüzlerce satıra bakıp “hangi şubede kredi kartı harcaması düştü?” sorusunu cevaplamak saatler alır. Power BI aynı soruyu tek bakışta cevaplayan bir rapor hazırlamanı sağlar. Rapor bir kez kurulur, veri her gün kendiliğinden yenilenir.</P>
      <Tip>Power BI bir hesap tablosu değildir. Veriyi değiştirmek için değil, veriden anlam çıkarmak için kullanılır.</Tip>
    </div>
  ),
  visual: () => (
    <div className="space-y-3 overflow-x-auto">
      <Pipeline active={-1} />
      <div className="grid min-w-[640px] grid-cols-4 gap-6 text-center text-xs text-ink-400">
        {STAGES.map((s) => <p key={s.key}>{s.text}</p>)}
      </div>
    </div>
  ),
  mechanism: Mechanism,
  example: () => (
    <BankScenario title="Şube performans raporu">
      <p>Bölge müdürü her sabah 12 şubenin kart satış rakamlarını görmek istiyor. Analist bugüne kadar her sabah 5 ayrı Excel dosyasını kopyalayıp birleştiriyor, formülleri kontrol ediyor ve e-postayla gönderiyordu.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-navy-900/70 p-4">
          <div className="mb-2 flex items-center gap-2 font-semibold text-bad-400"><Clock size={16} /> Önce: Excel</div>
          <ul className="list-disc space-y-1 pl-5"><li>Her gün 45 dakika elle iş</li><li>Kopyala-yapıştır hatası riski</li><li>Müdür dünün sabit tablosunu görüyor</li></ul>
        </div>
        <div className="rounded-xl bg-navy-900/70 p-4">
          <div className="mb-2 flex items-center gap-2 font-semibold text-ok-400"><Zap size={16} /> Sonra: Power BI</div>
          <ul className="list-disc space-y-1 pl-5"><li>Rapor her sabah 07:00’de kendiliğinden yenileniyor</li><li>Temizlik adımları kayıtlı, her gün aynı</li><li>Müdür şubeye tıklayıp ayrıntıya iniyor</li></ul>
        </div>
      </div>
    </BankScenario>
  ),
  practice: OrderGame,
  quiz: [
    { id: 'l1q1', question: 'Veriyi temizleme adımı Power BI’da hangi araçla yapılır?', options: ['Power Query', 'Rapor tuvali', 'Dilimleyici'], answer: 0, explanation: 'Power Query içe aktarma ve temizlik aracıdır.' },
    { id: 'l1q2', question: 'Temizlik adımları kaydedilince yarın gelen yeni dosyaya ne olur?', options: ['Elle yeniden temizlemek gerekir', 'Aynı adımlar otomatik uygulanır', 'Dosya açılmaz'], answer: 1, explanation: 'Power Query adımları bir tarif gibi saklar ve her yenilemede tekrar çalıştırır.' },
    { id: 'l1q3', question: '“Toplam Harcama = SUM(Harcamalar[Tutar])” satırı nedir?', options: ['Bir grafik', 'Bir DAX ölçüsü', 'Bir veri kaynağı'], answer: 1, explanation: 'Bu bir DAX ölçüsüdür. Model aşamasında yazılır ve her filtrede yeniden hesaplanır.' },
  ],
};
