import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookCheck, CheckCircle2, ClipboardCheck, Clock, FlaskConical, HelpCircle, PlayCircle, Target, XCircle, History } from 'lucide-react';
import { ALL_LESSONS, MODULES, getLesson } from '../data/modules';
import { DAILY_QUESTIONS } from '../data/quizzes';
import { hasContent } from '../lessons/registry';
import { useProgress } from '../hooks/useProgress';
import { formatDuration, formatPct, timeAgo } from '../lib/format';
import { Logo } from '../components/Logo';
import { ProgressRing } from '../components/ProgressRing';
import { LevelBadge } from '../components/LevelBadge';
import type { ActivityKind } from '../types';

const ACTIVITY_ICON: Record<ActivityKind, typeof BookCheck> = {
  'lesson-start': PlayCircle, 'lesson-complete': BookCheck, quiz: ClipboardCheck, lab: FlaskConical,
};
const ACTIVITY_TEXT: Record<ActivityKind, string> = {
  'lesson-start': 'Derse başladın', 'lesson-complete': 'Dersi tamamladın', quiz: 'Test çözdün', lab: 'Laboratuvarda çalıştın',
};

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string; sub?: string }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-700 text-gold-400"><Icon size={20} /></div>
      <div className="min-w-0">
        <div className="text-xs text-ink-400">{label}</div>
        <div className="font-display text-2xl font-bold tabular-nums">{value}</div>
        {sub && <div className="text-xs text-ink-500">{sub}</div>}
      </div>
    </div>
  );
}

function dayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function DailyQuestion() {
  const { state, answerDaily } = useProgress();
  const key = dayKey();
  const start = new Date(new Date().getFullYear(), 0, 0).getTime();
  const q = DAILY_QUESTIONS[Math.floor((Date.now() - start) / 86400000) % DAILY_QUESTIONS.length];
  const picked = state.dailyAnswered[key];
  const [local, setLocal] = useState<number | undefined>(picked);
  const choice = local ?? picked;

  return (
    <div className="card p-6">
      <div className="mb-3 flex items-center gap-2"><HelpCircle size={18} className="text-gold-400" /><h3 className="font-semibold">Günün Power BI sorusu</h3></div>
      <p className="mb-4 text-sm text-ink-100">{q.question}</p>
      <div className="grid gap-2">
        {q.options.map((o, i) => {
          const s = choice === undefined ? 'idle' : i === q.answer ? 'right' : i === choice ? 'wrong' : 'dim';
          return (
            <button key={o} disabled={choice !== undefined} onClick={() => { setLocal(i); answerDaily(key, i); }}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                s === 'idle' ? 'border-white/10 hover:border-gold-400/60' : s === 'right' ? 'border-ok-400/70 bg-ok-500/10 text-ok-400' : s === 'wrong' ? 'border-bad-400/70 bg-bad-400/10 text-bad-400' : 'border-white/5 text-ink-500'}`}>
              {o}{s === 'right' && <CheckCircle2 size={16} />}{s === 'wrong' && <XCircle size={16} />}
            </button>
          );
        })}
      </div>
      {choice !== undefined && <p className="mt-3 text-xs text-ink-400">{q.explanation} Yarın yeni bir soru gelecek.</p>}
    </div>
  );
}

export function Home() {
  const { state, totalSeconds, overallPct, modulePct } = useProgress();
  const firstReady = ALL_LESSONS.find((l) => hasContent(l.id))!;
  const nextUndone = ALL_LESSONS.find((l) => hasContent(l.id) && !state.completedLessons.includes(l.id));
  const last = state.lastLessonId ? getLesson(state.lastLessonId) : undefined;
  const target = last && !state.completedLessons.includes(last.id) ? last : nextUndone ?? firstReady;
  const isNew = state.activities.length === 0;

  return (
    <div className="space-y-8">
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-3xl border border-gold-400/15 bg-gradient-to-br from-navy-800 via-navy-800 to-navy-700 p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-8">
          <div className="max-w-xl space-y-5">
            <Logo size="lg" />
            <div className="space-y-2">
              <h1 className="text-3xl font-bold sm:text-4xl">{isNew ? 'Hoş geldin! Power BI’ı birlikte sıfırdan öğreneceğiz.' : 'Tekrar hoş geldin. Kaldığın yerden devam edelim.'}</h1>
              <p className="text-ink-300">Her derste önce kavramı görecek, sonra adım adım nasıl çalıştığını izleyecek, en son kendin uygulayacaksın.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to={`/ders/${target.id}`} className="btn-gold px-5 py-3 text-base">
                {isNew ? 'İlk derse başla' : 'Öğrenmeye devam et'} <ArrowRight size={18} />
              </Link>
              <span className="text-sm text-ink-400">Sıradaki: <b className="text-ink-100">{target.title}</b></span>
            </div>
          </div>
          <ProgressRing value={overallPct} size={140} stroke={10} />
        </div>
      </motion.section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={BookCheck} label="Tamamlanan ders" value={`${state.completedLessons.length} / ${ALL_LESSONS.length}`} />
        <Stat icon={Clock} label="Toplam öğrenme süresi" value={formatDuration(totalSeconds)} sub="Ders sayfasındayken sayılır" />
        <Stat icon={Target} label="Genel ilerleme" value={formatPct(overallPct, 0)} />
      </div>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold">Eğitim modülleri</h2>
          <Link to="/yolculuk" className="text-sm text-gold-400 hover:underline">Tüm yolculuğu gör</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {MODULES.map((m, i) => {
            const Icon = m.icon;
            const ready = m.lessons.filter((l) => hasContent(l.id)).length;
            const pct = modulePct(m.id);
            return (
              <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
                <Link to={`/yolculuk?modul=${m.id}`} className="card group flex h-full flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-gold-400/30">
                  <div className="flex items-start justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-xl bg-navy-700 text-gold-400 transition group-hover:bg-gold-400 group-hover:text-navy-900"><Icon size={20} /></div>
                    <LevelBadge level={m.level} />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="text-xs text-ink-400">Modül {m.order}</div>
                    <h3 className="font-semibold">{m.title}</h3>
                    <p className="text-sm text-ink-400">{m.description}</p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-ink-400"><span>{m.lessons.length} ders · {ready ? `${ready} hazır` : 'yakında'}</span><span className="tabular-nums">{formatPct(pct, 0)}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-navy-700"><div className="h-full rounded-full bg-gold-400" style={{ width: `${pct * 100}%` }} /></div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-6">
          <div className="mb-4 flex items-center gap-2"><History size={18} className="text-gold-400" /><h3 className="font-semibold">Son aktiviteler</h3></div>
          {state.activities.length === 0 ? (
            <p className="text-sm text-ink-400">Henüz bir aktivite yok. İlk derse başladığında burada görünecek.</p>
          ) : (
            <ul className="space-y-3">
              {state.activities.slice(0, 6).map((a, i) => {
                const Icon = ACTIVITY_ICON[a.kind];
                return (
                  <li key={a.at + a.label + i} className="flex items-center gap-3 text-sm">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-700 text-ink-300"><Icon size={15} /></span>
                    <span className="min-w-0 flex-1"><span className="text-ink-400">{ACTIVITY_TEXT[a.kind]}:</span> <span className="text-ink-100">{a.label}</span></span>
                    <span className="shrink-0 text-xs text-ink-500">{timeAgo(a.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <DailyQuestion />
      </div>
    </div>
  );
}
