import { useMemo, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { MODULES } from '../data/modules';
import { hasContent } from '../lessons/registry';
import { useProgress } from '../hooks/useProgress';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { LessonRow } from './Journey';

type StatusFilter = 'all' | 'ready' | 'done' | 'soon';
const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Tümü' }, { key: 'ready', label: 'Hazır' }, { key: 'done', label: 'Tamamlanan' }, { key: 'soon', label: 'Yakında' },
];

export function Lessons() {
  const { isCompleted } = useProgress();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [moduleId, setModuleId] = useState('all');

  const groups = useMemo(() => {
    const term = q.trim().toLocaleLowerCase('tr');
    return MODULES.filter((m) => moduleId === 'all' || m.id === moduleId).map((m) => ({
      module: m,
      lessons: m.lessons.filter((l) => {
        if (term && !`${l.title} ${l.summary}`.toLocaleLowerCase('tr').includes(term)) return false;
        if (status === 'ready') return hasContent(l.id) && !isCompleted(l.id);
        if (status === 'done') return isCompleted(l.id);
        if (status === 'soon') return !hasContent(l.id);
        return true;
      }),
    })).filter((g) => g.lessons.length);
  }, [q, status, moduleId, isCompleted]);

  return (
    <div>
      <PageHeader eyebrow="Dersler" title="Bütün dersler">Bir konuyu ara ya da durumuna göre filtrele.</PageHeader>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 basis-64">
          <span className="sr-only">Derslerde ara</span>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="lesson-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ders ara: ör. DAX, ilişki, NPL"
            className="w-full rounded-xl border border-white/10 bg-navy-800 py-2.5 pl-9 pr-3 text-sm placeholder:text-ink-500 focus:border-gold-400/60 focus:outline-none" />
        </label>
        <select id="lesson-module" value={moduleId} onChange={(e) => setModuleId(e.target.value)} aria-label="Modül"
          className="rounded-xl border border-white/10 bg-navy-800 px-3 py-2.5 text-sm focus:border-gold-400/60 focus:outline-none">
          <option value="all">Bütün modüller</option>
          {MODULES.map((m) => <option key={m.id} value={m.id}>Modül {m.order} · {m.title}</option>)}
        </select>
        <div className="flex gap-1 rounded-xl bg-navy-800 p-1" role="group" aria-label="Durum">
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setStatus(f.key)} aria-pressed={status === f.key}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${status === f.key ? 'bg-gold-400 text-navy-900' : 'text-ink-300 hover:text-ink-100'}`}>{f.label}</button>
          ))}
        </div>
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={SearchX} title="Bu filtreye uyan ders yok" action={<button className="btn-ghost" onClick={() => { setQ(''); setStatus('all'); setModuleId('all'); }}>Filtreleri temizle</button>}>
          Arama kelimesini değiştir ya da filtreleri temizle.
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {groups.map(({ module: m, lessons }) => (
            <section key={m.id} className="card p-4 sm:p-5">
              <h2 className="mb-2 px-3 text-sm font-semibold text-ink-400">Modül {m.order} · {m.title}</h2>
              <div className="divide-y divide-white/5">
                {lessons.map((l) => <LessonRow key={l.id} lesson={l} index={m.lessons.indexOf(l)} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
