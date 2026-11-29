import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Hourglass } from 'lucide-react';
import { MODULES } from '../data/modules';
import { MODULE_QUIZZES } from '../data/quizzes';
import { useProgress } from '../hooks/useProgress';
import { PageHeader } from '../components/PageHeader';
import { Quiz } from '../components/Quiz';
import { EmptyState } from '../components/EmptyState';

export function Quizzes() {
  const [params] = useSearchParams();
  const firstWithQuiz = MODULES.find((m) => MODULE_QUIZZES[m.id])!.id;
  const [selected, setSelected] = useState(params.get('modul') ?? firstWithQuiz);
  const { state } = useProgress();
  const module = MODULES.find((m) => m.id === selected) ?? MODULES[0];
  const questions = MODULE_QUIZZES[module.id];

  return (
    <div>
      <PageHeader eyebrow="Bilgi testleri" title="Modül sınavları">
        Her modülün sonunda beş soruluk bir sınav var. Her cevaptan sonra doğrusunu ve nedenini görürsün. En iyi puanın kaydedilir.
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-2" role="list">
          {MODULES.map((m) => {
            const r = state.quizResults[`module:${m.id}`];
            const has = !!MODULE_QUIZZES[m.id];
            return (
              <button key={m.id} role="listitem" onClick={() => setSelected(m.id)}
                className={`card flex w-full items-center gap-3 p-3 text-left transition ${selected === m.id ? 'border-gold-400/50' : 'hover:border-white/15'}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${r ? 'bg-ok-500/10 text-ok-400' : has ? 'bg-gold-400/10 text-gold-400' : 'bg-navy-700 text-ink-500'}`}>
                  {r ? <CheckCircle2 size={17} /> : has ? <ClipboardCheck size={17} /> : <Hourglass size={15} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">Modül {m.order} · {m.title}</span>
                  <span className="block text-xs text-ink-500">{r ? `En iyi: %${Math.round((r.correct / r.total) * 100)} (${r.correct}/${r.total})` : has ? '5 soru · çözülmedi' : 'Yakında'}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="card min-w-0 p-5 sm:p-7">
          <h2 className="mb-5 text-xl font-semibold">Modül {module.order} · {module.title} sınavı</h2>
          {questions ? (
            <Quiz key={module.id} questions={questions} quizId={`module:${module.id}`} label={`Modül ${module.order} sınavı`} />
          ) : (
            <EmptyState icon={Hourglass} title="Bu sınav hazırlanıyor">Modülün dersleri eklendiğinde sınavı da burada açılacak.</EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}
