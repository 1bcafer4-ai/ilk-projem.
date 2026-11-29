import { useState } from 'react';
import { motion } from 'framer-motion';
import { Monitor, Cloud, Smartphone, Users, UserRound, Upload, RefreshCw, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import type { LessonContent } from '../../types';
import { BankScenario, P, Stepper, Term, Tip } from '../kit';

type Place = 'desktop' | 'service';

const LIFECYCLE: { title: string; place: Place; body: string }[] = [
  { title: 'Veriye bağlan', place: 'desktop', body: 'Desktop’ta Veri al ile Excel, CSV ya da veritabanına bağlanırsın.' },
  { title: 'Temizle ve modelle', place: 'desktop', body: 'Power Query ile temizler, tabloları ilişkilendirir, DAX ölçülerini yazarsın.' },
  { title: 'Raporu tasarla', place: 'desktop', body: 'Görselleri tuvale yerleştirir, filtreleri ve renkleri ayarlarsın. Sonuç bir .pbix dosyasıdır.' },
  { title: 'Yayımla', place: 'service', body: 'Giriş sekmesindeki Yayımla butonu raporu bulutta bir çalışma alanına gönderir.' },
  { title: 'Zamanla ve yenile', place: 'service', body: 'Service’te veri kümesi için zamanlanmış yenileme kurulur. Örneğin her gün 07:00.' },
  { title: 'Paylaş ve izle', place: 'service', body: 'Yöneticiler raporu tarayıcıdan ya da Power BI Mobile ile telefondan açar.' },
];

function Diagram({ step }: { step: number }) {
  const place = step < 0 ? null : LIFECYCLE[step].place;
  const published = step >= 3 || step < 0;
  const box = (on: boolean) => `flex flex-col items-center gap-2 rounded-2xl border p-5 text-center transition-all ${on ? 'border-gold-400/70 bg-gold-400/10 shadow-glow' : 'border-white/10 bg-navy-800'}`;
  return (
    <div className="grid min-w-[640px] grid-cols-[1fr_120px_1fr_150px] items-center gap-2">
      <div className={box(place === 'desktop' || place === null)}>
        <Monitor size={34} className="text-gold-400" />
        <div className="font-display text-lg font-semibold">Power BI Desktop</div>
        <div className="text-xs text-ink-400">Windows programı · ücretsiz</div>
        <div className="mt-1 chip bg-navy-700 text-ink-300">Hazırla</div>
      </div>
      <div className="relative flex flex-col items-center gap-1 text-xs text-ink-400">
        <Upload size={18} className={published ? 'text-gold-400' : ''} />
        <span>Yayımla</span>
        <div className="relative h-0.5 w-full overflow-hidden bg-navy-600">
          {published && <motion.div className="absolute h-full w-6 rounded-full bg-gold-400" animate={{ x: [-24, 120] }} transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }} />}
        </div>
        <span className="font-mono text-[10px]">.pbix</span>
      </div>
      <div className={box(place === 'service' || place === null)}>
        <Cloud size={34} className="text-gold-400" />
        <div className="font-display text-lg font-semibold">Power BI Service</div>
        <div className="text-xs text-ink-400">app.powerbi.com · tarayıcıda</div>
        <div className="mt-1 flex gap-1.5">
          <span className="chip bg-navy-700 text-ink-300">Paylaş</span>
          <span className="chip bg-navy-700 text-ink-300"><RefreshCw size={11} /> Yenile</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {[{ i: UserRound, t: 'Genel müdür' }, { i: Users, t: 'Risk ekibi' }, { i: Smartphone, t: 'Mobil' }].map(({ i: Icon, t }, k) => (
          <motion.div key={t} animate={{ opacity: step >= 5 || step < 0 ? 1 : 0.3, x: step >= 5 ? 0 : -6 }} transition={{ delay: k * 0.12 }}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-800 px-3 py-2 text-xs"><Icon size={14} className="text-sky-400" /> {t}</motion.div>
        ))}
      </div>
    </div>
  );
}

const TASKS: { text: string; place: Place }[] = [
  { text: 'CSV dosyasını içe aktarmak', place: 'desktop' },
  { text: 'Raporu her sabah otomatik yenilemek', place: 'service' },
  { text: 'DAX ölçüsü yazmak', place: 'desktop' },
  { text: 'Raporu genel müdürle paylaşmak', place: 'service' },
  { text: 'Tablolar arasında ilişki kurmak', place: 'desktop' },
  { text: 'Raporu telefondan izlemek', place: 'service' },
];

function SortGame() {
  const [answers, setAnswers] = useState<Record<number, Place>>({});
  const doneCount = Object.keys(answers).length;
  const score = TASKS.filter((t, i) => answers[i] === t.place).length;
  return (
    <div className="space-y-4">
      <P>Her işin nerede yapıldığını seç: <b className="text-ink-100">Desktop</b> mı, <b className="text-ink-100">Service</b> mi?</P>
      <div className="grid gap-2">
        {TASKS.map((t, i) => {
          const a = answers[i];
          const ok = a === t.place;
          return (
            <div key={t.text} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy-900/50 px-4 py-3">
              <span className="flex items-center gap-2 text-sm">
                {a && (ok ? <CheckCircle2 size={16} className="text-ok-400" /> : <XCircle size={16} className="text-bad-400" />)}
                {t.text}
              </span>
              <div className="flex gap-2">
                {(['desktop', 'service'] as Place[]).map((p) => (
                  <button key={p} disabled={!!a} onClick={() => setAnswers({ ...answers, [i]: p })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      a === p ? (ok ? 'border-ok-400 bg-ok-500/10 text-ok-400' : 'border-bad-400 bg-bad-400/10 text-bad-400')
                        : a && t.place === p ? 'border-ok-400/50 text-ok-400' : 'border-white/10 text-ink-300 hover:border-gold-400/60 disabled:opacity-40'
                    }`}>
                    {p === 'desktop' ? 'Desktop' : 'Service'}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {doneCount === TASKS.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-900/70 p-4 text-sm">
          <span><b className={score === TASKS.length ? 'text-ok-400' : 'text-gold-400'}>{score} / {TASKS.length}</b> doğru. Kural: hazırlık Desktop’ta, paylaşım ve yenileme Service’te.</span>
          <button className="btn-ghost" onClick={() => setAnswers({})}><RotateCcw size={16} /> Tekrar dene</button>
        </div>
      )}
    </div>
  );
}

export const desktopService: LessonContent = {
  theory: () => (
    <div className="space-y-4">
      <P>Power BI tek bir program değil, birlikte çalışan parçalardan oluşur. En önemli iki parçası:</P>
      <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-navy-900/60 p-4"><div className="mb-1 flex items-center gap-2 font-semibold"><Monitor size={16} className="text-gold-400" /> Desktop</div><p className="text-sm text-ink-300">Bilgisayarına kurduğun ücretsiz program. Raporu burada <b>hazırlarsın</b>.</p></div>
        <div className="rounded-xl bg-navy-900/60 p-4"><div className="mb-1 flex items-center gap-2 font-semibold"><Cloud size={16} className="text-gold-400" /> Service</div><p className="text-sm text-ink-300">Tarayıcıda açılan bulut hizmeti. Raporu burada <b>paylaşır ve yenilersin</b>.</p></div>
      </div>
      <Tip>Bir benzetme: Desktop mutfak, Service restoranın salonu. Yemek mutfakta hazırlanır, misafire salonda sunulur.</Tip>
    </div>
  ),
  visual: () => <div className="overflow-x-auto"><Diagram step={-1} /></div>,
  mechanism: () => (
    <Stepper steps={LIFECYCLE.map((s) => ({ title: s.title, body: <><span className={`chip mr-2 ${s.place === 'desktop' ? 'bg-gold-400/10 text-gold-400' : 'bg-sky-400/10 text-sky-400'}`}>{s.place === 'desktop' ? 'Desktop' : 'Service'}</span>{s.body}</> }))}>
      {(step) => <Diagram step={step} />}
    </Stepper>
  ),
  example: () => (
    <BankScenario title="Aylık NPL raporu">
      <p><b className="text-ink-100">Desktop’ta:</b> Risk analisti kart bakiyeleri ve gecikme günlerini içeren tabloya bağlanır. <Term>NPL Oranı</Term> ölçüsünü yazar ve segment bazında bir rapor tasarlar.</p>
      <p><b className="text-ink-100">Service’te:</b> Raporu “Risk Yönetimi” çalışma alanına yayımlar. Her gün 07:00 için yenileme kurar, raporu genel müdür ve kredi komitesiyle paylaşır.</p>
      <p>Genel müdür sabah toplantısına girerken telefonundan güncel NPL oranına bakar. Analistin her sabah yeniden bir şey göndermesine gerek kalmaz.</p>
    </BankScenario>
  ),
  practice: SortGame,
  quiz: [
    { id: 'l2q1', question: 'Raporun tasarlandığı yer neresidir?', options: ['Power BI Service', 'Power BI Desktop', 'Power BI Mobile'], answer: 1, explanation: 'Görseller, model ve ölçüler Desktop’ta hazırlanır.' },
    { id: 'l2q2', question: 'Zamanlanmış yenileme nerede kurulur?', options: ['Power BI Service', 'Power BI Desktop', 'Excel'], answer: 0, explanation: 'Yenileme bulutta, Service’teki veri kümesi ayarlarından kurulur.' },
    { id: 'l2q3', question: 'Desktop’tan Service’e geçmek için hangi buton kullanılır?', options: ['Veri al', 'Yayımla', 'Yenile'], answer: 1, explanation: 'Giriş sekmesindeki Yayımla, raporu bir çalışma alanına gönderir.' },
  ],
};
