import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, RotateCcw, Target } from 'lucide-react';
import type { LessonContent } from '../../types';
import { BankScenario, P, Stepper, Term, Tip } from '../kit';
import { BANK, CITIES, LAST_MONTH_INDEX } from '../../data/bankData';
import { formatTl } from '../../lib/format';

type RegionId = 'serit' | 'gorunum' | 'tuval' | 'filtre' | 'gorsel' | 'veri' | 'sayfa';

export const REGIONS: { id: RegionId; name: string; x: number; y: number; w: number; h: number; text: string }[] = [
  { id: 'serit', name: 'Şerit', x: 0, y: 0, w: 900, h: 70, text: 'Sekmeler ve komutlar: Veri al, Yeni ölçü, Yayımla gibi.' },
  { id: 'gorunum', name: 'Görünümler', x: 0, y: 70, w: 44, h: 410, text: 'Rapor, Tablo ve Model görünümleri arasında geçiş yapar.' },
  { id: 'tuval', name: 'Rapor tuvali', x: 52, y: 78, w: 524, h: 394, text: 'Görselleri yerleştirdiğin sayfa. Raporu okuyan kişi bunu görür.' },
  { id: 'filtre', name: 'Filtreler', x: 584, y: 70, w: 40, h: 410, text: 'Görselin, sayfanın ya da tüm raporun verisini daraltır.' },
  { id: 'gorsel', name: 'Görselleştirmeler', x: 626, y: 70, w: 134, h: 410, text: 'Grafik türünü seçer, hangi alanın hangi eksene gideceğini belirlersin.' },
  { id: 'veri', name: 'Veri', x: 762, y: 70, w: 138, h: 410, text: 'Modeldeki tablolar ve sütunlar. Buradan sürükleyip bırakırsın.' },
  { id: 'sayfa', name: 'Sayfa sekmeleri', x: 0, y: 480, w: 900, h: 40, text: 'Bir raporda birden çok sayfa olabilir. + ile yeni sayfa eklenir.' },
];

const FIELDS = [
  { name: 'Bakiye', sigma: true }, { name: 'Kart tipi' }, { name: 'Limit', sigma: true }, { name: 'Segment' }, { name: 'Şehir' }, { name: 'Tarih' },
];

const CITY_BALANCE = CITIES.map((c) => BANK.records.filter((r) => r.monthIndex === LAST_MONTH_INDEX && r.city === c).reduce((s, r) => s + r.balance, 0));

interface MockProps {
  highlight?: RegionId | null;
  onRegion?: (id: RegionId) => void;
  /** 0 = empty canvas … 4 = finished chart. Used by the "how a visual is built" animation. */
  build?: number;
  badges?: boolean;
}

export function InterfaceMock({ highlight, onRegion, build = 0, badges = false }: MockProps) {
  const max = Math.max(...CITY_BALANCE);
  const fieldY = (name: string) => 128 + FIELDS.findIndex((f) => f.name === name) * 24;
  return (
    <svg viewBox="0 0 900 520" className="w-full min-w-[640px]" role="img" aria-label="Power BI Desktop ekranının çizimi">
      <rect width="900" height="520" rx="14" fill="#0b1524" />
      {/* Ribbon */}
      <rect width="900" height="70" rx="14" fill="#182A43" />
      <rect y="40" width="900" height="30" fill="#182A43" />
      {['Dosya', 'Giriş', 'Ekle', 'Modelleme', 'Görünüm', 'Yardım'].map((t, i) => (
        <text key={t} x={20 + i * 78} y={24} fontSize="12" fill={t === 'Giriş' ? '#F0C75E' : '#97a5bb'} fontWeight={t === 'Giriş' ? 700 : 400}>{t}</text>
      ))}
      {['Veri al', 'Görsel', 'Metin kutusu', 'Yeni ölçü', 'Yenile', 'Yayımla'].map((t, i) => (
        <g key={t}><rect x={16 + i * 96} y={36} width={88} height={24} rx={5} fill="#21385a" /><text x={60 + i * 96} y={52} fontSize="11" fill="#c3cddd" textAnchor="middle">{t}</text></g>
      ))}
      {/* Views rail */}
      <rect x="0" y="70" width="44" height="410" fill="#101D31" />
      {[0, 1, 2].map((i) => <rect key={i} x="12" y={90 + i * 34} width="20" height="20" rx="4" fill={i === 0 ? '#F0C75E' : '#2c4770'} />)}
      {/* Canvas */}
      <rect x="52" y="78" width="524" height="394" rx="8" fill="#f4f6fa" />
      {build === 0 && <text x="314" y="280" fontSize="13" fill="#6f7f98" textAnchor="middle">Görsel eklemek için bir tür seç ve alanları sürükle</text>}
      {build >= 1 && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <rect x="90" y="110" width="450" height="320" rx="6" fill="#fff" stroke={build < 4 ? '#F0C75E' : '#dfe5ee'} strokeDasharray={build < 4 ? '6 4' : undefined} strokeWidth={2} />
          <text x="108" y="138" fontSize="13" fontWeight="600" fill="#101D31">{build >= 3 ? 'Şehre göre Bakiye' : build >= 2 ? 'Şehir' : 'Kümelenmiş sütun grafik'}</text>
          {build >= 2 && CITIES.map((c, i) => <text key={c} x={135 + i * 72} y={414} fontSize="11" fill="#6f7f98" textAnchor="middle">{c}</text>)}
          {build >= 3 && CITY_BALANCE.map((v, i) => {
            const h = (v / max) * 230;
            return <motion.rect key={i} x={113 + i * 72} width={44} rx={4} fill="#257de0" initial={{ y: 398, height: 0 }} animate={{ y: 398 - h, height: h }} transition={{ duration: 0.7, delay: i * 0.08 }} />;
          })}
          {build >= 4 && <text x="522" y="138" fontSize="11" fill="#6f7f98" textAnchor="end">{formatTl(Math.max(...CITY_BALANCE), true)} en yüksek</text>}
        </motion.g>
      )}
      {/* Filters pane (collapsed) */}
      <rect x="584" y="70" width="40" height="410" fill="#101D31" />
      <text x="604" y="250" fontSize="12" fill="#97a5bb" transform="rotate(90 604 250)" textAnchor="middle">Filtreler</text>
      {/* Visualizations pane */}
      <rect x="626" y="70" width="134" height="410" fill="#132339" />
      <text x="638" y="94" fontSize="12" fontWeight="600" fill="#f4f6fa">Görselleştirmeler</text>
      {Array.from({ length: 20 }).map((_, i) => (
        <rect key={i} x={638 + (i % 5) * 23} y={108 + Math.floor(i / 5) * 23} width="18" height="18" rx="3" fill={i === 1 && build >= 1 ? '#F0C75E' : '#2c4770'} />
      ))}
      <text x="638" y="222" fontSize="11" fill="#97a5bb">X ekseni</text>
      <rect x="638" y="228" width="110" height="26" rx="5" fill="#0b1524" stroke={build === 2 ? '#F0C75E' : '#2c4770'} strokeDasharray="4 3" />
      {build >= 2 && <text x="648" y="245" fontSize="11" fill="#f4f6fa">Şehir</text>}
      <text x="638" y="276" fontSize="11" fill="#97a5bb">Y ekseni</text>
      <rect x="638" y="282" width="110" height="26" rx="5" fill="#0b1524" stroke={build === 3 ? '#F0C75E' : '#2c4770'} strokeDasharray="4 3" />
      {build >= 3 && <text x="648" y="299" fontSize="11" fill="#f4f6fa">Bakiye toplamı</text>}
      {/* Data pane */}
      <rect x="762" y="70" width="138" height="410" fill="#132339" />
      <text x="774" y="94" fontSize="12" fontWeight="600" fill="#f4f6fa">Veri</text>
      <text x="774" y="114" fontSize="11" fill="#c3cddd">▾ Kartlar</text>
      {FIELDS.map((f, i) => (
        <g key={f.name}>
          <rect x="784" y={118 + i * 24} width="10" height="10" rx="2" fill="none" stroke="#6f7f98" />
          <text x="800" y={127 + i * 24} fontSize="11" fill="#c3cddd">{f.sigma ? 'Σ ' : ''}{f.name}</text>
        </g>
      ))}
      {/* Moving field chips */}
      {build === 2 && (
        <motion.g initial={{ x: 790, y: fieldY('Şehir') - 12 }} animate={{ x: 642, y: 230 }} transition={{ duration: 1, ease: 'easeInOut' }}>
          <rect width="70" height="22" rx="11" fill="#F0C75E" /><text x="35" y="15" fontSize="11" fontWeight="700" fill="#101D31" textAnchor="middle">Şehir</text>
        </motion.g>
      )}
      {build === 3 && (
        <motion.g initial={{ x: 790, y: fieldY('Bakiye') - 12 }} animate={{ x: 642, y: 284 }} transition={{ duration: 1, ease: 'easeInOut' }}>
          <rect width="70" height="22" rx="11" fill="#F0C75E" /><text x="35" y="15" fontSize="11" fontWeight="700" fill="#101D31" textAnchor="middle">Bakiye</text>
        </motion.g>
      )}
      {/* Pages */}
      <rect x="0" y="480" width="900" height="40" rx="14" fill="#182A43" />
      <rect x="0" y="480" width="900" height="20" fill="#182A43" />
      <rect x="52" y="487" width="78" height="24" rx="5" fill="#21385a" /><text x="91" y="503" fontSize="11" fill="#f4f6fa" textAnchor="middle">Sayfa 1</text>
      <text x="146" y="504" fontSize="15" fill="#97a5bb">+</text>

      {/* Region overlays: highlight + click targets */}
      {REGIONS.map((r, i) => (
        <g key={r.id}>
          {highlight === r.id && (
            <motion.rect layoutId="hl" x={r.x + 2} y={r.y + 2} width={r.w - 4} height={r.h - 4} rx="8" fill="rgba(240,199,94,.12)" stroke="#F0C75E" strokeWidth="3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
          )}
          {onRegion && (
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="transparent" className="cursor-pointer" tabIndex={0} role="button" aria-label={r.name}
              onClick={() => onRegion(r.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRegion(r.id); } }} />
          )}
          {badges && (
            <g pointerEvents="none">
              <circle cx={r.id === 'tuval' ? 314 : r.id === 'serit' ? 600 : r.id === 'sayfa' ? 190 : r.x + r.w / 2} cy={r.id === 'serit' ? 24 : r.id === 'sayfa' ? 500 : r.id === 'tuval' ? 240 : 460} r="12" fill={highlight === r.id ? '#F0C75E' : '#21385a'} stroke="#F0C75E" />
              <text x={r.id === 'tuval' ? 314 : r.id === 'serit' ? 600 : r.id === 'sayfa' ? 190 : r.x + r.w / 2} y={(r.id === 'serit' ? 24 : r.id === 'sayfa' ? 500 : r.id === 'tuval' ? 240 : 460) + 4} fontSize="12" fontWeight="700" textAnchor="middle" fill={highlight === r.id ? '#101D31' : '#F0C75E'}>{i + 1}</text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

function ExploreVisual() {
  const [active, setActive] = useState<RegionId>('tuval');
  const region = REGIONS.find((r) => r.id === active)!;
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl"><InterfaceMock highlight={active} onRegion={setActive} badges /></div>
      <div className="flex flex-wrap gap-2">
        {REGIONS.map((r, i) => (
          <button key={r.id} onClick={() => setActive(r.id)} className={`chip border transition ${active === r.id ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-ink-300 hover:border-gold-400/50'}`}>{i + 1}. {r.name}</button>
        ))}
      </div>
      <motion.p key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-ink-300"><b className="text-ink-100">{region.name}:</b> {region.text}</motion.p>
    </div>
  );
}

function FindGame() {
  const order = useMemo(() => ['filtre', 'veri', 'serit', 'gorsel', 'sayfa', 'tuval', 'gorunum'] as RegionId[], []);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState<RegionId | null>(null);
  const target = REGIONS.find((r) => r.id === order[i]);
  const finished = i >= order.length;

  function click(id: RegionId) {
    if (finished) return;
    if (id === order[i]) { setScore(score + (miss ? 0 : 1)); setMiss(null); setI(i + 1); }
    else setMiss(id);
  }
  return (
    <div className="space-y-4">
      {finished ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ok-500/10 p-4 text-sm text-ok-400">
          <span className="flex items-center gap-2"><CheckCircle2 size={18} /> {score} / {order.length} bölgeyi ilk denemede buldun.</span>
          <button className="btn-ghost" onClick={() => { setI(0); setScore(0); setMiss(null); }}><RotateCcw size={16} /> Tekrar oyna</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-900/70 p-4 text-sm">
          <span className="flex items-center gap-2"><Target size={18} className="text-gold-400" /> Ekranda şunu bul ve tıkla: <b className="text-gold-400">{target?.name}</b></span>
          <span className="text-ink-400 tabular-nums">{i + 1} / {order.length}</span>
        </div>
      )}
      {miss && <p className="text-sm text-bad-400">Bu {REGIONS.find((r) => r.id === miss)?.name}. Tekrar dene.</p>}
      <div className="overflow-x-auto rounded-2xl"><InterfaceMock onRegion={click} highlight={miss} /></div>
    </div>
  );
}

export const arayuz: LessonContent = {
  theory: () => (
    <div className="space-y-4">
      <P>Power BI Desktop’u ilk açtığında ekran kalabalık görünebilir. Ama sürekli kullanacağın yalnızca yedi bölge var. Bunları tanırsan her derste neyin nerede olduğunu bilirsin.</P>
      <P>En çok kullanacağın üçlü şu: sağdaki <Term>Veri</Term> bölmesinden bir sütun alırsın, <Term>Görselleştirmeler</Term> bölmesinde bir kutuya bırakırsın, sonuç ortadaki <Term>Rapor tuvali</Term>’nde grafik olarak çıkar.</P>
      <Tip>Menü adları Power BI’ın sürümüne göre biraz değişebilir. Eski sürümlerde Veri bölmesinin adı “Alanlar”dır.</Tip>
    </div>
  ),
  visual: ExploreVisual,
  mechanism: () => (
    <Stepper steps={[
      { title: 'Boş tuval', body: 'Rapor sayfası boş. Görsel eklemek için önce bir tür seçeceğiz.' },
      { title: 'Görsel türünü seç', body: <>Görselleştirmeler bölmesinde <Term>Kümelenmiş sütun grafik</Term> simgesine tıklanır. Tuvalde boş bir çerçeve oluşur.</> },
      { title: 'Kategoriyi X eksenine sürükle', body: <>Veri bölmesinden <b>Şehir</b> alanı <Term>X ekseni</Term> kutusuna bırakılır. Grafikte şehir adları belirir.</> },
      { title: 'Sayıyı Y eksenine sürükle', body: <><b>Σ Bakiye</b> alanı <Term>Y ekseni</Term>’ne bırakılır. Σ işareti, alanın toplanabilir bir sayı olduğunu söyler. Power BI bakiyeleri şehre göre toplar.</> },
      { title: 'Grafik hazır', body: 'Dört tıklamada ilk görsel çıktı. Aralık 2025 itibarıyla en yüksek bakiye İstanbul’da.' },
    ]}>
      {(step) => <InterfaceMock build={step} highlight={(['tuval', 'gorsel', 'veri', 'veri', 'tuval'] as RegionId[])[step]} />}
    </Stepper>
  ),
  example: () => (
    <BankScenario title="Şube bazlı kart bakiyesi">
      <p>Pazarlama müdürü “Hangi şehirde kart bakiyemiz en yüksek?” diye soruyor. Yapılacaklar:</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li><b className="text-ink-100">Veri</b> bölmesinde <i>Kartlar</i> tablosunu bul.</li>
        <li><b className="text-ink-100">Görselleştirmeler</b>’den sütun grafiği seç, Şehir ve Bakiye alanlarını sürükle.</li>
        <li><b className="text-ink-100">Filtreler</b> bölmesinde Tarih’i Aralık 2025 ile sınırla.</li>
        <li>Sonucu <b className="text-ink-100">Rapor tuvali</b>’nde göster ve <b className="text-ink-100">Sayfa sekmeleri</b>’nden sayfanın adını “Şehirler” yap.</li>
      </ol>
    </BankScenario>
  ),
  practice: FindGame,
  quiz: [
    { id: 'l3q1', question: 'Grafik türünü seçtiğin bölme hangisidir?', options: ['Veri', 'Görselleştirmeler', 'Filtreler'], answer: 1, explanation: 'Grafik türleri ve eksen kutuları Görselleştirmeler bölmesindedir.' },
    { id: 'l3q2', question: 'Bir alanın yanındaki Σ işareti ne anlama gelir?', options: ['Alan metindir', 'Alan toplanabilir bir sayıdır', 'Alan gizlidir'], answer: 1, explanation: 'Σ, sayısal ve varsayılan olarak toplanan alanları gösterir.' },
    { id: 'l3q3', question: 'Ham veriyi satır satır görmek için hangi görünüme geçersin?', options: ['Rapor görünümü', 'Tablo görünümü', 'Model görünümü'], answer: 1, explanation: 'Tablo görünümü yüklenen verinin satırlarını gösterir.' },
  ],
};
