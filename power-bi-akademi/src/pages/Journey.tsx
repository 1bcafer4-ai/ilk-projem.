import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, ChevronRight, Clock, Hourglass, PlayCircle } from 'lucide-react';
import { MODULES } from '../data/modules';
import { MODULE_QUIZZES } from '../data/quizzes';
import { hasContent } from '../lessons/registry';
import { useProgress } from '../hooks/useProgress';
import { PageHeader } from '../components/PageHeader';
import { ProgressRing } from '../components/ProgressRing';
import { LevelBadge } from '../components/LevelBadge';
import type { LessonMeta } from '../types';

export function LessonRow({ lesson, index }: { lesson: LessonMeta; index: number }) {
  const { isCompleted, state } = useProgress();
  const ready = hasContent(lesson.id);
  const done = isCompleted(lesson.id);
  const current = state.lastLessonId === lesson.id && !done;
  const status = done ? 'Tamamlandı' : ready ? (current ? 'Devam ediyor' : 'Hazır') : 'Yakında';
  const inner = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${done ? 'bg-ok-500/15 text-ok-400' : ready ? 'bg-gold-400/15 text-gold-400' : 'bg-navy-700 text-ink-500'}`}>
        {done ? <CheckCircle2 size={18} /> : ready ? (current ? <PlayCircle size={18} /> : index + 1) : <Hourglass size={15} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-medium ${ready ? 'text-ink-100' : 'text-ink-400'}`}>{lesson.title}</span>
        <span className="block truncate text-xs text-ink-500">{lesson.summary}</span>
      </span>
      <span className="hidden items-center gap-1 text-xs text-ink-500 sm:flex"><Clock size={12} /> {lesson.minutes} dk</span>
      <span className={`chip ${done ? 'bg-ok-500/10 text-ok-400' : ready ? 'bg-gold-400/10 text-gold-400' : 'bg-navy-700 text-ink-500'}`}>{status}</span>
      {ready && <ChevronRight size={16} className="text-ink-500" />}
    </>
  );
  return ready ? (
    <Link to={`/ders/${lesson.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-white/5">{inner}</Link>
  ) : (
    <div className="flex items-center gap-3 rounded-xl px-3 py-3" aria-disabled>{inner}</div>
  );
}

export function Journey() {
  const { modulePct, state } = useProgress();
  const [params] = useSearchParams();
  const focus = params.get('modul');

  useEffect(() => {
    if (focus) document.getElementById(focus)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focus]);

  return (
    <div>
      <PageHeader eyebrow="Öğrenme yolculuğu" title="Başlangıçtan ileri seviyeye">
        Altı modül, otuz dört ders. Modüller birbirinin üstüne kurulur: önce arayüzü, sonra veriyi, sonra hesapları öğrenip en sonunda gerçek bir bankacılık dashboard’u yapacaksın.
      </PageHeader>
      <ol className="relative space-y-6 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-0.5 before:bg-navy-700 sm:before:left-[35px]">
        {MODULES.map((m, i) => {
          const pct = modulePct(m.id);
          const quiz = state.quizResults[`module:${m.id}`];
          return (
            <motion.li key={m.id} id={m.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="relative flex scroll-mt-24 gap-4 sm:gap-6">
              <div className="relative z-10 shrink-0 rounded-full bg-navy-900 p-0.5"><ProgressRing value={pct} size={52} stroke={4} /></div>
              <div className={`card min-w-0 flex-1 p-4 sm:p-6 ${focus === m.id ? 'border-gold-400/40' : ''}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-ink-400">Modül {m.order}</div>
                    <h2 className="text-xl font-semibold">{m.title}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {quiz && <span className="chip bg-navy-700 text-ink-300">Sınav: %{Math.round((quiz.correct / quiz.total) * 100)}</span>}
                    <LevelBadge level={m.level} />
                  </div>
                </div>
                <p className="mb-3 text-sm text-ink-400">{m.description}</p>
                <div className="-mx-3 divide-y divide-white/5">
                  {m.lessons.map((l, li) => <LessonRow key={l.id} lesson={l} index={li} />)}
                </div>
                {MODULE_QUIZZES[m.id] && (
                  <Link to={`/testler?modul=${m.id}`} className="btn-ghost mt-4">Modül sınavı (5 soru) <ChevronRight size={16} /></Link>
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
