import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Square, Trophy, Lock } from 'lucide-react';
import { useProgress } from '../hooks/useProgress';
import { getModule } from '../data/modules';
import { PageHeader } from '../components/PageHeader';
import { readJson, writeJson } from '../lib/storage';

const KEY = 'pbi-akademi-final-v1';

const REQUIREMENTS = [
  { id: 'r1', text: 'Kartlar, Müşteriler ve Tarih tablolarından bir yıldız şeması kur.', module: 'm3' },
  { id: 'r2', text: 'Power Query ile şehir adlarını ve boş limit değerlerini temizle.', module: 'm2' },
  { id: 'r3', text: 'Toplam Bakiye, Limit Kullanım Oranı ve NPL Oranı ölçülerini yaz.', module: 'm4' },
  { id: 'r4', text: 'Önceki aya göre NPL değişimini gösteren bir zaman ölçüsü ekle.', module: 'm4' },
  { id: 'r5', text: 'Üstte dört KPI kartı, altında aylık batık trendi olan bir sayfa tasarla.', module: 'm5' },
  { id: 'r6', text: 'Segment ve şehir dilimleyicileri ekle, çapraz filtrelemeyi test et.', module: 'm5' },
  { id: 'r7', text: 'Gecikme kovalarına göre risk dağılımını gösteren bir görsel ekle.', module: 'm6' },
  { id: 'r8', text: 'Raporu bir yöneticinin 30 saniyede okuyabileceği hale getir ve üç bulguyu yaz.', module: 'm6' },
];

export function FinalProject() {
  const { modulePct } = useProgress();
  const [checked, setChecked] = useState<Record<string, boolean>>(() => readJson(KEY, {}));
  useEffect(() => writeJson(KEY, checked), [checked]);
  const count = REQUIREMENTS.filter((r) => checked[r.id]).length;
  const readiness = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].reduce((s, m) => s + modulePct(m), 0) / 6;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Final projesi" title="Kredi kartı portföyü yönetici dashboard’u">
        Bütün modüllerde öğrendiklerini tek bir raporda birleştireceksin. Görev, sentetik bir bankanın kredi kartı portföyünü genel müdüre tek sayfada özetlemek.
      </PageHeader>

      <div className="card flex flex-wrap items-center gap-4 p-5">
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-400/10 text-gold-400">{readiness >= 1 ? <Trophy size={22} /> : <Lock size={20} />}</div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{readiness >= 1 ? 'Bütün modülleri bitirdin. Projeye hazırsın.' : 'Proje, altı modülün tamamı bittiğinde tam anlamıyla yapılabilir.'}</div>
          <div className="text-sm text-ink-400">Hazırlık durumun: %{Math.round(readiness * 100)}. Gereksinimleri şimdiden okuyup not alabilirsin.</div>
        </div>
        <Link to="/laboratuvar" className="btn-ghost">Veriyi laboratuvarda incele</Link>
      </div>

      <section className="card p-5 sm:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Proje gereksinimleri</h2>
          <span className="chip bg-navy-700 text-ink-300 tabular-nums">{count} / {REQUIREMENTS.length} tamamlandı</span>
        </div>
        <ul className="space-y-2">
          {REQUIREMENTS.map((r) => {
            const on = !!checked[r.id];
            const m = getModule(r.module)!;
            return (
              <li key={r.id}>
                <button onClick={() => setChecked({ ...checked, [r.id]: !on })} aria-pressed={on}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-white/5">
                  {on ? <CheckSquare size={20} className="mt-0.5 shrink-0 text-ok-400" /> : <Square size={20} className="mt-0.5 shrink-0 text-ink-500" />}
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${on ? 'text-ink-400 line-through' : 'text-ink-100'}`}>{r.text}</span>
                    <span className="text-xs text-ink-500">Gereken konu: Modül {m.order} · {m.title}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
