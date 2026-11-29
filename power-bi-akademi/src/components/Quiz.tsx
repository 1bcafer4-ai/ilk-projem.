import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, RotateCcw, XCircle, ArrowRight, Repeat } from 'lucide-react';
import type { QuizQuestion } from '../types';
import { useProgress } from '../hooks/useProgress';

interface Props {
  questions: QuizQuestion[];
  /** When given, the result is saved to progress under this id. */
  quizId?: string;
  label: string;
}

export function Quiz({ questions, quizId, label }: Props) {
  const { saveQuiz } = useProgress();
  const [pool, setPool] = useState<QuizQuestion[]>(questions);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const isRetry = pool.length !== questions.length;

  const q = pool[index];
  const progress = useMemo(() => (index + (picked !== null ? 1 : 0)) / pool.length, [index, picked, pool.length]);

  function choose(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) setCorrect((c) => c + 1);
    else setWrong((w) => [...w, q.id]);
  }

  function next() {
    if (index + 1 < pool.length) {
      setIndex(index + 1);
      setPicked(null);
      return;
    }
    setFinished(true);
    if (quizId && !isRetry) saveQuiz(quizId, { correct, total: pool.length, wrongIds: wrong }, label);
  }

  function restart(list: QuizQuestion[]) {
    setPool(list); setIndex(0); setPicked(null); setWrong([]); setCorrect(0); setFinished(false);
  }

  if (finished) {
    const pct = correct / pool.length;
    const wrongQs = pool.filter((x) => wrong.includes(x.id));
    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center">
        <div className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${pct >= 0.8 ? 'bg-ok-500/15 text-ok-400' : 'bg-gold-400/15 text-gold-400'}`}>
          <span className="font-display text-2xl font-bold tabular-nums">%{Math.round(pct * 100)}</span>
        </div>
        <div>
          <h4 className="text-lg font-semibold">{correct} / {pool.length} doğru</h4>
          <p className="text-sm text-ink-400">
            {pct === 1 ? 'Kusursuz. Bu konuyu öğrendin.' : pct >= 0.6 ? 'İyi gidiyorsun. Yanlışlarını tekrar çözerek pekiştir.' : 'Konuyu bir kez daha okuyup tekrar dene.'}
            {isRetry && ' (Tekrar turu ilerlemene yazılmaz.)'}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {wrongQs.length > 0 && (
            <button className="btn-gold" onClick={() => restart(wrongQs)}><Repeat size={16} /> Yanlışları tekrar çöz ({wrongQs.length})</button>
          )}
          <button className="btn-ghost" onClick={() => restart(questions)}><RotateCcw size={16} /> Baştan başla</button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs text-ink-400">
        <span className="tabular-nums">Soru {index + 1} / {pool.length}</span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-navy-700">
          <motion.div className="h-full bg-gold-400" animate={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={q.id + index} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-3">
          <p className="font-medium text-ink-100">{q.question}</p>
          <div className="grid gap-2">
            {q.options.map((opt, i) => {
              const state = picked === null ? 'idle' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
              return (
                <button
                  key={opt}
                  onClick={() => choose(i)}
                  disabled={picked !== null}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                    state === 'idle' ? 'border-white/10 hover:border-gold-400/60 hover:bg-white/5'
                      : state === 'right' ? 'border-ok-400/70 bg-ok-500/10 text-ok-400'
                      : state === 'wrong' ? 'border-bad-400/70 bg-bad-400/10 text-bad-400'
                      : 'border-white/5 text-ink-500'
                  }`}
                >
                  <span>{opt}</span>
                  {state === 'right' && <CheckCircle2 size={18} />}
                  {state === 'wrong' && <XCircle size={18} />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-900/60 p-4">
              <p className="text-sm text-ink-300">
                <b className={picked === q.answer ? 'text-ok-400' : 'text-bad-400'}>{picked === q.answer ? 'Doğru. ' : 'Yanlış. '}</b>
                {q.explanation}
              </p>
              <button className="btn-gold" onClick={next}>
                {index + 1 < pool.length ? 'Sonraki soru' : 'Sonucu gör'} <ArrowRight size={16} />
              </button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
