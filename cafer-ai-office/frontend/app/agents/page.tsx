"use client";

import Link from "next/link";
import { useState } from "react";
import { usePoll } from "@/lib/api";
import type { Department } from "@/lib/types";
import { AgentBadge, ErrorBox, Loading, PageHeader, cx } from "@/components/ui";

export default function AgentsPage() {
  const { data, error, refresh } = usePoll<Department[]>("/api/departments", 3000);
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  return (
    <div className="mx-auto max-w-7xl p-6">
      <PageHeader
        title="Ajan Profilleri"
        subtitle="20 uzman ajan. Her ajanın uzmanlığı, talimatları, araçları ve yetkileri bağımsız yönetilir."
        action={
          <div className="flex gap-1 rounded-xl bg-white/5 p-1 text-xs">
            {(["all", "active", "inactive"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cx("rounded-lg px-3 py-1.5", filter === f ? "bg-accent/20 text-white" : "text-slate-400")}>
                {{ all: "Tümü", active: "Aktif", inactive: "Pasif" }[f]}
              </button>
            ))}
          </div>
        }
      />
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? (
        !error && <Loading />
      ) : (
        <div className="space-y-8">
          {data.map((d) => {
            const agents = d.agents.filter((a) => filter === "all" || (filter === "active" ? a.is_active : !a.is_active));
            if (!agents.length) return null;
            return (
              <section key={d.id}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <span className="h-2 w-2 rounded-full" style={{ background: d.color }} /> {d.name}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {agents.map((a) => (
                    <Link key={a.id} href={`/agents/${a.id}`} className="rounded-2xl border border-white/[0.07] bg-navy-850/80 p-4 shadow-glass transition hover:-translate-y-0.5 hover:border-white/15">
                      <div className="flex items-center gap-3">
                        <div className="grid h-11 w-11 place-items-center rounded-xl text-lg font-bold text-navy-950" style={{ background: a.avatar_color, opacity: a.is_active ? 1 : 0.45 }}>{a.name[0]}</div>
                        <div>
                          <div className="font-medium text-white">{a.name}</div>
                          <div className="text-xs text-slate-400">{a.role}</div>
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-2 text-xs text-slate-400">{a.description}</p>
                      <div className="mt-3"><AgentBadge status={a.status} /></div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
