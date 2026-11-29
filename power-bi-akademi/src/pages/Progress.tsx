import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { RotateCcw, Trash2 } from 'lucide-react';
import { ALL_LESSONS, MODULES, getLesson } from '../data/modules';
import { useProgress } from '../hooks/useProgress';
import { PageHeader } from '../components/PageHeader';
import { ProgressRing } from '../components/ProgressRing';
import { formatDuration, formatPct } from '../lib/format';

export function Progress() {
  const { state, totalSeconds, overallPct, modulePct, reset } = useProgress();
  const [confirm, setConfirm] = useState(false);
  const moduleData = MODULES.map((m) => ({ name: `M${m.order}`, title: m.title, value: Math.round(modulePct(m.id) * 100) }));
  const quizzes = Object.entries(state.quizResults).sort((a, b) => b[1].at - a[1].at);
  const time = Object.entries(state.timeByLesson).sort((a, b) => b[1] - a[1]);

  const quizName = (id: string) => {
    const [kind, ref] = id.split(':');
    if (kind === 'module') { const m = MODULES.find((x) => x.id === ref); return m ? `Modül ${m.order} sınavı` : id; }
    return `${getLesson(ref)?.title ?? ref} · mini test`;
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="İlerlemem" title="Öğrenme raporun">Bütün veriler bu tarayıcıda saklanır. Sayfayı yenilesen de kaybolmaz.</PageHeader>

      <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="card flex flex-col items-center justify-center gap-3 p-6">
          <ProgressRing value={overallPct} size={150} stroke={11} />
          <div className="text-center text-sm text-ink-400">{state.completedLessons.length} / {ALL_LESSONS.length} ders · {formatDuration(totalSeconds)}</div>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Modüllere göre tamamlanma (%)</h2>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={moduleData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#21385a" vertical={false} />
                <XAxis dataKey="name" stroke="#97a5bb" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#97a5bb" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: '#101D31', border: '1px solid #2c4770', borderRadius: 10 }}
                  labelFormatter={(_, p) => p?.[0]?.payload.title} formatter={(v: number) => [`%${v}`, 'Tamamlanma']} />
                <Bar dataKey="value" fill="#F0C75E" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Sınav sonuçları</h2>
          {quizzes.length === 0 ? <p className="text-sm text-ink-400">Henüz test çözmedin. <Link to="/testler" className="text-gold-400 hover:underline">Bilgi testlerine git</Link></p> : (
            <ul className="divide-y divide-white/5">
              {quizzes.map(([id, r]) => (
                <li key={id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">{quizName(id)}</span>
                  <span className={`chip tabular-nums ${r.correct === r.total ? 'bg-ok-500/10 text-ok-400' : 'bg-gold-400/10 text-gold-400'}`}>{r.correct}/{r.total} · {formatPct(r.correct / r.total, 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Derslere göre çalışma süresi</h2>
          {time.length === 0 ? <p className="text-sm text-ink-400">Bir ders sayfasında geçirdiğin süre burada görünecek.</p> : (
            <ul className="divide-y divide-white/5">
              {time.map(([id, s]) => (
                <li key={id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link to={`/ders/${id}`} className="min-w-0 truncate hover:text-gold-400">{getLesson(id)?.title ?? id}</Link>
                  <span className="tabular-nums text-ink-400">{formatDuration(s)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="font-semibold">İlerlemeyi sıfırla</h2>
          <p className="text-sm text-ink-400">Tamamlanan dersler, sınavlar, süre ve aktiviteler silinir. Geri alınamaz.</p>
        </div>
        {confirm ? (
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(false)}>Vazgeç</button>
            <button className="btn border border-bad-400/60 bg-bad-400/10 text-bad-400 hover:bg-bad-400/20" onClick={() => { reset(); setConfirm(false); }}><Trash2 size={16} /> Evet, hepsini sil</button>
          </div>
        ) : (
          <button className="btn-ghost" onClick={() => setConfirm(true)}><RotateCcw size={16} /> Sıfırla</button>
        )}
      </section>
    </div>
  );
}
