/** Small building blocks shared by every lesson's content. */
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, Lightbulb, Landmark } from 'lucide-react';

export function P({ children }: { children: ReactNode }) {
  return <p className="max-w-[68ch] leading-relaxed text-ink-300">{children}</p>;
}

export function Term({ children }: { children: ReactNode }) {
  return <span className="ui-term">{children}</span>;
}

export function Tip({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-[68ch] gap-3 rounded-xl border border-gold-400/20 bg-gold-400/5 p-4 text-sm text-ink-300">
      <Lightbulb size={18} className="mt-0.5 shrink-0 text-gold-400" />
      <div>{children}</div>
    </div>
  );
}

export function BankScenario({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-sky-400/20 bg-sky-400/5 p-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-sky-400"><Landmark size={16} /> Bankacılık senaryosu · {title}</div>
      <div className="space-y-3 text-sm leading-relaxed text-ink-300">{children}</div>
    </div>
  );
}

export interface Step {
  title: string;
  body: ReactNode;
}

/**
 * Step-by-step player. The visual is a render function of the current step, so a lesson
 * draws one picture and lets the step decide what is highlighted or animated in it.
 */
export function Stepper({ steps, children, autoMs = 3200 }: { steps: Step[]; children: (step: number) => ReactNode; autoMs?: number }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      if (step + 1 < steps.length) setStep(step + 1);
      else setPlaying(false);
    }, autoMs);
    return () => window.clearTimeout(t);
  }, [playing, step, steps.length, autoMs]);

  const go = (n: number) => { setPlaying(false); setStep(Math.max(0, Math.min(steps.length - 1, n))); };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl bg-navy-900/70 p-4 sm:p-6">{children(step)}</div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex items-center gap-2">
          <button className="btn-ghost px-3" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Önceki adım"><ChevronLeft size={18} /></button>
          <button className="btn-gold px-3" onClick={() => { if (step === steps.length - 1) setStep(0); setPlaying(!playing); }} aria-label={playing ? 'Duraklat' : 'Oynat'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="btn-ghost px-3" onClick={() => go(step + 1)} disabled={step === steps.length - 1} aria-label="Sonraki adım"><ChevronRight size={18} /></button>
        </div>
        <div className="flex gap-1.5 pt-3" role="tablist" aria-label="Adımlar">
          {steps.map((s, i) => (
            <button key={s.title} role="tab" aria-selected={i === step} aria-label={`Adım ${i + 1}: ${s.title}`} onClick={() => go(i)}
              className={`h-2 rounded-full transition-all ${i === step ? 'w-8 bg-gold-400' : i < step ? 'w-2 bg-gold-400/50' : 'w-2 bg-navy-600'}`} />
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-1">
          <p className="text-xs font-semibold text-gold-400">Adım {step + 1} / {steps.length}</p>
          <h4 className="text-lg font-semibold">{steps[step].title}</h4>
          <div className="max-w-[68ch] text-sm leading-relaxed text-ink-300">{steps[step].body}</div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** A compact data table used inside lesson visuals. */
export function MiniTable({ head, rows, highlightCol, dirty }: { head: string[]; rows: (string | number)[][]; highlightCol?: number; dirty?: (r: number, c: number) => boolean }) {
  return (
    <table className="w-full border-collapse text-left text-xs tabular-nums">
      <thead>
        <tr>{head.map((h, i) => <th key={h} className={`border-b border-white/10 px-2 py-1.5 font-semibold ${i === highlightCol ? 'text-gold-400' : 'text-ink-400'}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri}>
            {r.map((v, ci) => (
              <td key={ci} className={`whitespace-nowrap border-b border-white/5 px-2 py-1.5 ${dirty?.(ri, ci) ? 'bg-bad-400/15 text-bad-400' : ci === highlightCol ? 'bg-gold-400/10 text-ink-100' : 'text-ink-300'}`}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
