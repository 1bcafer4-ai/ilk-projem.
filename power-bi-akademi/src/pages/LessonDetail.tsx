import { useEffect, type ComponentType } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, Hammer, SearchX } from 'lucide-react';
import { ALL_LESSONS, getLesson, getModule } from '../data/modules';
import { LESSON_CONTENT, hasContent } from '../lessons/registry';
import { useProgress, useStudyTimer } from '../hooks/useProgress';
import { EmptyState } from '../components/EmptyState';
import { LevelBadge } from '../components/LevelBadge';
import { Quiz } from '../components/Quiz';
import { formatDuration } from '../lib/format';

const PARTS: { key: 'theory' | 'visual' | 'mechanism' | 'example' | 'practice'; title: string; hint: string }[] = [
  { key: 'theory', title: 'Konu anlatımı', hint: 'Kısa ve sade bir açıklama' },
  { key: 'visual', title: 'Görsel anlatım', hint: 'Kavramın resmi. Üzerine tıklayabilirsin.' },
  { key: 'mechanism', title: 'Nasıl çalışır?', hint: 'Adım adım ilerle ya da ▶ ile oynat' },
  { key: 'example', title: 'Gerçekçi örnek', hint: 'Bir bankada bu konu nasıl kullanılır?' },
  { key: 'practice', title: 'Uygulama', hint: 'Sıra sende' },
];

function Section({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(n, 6) * 0.05 }} className="card p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gold-400/10 font-display text-sm font-bold text-gold-400">{n}</span>
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-xs text-ink-400">{hint}</p>
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function LessonBody({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId)!;
  const module = getModule(lesson.moduleId)!;
  const content = LESSON_CONTENT[lessonId];
  const { isCompleted, toggleComplete, startLesson, state } = useProgress();
  useStudyTimer(lessonId);
  useEffect(() => { startLesson(lessonId, lesson.title); }, [lessonId, lesson.title, startLesson]);

  const ready = ALL_LESSONS.filter((l) => hasContent(l.id));
  const idx = ready.findIndex((l) => l.id === lessonId);
  const prev = ready[idx - 1];
  const next = ready[idx + 1];
  const done = isCompleted(lessonId);
  const spent = state.timeByLesson[lessonId] ?? 0;

  return (
    <div className="space-y-6">
      <motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <Link to="/yolculuk" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-gold-400"><ArrowLeft size={15} /> Modül {module.order} · {module.title}</Link>
        <h1 className="text-3xl font-bold sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-2xl text-ink-300">{lesson.summary}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-400">
          <LevelBadge level={module.level} />
          <span className="inline-flex items-center gap-1"><Clock size={13} /> Tahmini {lesson.minutes} dk</span>
          {spent > 0 && <span>· Bu derste {formatDuration(spent)} çalıştın</span>}
          {done && <span className="chip bg-ok-500/10 text-ok-400"><CheckCircle2 size={12} /> Tamamlandı</span>}
        </div>
      </motion.header>

      {PARTS.map((p, i) => {
        const Part = content[p.key] as ComponentType;
        return <Section key={p.key} n={i + 1} title={p.title} hint={p.hint}><Part /></Section>;
      })}

      <Section n={6} title="Mini test" hint="Öğrendiklerini üç soruyla kontrol et">
        <Quiz questions={content.quiz} quizId={`lesson:${lessonId}`} label={`${lesson.title} testi`} />
      </Section>

      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <button onClick={() => toggleComplete(lessonId, lesson.title)} className={done ? 'btn-ghost border-ok-400/50 text-ok-400' : 'btn-gold'}>
          {done ? <><CheckCircle2 size={18} /> Tamamlandı (geri al)</> : <><Circle size={18} /> Dersi tamamladım</>}
        </button>
        <div className="flex flex-wrap gap-2">
          {prev && <Link to={`/ders/${prev.id}`} className="btn-ghost"><ArrowLeft size={16} /> {prev.title}</Link>}
          {next ? <Link to={`/ders/${next.id}`} className="btn-ghost">{next.title} <ArrowRight size={16} /></Link>
            : <Link to="/testler" className="btn-ghost">Modül sınavına geç <ArrowRight size={16} /></Link>}
        </div>
      </div>
    </div>
  );
}

export function LessonDetail() {
  const { lessonId = '' } = useParams();
  const lesson = getLesson(lessonId);

  if (!lesson) {
    return <EmptyState icon={SearchX} title="Bu ders bulunamadı" action={<Link to="/dersler" className="btn-gold">Ders listesine dön</Link>}>Bağlantı hatalı olabilir. Ders listesinden seçerek devam edebilirsin.</EmptyState>;
  }
  if (!hasContent(lesson.id)) {
    const firstReady = ALL_LESSONS.find((l) => hasContent(l.id));
    return (
      <EmptyState icon={Hammer} title={`“${lesson.title}” hazırlanıyor`} action={<div className="flex flex-wrap justify-center gap-2"><Link to="/yolculuk" className="btn-ghost">Öğrenme yolculuğu</Link>{firstReady && <Link to={`/ders/${firstReady.id}`} className="btn-gold">Hazır bir derse git</Link>}</div>}>
        Bu dersin içeriği bir sonraki geliştirme aşamasında eklenecek. Şimdilik hazır derslerle devam edebilirsin.
      </EmptyState>
    );
  }
  return <LessonBody key={lesson.id} lessonId={lesson.id} />;
}
