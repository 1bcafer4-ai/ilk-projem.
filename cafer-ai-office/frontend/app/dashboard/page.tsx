"use client";

import { Activity, Bot, CheckCircle2, Hourglass, ShieldAlert, Wallet, Wrench, XCircle } from "lucide-react";
import Link from "next/link";
import { usePoll } from "@/lib/api";
import { ACTOR_LABEL, fmtTime, usd } from "@/lib/labels";
import type { Dashboard } from "@/lib/types";
import { Card, Empty, ErrorBox, Loading, PageHeader, StatCard, TaskRow, cx } from "@/components/ui";

export default function DashboardPage() {
  const { data, error, refresh } = usePoll<Dashboard>("/api/dashboard", 3000);

  return (
    <div className="mx-auto max-w-7xl p-6">
      <PageHeader title="Yönetim Paneli" subtitle="Şirketinizin anlık durumu: ajanlar, görevler, onaylar ve son 24 saatin faaliyetleri." />
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? (
        !error && <Loading />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Toplam ajan" value={data.total_agents} hint="6 departman" icon={<Bot className="h-4 w-4" />} />
            <StatCard label="Aktif ajan" value={data.active_agents} hint={`${data.working_agents} şu an çalışıyor`} icon={<Activity className="h-4 w-4" />} tone="#34d399" />
            <StatCard label="Tamamlanan" value={data.completed_tasks} hint="kök görev" icon={<CheckCircle2 className="h-4 w-4" />} tone="#34d399" />
            <StatCard label="Devam eden" value={data.in_progress_tasks} icon={<Hourglass className="h-4 w-4" />} tone="#5b8cff" />
            <StatCard label="Bekleyen onay" value={data.pending_approvals} hint={`${data.awaiting_approval_tasks} görev bekliyor`} icon={<ShieldAlert className="h-4 w-4" />} tone="#fbbf24" />
            <StatCard label="Başarısız" value={data.failed_tasks} icon={<XCircle className="h-4 w-4" />} tone="#f43f5e" />
          </div>
          <Link href="/costs" className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl border border-white/[0.07] bg-navy-850/80 px-5 py-3 text-sm shadow-glass transition hover:border-white/15">
            <span className="flex items-center gap-2 text-slate-300"><Wallet className="h-4 w-4 text-accent-soft" /> Claude harcaması</span>
            <span className="text-slate-400">Bugün <b className="tabular-nums text-white">{usd(data.cost_today_usd)}</b></span>
            <span className="text-slate-400">Bu ay <b className="tabular-nums text-white">{usd(data.cost_month_usd)}</b></span>
            <span className="ml-auto text-xs text-accent-soft">Ayrıntılar →</span>
          </Link>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card title="Son görevler" className="lg:col-span-2" action={<Link href="/tasks" className="text-xs text-accent-soft hover:underline">Tümü →</Link>}>
              {data.recent_tasks.length ? (
                <div className="-mx-2">{data.recent_tasks.map((t) => <TaskRow key={t.id} t={t} deptName={data.departments.find((d) => d.id === t.department_id)?.name} />)}</div>
              ) : (
                <Empty>Henüz görev yok. <Link href="/tasks?new=1" className="text-accent-soft underline">İlk görevi oluşturun</Link>.</Empty>
              )}
            </Card>
            <Card title="Departman performansı">
              <div className="space-y-3">
                {data.departments.map((d) => {
                  const total = d.completed + d.failed;
                  return (
                    <Link key={d.id} href={`/departments/${d.id}`} className="block">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-slate-200">
                          <span className="h-2 w-2 rounded-full" style={{ background: d.color }} /> {d.name}
                        </span>
                        <span className="text-xs tabular-nums text-slate-400">{d.completed} ✓ · {d.failed} ✗</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
                        <div className="h-full rounded-full" style={{ width: total ? `${(d.completed / total) * 100}%` : "0%", background: d.color }} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card title={`Günlük faaliyetler (son 24 saat · ${data.tasks_today} görev · ${data.tool_calls_today} araç çağrısı)`} className="mt-6">
            {data.activity.length ? (
              <ol className="space-y-1">
                {data.activity.map((a) => (
                  <li key={a.id} className="flex gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.03]">
                    <span className="w-16 shrink-0 text-xs tabular-nums text-slate-500">{fmtTime(a.created_at)}</span>
                    <span className={cx("w-28 shrink-0 truncate text-xs font-semibold", a.level === "error" ? "text-rose-300" : a.level === "warn" ? "text-amber-300" : "text-accent-soft")}>
                      {ACTOR_LABEL[a.actor] ?? a.actor_name ?? a.actor}
                    </span>
                    <span className="min-w-0 flex-1 text-slate-300">
                      {a.message}{" "}
                      <Link href={`/tasks/${a.task_id}`} className="text-xs text-slate-500 hover:text-slate-300">#{a.task_id} {a.task_title.slice(0, 40)}</Link>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>Son 24 saatte faaliyet yok.</Empty>
            )}
          </Card>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500"><Wrench className="h-3 w-3" /> Veriler her 3 saniyede backend'den yenilenir.</p>
        </>
      )}
    </div>
  );
}
