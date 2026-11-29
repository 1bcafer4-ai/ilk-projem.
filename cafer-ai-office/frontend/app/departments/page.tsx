"use client";

import Link from "next/link";
import { usePoll } from "@/lib/api";
import type { Department } from "@/lib/types";
import { AgentBadge, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function DepartmentsPage() {
  const { data, error, refresh } = usePoll<Department[]>("/api/departments", 4000);
  return (
    <div className="mx-auto max-w-7xl p-6">
      <PageHeader title="Departmanlar" subtitle="Altı departman, 20 uzman ajan. İlk sürümde her departmandan bir ajan aktif." />
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? (
        !error && <Loading />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((d) => (
            <Link
              key={d.id}
              href={`/departments/${d.id}`}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-navy-850/80 p-5 shadow-glass transition hover:-translate-y-0.5 hover:border-white/15"
            >
              <div className="absolute inset-x-0 top-0 h-1" style={{ background: d.color }} />
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">{d.name}</h2>
                <span className="text-xs text-slate-500">{d.agents.filter((a) => a.is_active).length}/{d.agents.length} aktif</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-400">{d.description}</p>
              <div className="mt-4 space-y-1.5">
                {d.agents.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{a.name} <span className="text-xs text-slate-500">· {a.role}</span></span>
                    <AgentBadge status={a.status} />
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/5 pt-3 text-center text-xs">
                <div><div className="text-lg font-semibold text-white">{d.stats.total_tasks}</div><div className="text-slate-500">görev</div></div>
                <div><div className="text-lg font-semibold text-emerald-300">{d.stats.completed}</div><div className="text-slate-500">tamamlandı</div></div>
                <div><div className="text-lg font-semibold text-white">{d.stats.success_rate ?? "—"}{d.stats.success_rate != null && "%"}</div><div className="text-slate-500">başarı</div></div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
